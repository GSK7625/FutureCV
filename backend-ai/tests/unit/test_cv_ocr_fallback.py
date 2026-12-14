"""Unit tests for Multimodal Vision OCR fallback in CV Analyzer."""

import fitz
import httpx
import pytest

from app.application.cv_analyzer import CvAnalyzerService
from app.core.config import Settings
from app.core.exceptions import DocumentParsingError, ProviderError
from app.infrastructure.documents.pdf_parser import PyMuPdfDocumentParser
from app.infrastructure.llm.providers.mock_provider import MockLlmProvider
from app.infrastructure.llm.providers.openai_provider import OpenAiProvider
from app.ports.document_parser import DocumentParserPort


class SufficientTextParser(DocumentParserPort):
    async def parse_pdf(self, file_bytes: bytes) -> str:
        return (
            "Nguyễn Văn A\n"
            "Email: nguyenvana@example.com\n"
            "Kỹ sư phát triển phần mềm với hơn 4 năm kinh nghiệm làm việc với Python và C#.\n"
            "Kỹ năng: Python, C#, FastAPI, Docker, PostgreSQL."
        )


class ScannedPdfParser(DocumentParserPort):
    async def parse_pdf(self, file_bytes: bytes) -> str:
        raise DocumentParsingError(
            "PDF document contains no extractable text (it may be a scanned image)",
            details={"reason": "empty_or_scanned_pdf"},
        )


class ShortTextParser(DocumentParserPort):
    async def parse_pdf(self, file_bytes: bytes) -> str:
        return "Canva Watermark"  # < 50 chars threshold


class TrackingMockLlm(MockLlmProvider):
    def __init__(self, ocr_return_text: str | None = None, fail_ocr: bool = False) -> None:
        self.ocr_called = False
        self.ocr_call_count = 0
        self.ocr_mime_types: list[str] = []
        self.ocr_return_text = ocr_return_text
        self.fail_ocr = fail_ocr

    async def extract_text_from_document(
        self,
        document_bytes: bytes,
        mime_type: str = "application/pdf",
        instruction: str | None = None,
    ) -> str:
        self.ocr_called = True
        self.ocr_call_count += 1
        self.ocr_mime_types.append(mime_type)
        if self.fail_ocr:
            raise ProviderError("Gemini OCR simulated failure", provider="gemini")
        if self.ocr_return_text is not None:
            return self.ocr_return_text
        return await super().extract_text_from_document(document_bytes, mime_type, instruction)


@pytest.mark.asyncio
async def test_cv_analyzer_skips_ocr_when_text_layer_is_sufficient():
    """Verify that normal vector PDFs with sufficient text do not trigger OCR."""
    llm = TrackingMockLlm()
    service = CvAnalyzerService(parser=SufficientTextParser(), llm=llm)

    response = await service.analyze_pdf(b"%PDF-valid-digital-content")

    assert response is not None
    assert response.structured_cv is not None
    assert llm.ocr_called is False  # OCR was NOT called for normal PDF


@pytest.mark.asyncio
async def test_cv_analyzer_triggers_ocr_when_pdf_is_scanned_image():
    """Verify that scanned image PDF triggers multimodal OCR fallback and succeeds."""
    llm = TrackingMockLlm()
    service = CvAnalyzerService(parser=ScannedPdfParser(), llm=llm)

    response = await service.analyze_pdf(b"%PDF-scanned-image-content")

    assert response is not None
    assert response.structured_cv is not None
    assert llm.ocr_called is True  # OCR was successfully invoked as fallback


@pytest.mark.asyncio
async def test_cv_analyzer_triggers_ocr_when_extracted_text_below_threshold():
    """Verify that suspicious short text (< 50 chars) triggers OCR and uses longer text."""
    llm = TrackingMockLlm()
    settings = Settings(ENABLE_OCR_FALLBACK=True, OCR_MIN_CHAR_THRESHOLD=50)
    service = CvAnalyzerService(parser=ShortTextParser(), llm=llm, settings=settings)

    response = await service.analyze_pdf(b"%PDF-short-text-content")

    assert response is not None
    assert llm.ocr_called is True
    # The extracted CV has been populated from OCR fallback text
    assert len(response.structured_cv.skills) > 0


@pytest.mark.asyncio
async def test_cv_analyzer_raises_when_ocr_disabled():
    """Verify that when OCR fallback is disabled, scanned PDF raises DocumentParsingError."""
    llm = TrackingMockLlm()
    settings = Settings(ENABLE_OCR_FALLBACK=False)
    service = CvAnalyzerService(parser=ScannedPdfParser(), llm=llm, settings=settings)

    with pytest.raises(DocumentParsingError) as exc_info:
        await service.analyze_pdf(b"%PDF-scanned-content")

    assert exc_info.value.details.get("reason") == "empty_or_scanned_pdf"
    assert llm.ocr_called is False


@pytest.mark.asyncio
async def test_cv_analyzer_raises_when_ocr_fails():
    """Verify that when OCR fails on scanned PDF, an informative DocumentParsingError is raised."""
    llm = TrackingMockLlm(fail_ocr=True)
    service = CvAnalyzerService(parser=ScannedPdfParser(), llm=llm)

    with pytest.raises(DocumentParsingError) as exc_info:
        await service.analyze_pdf(b"%PDF-corrupted-scanned-content")

    assert exc_info.value.details.get("reason") == "empty_or_scanned_pdf"
    assert "ocr_error" in exc_info.value.details
    assert llm.ocr_called is True


@pytest.mark.asyncio
async def test_cv_analyzer_ocrs_only_suspect_pages_and_preserves_page_numbers():
    """Verify mixed text+scan PDF OCRs only the scanned page via PNG rendering and tracks page provenance."""
    pixmap = fitz.Pixmap(fitz.csRGB, fitz.IRect(0, 0, 200, 200), False)
    pixmap.clear_with(240)
    raster_png = bytes(pixmap.tobytes("png"))

    doc = fitz.open()
    p1 = doc.new_page()
    p1.insert_text(
        (50, 60),
        "Nguyen Van Minh\nSenior Backend Engineer\nSkills: Python, FastAPI, PostgreSQL, Docker, Git\n"
        "Education: HUST Computer Science",
    )
    p2 = doc.new_page()
    p2.insert_image(fitz.Rect(40, 40, 550, 780), stream=raster_png)
    pdf_bytes = doc.tobytes()
    doc.close()

    llm = TrackingMockLlm(ocr_return_text="WORK EXPERIENCE\nBackend Developer at TechCorp (2022 - 2024)\n- Redis")
    service = CvAnalyzerService(parser=PyMuPdfDocumentParser(), llm=llm)

    response = await service.analyze_pdf(pdf_bytes)

    assert llm.ocr_call_count == 1
    assert llm.ocr_mime_types == ["image/png"]
    assert response.ocr_pages == [2]
    assert response.partial_pages == []
    assert response.unreadable_pages == []
    assert response.warnings == []
    assert [(p.page_number, p.extraction_method) for p in response.pages] == [(1, "text"), (2, "ocr")]
    assert "Nguyen Van Minh" in (response.raw_text or "")
    assert "TechCorp" in (response.raw_text or "")


@pytest.mark.asyncio
async def test_cv_analyzer_keeps_partial_text_when_ocr_fails_and_reports_unreadable_pages():
    """Verify failed OCR keeps usable partial native text and only empty failed pages enter unreadable_pages."""
    pixmap = fitz.Pixmap(fitz.csRGB, fitz.IRect(0, 0, 200, 200), False)
    pixmap.clear_with(240)
    raster_png = bytes(pixmap.tobytes("png"))

    doc = fitz.open()
    p1 = doc.new_page()
    p1.insert_text(
        (50, 60),
        "Tran Van Linh\nBackend Developer\nSkills: Python, FastAPI, PostgreSQL, Docker, Git\n"
        "Summary: Experienced API developer.",
    )
    p2 = doc.new_page()
    p2.insert_image(fitz.Rect(40, 40, 550, 780), stream=raster_png)
    p2.insert_text((50, 70), "EXPERIENCE_PARTIAL: Built FastAPI REST service at TechCorp Inc.")
    p3 = doc.new_page()
    p3.insert_image(fitz.Rect(40, 40, 550, 780), stream=raster_png)
    pdf_bytes = doc.tobytes()
    doc.close()

    llm = TrackingMockLlm(fail_ocr=True)
    service = CvAnalyzerService(parser=PyMuPdfDocumentParser(), llm=llm)

    response = await service.analyze_pdf(pdf_bytes)

    assert llm.ocr_call_count == 2
    assert "EXPERIENCE_PARTIAL" in (response.raw_text or "")
    assert "EXPERIENCE_PARTIAL" in response.pages[1].text
    assert response.pages[1].extraction_method == "partial"
    assert response.pages[2].extraction_method == "unreadable"
    assert response.partial_pages == [2]
    assert response.unreadable_pages == [3]
    assert len(response.warnings) == 2
    assert "2" in response.warnings[0]
    assert "3" in response.warnings[1]


@pytest.mark.asyncio
async def test_openai_provider_vision_ocr_supports_images_and_pdf():
    """Verify OpenAiProvider extracts text from PNG images and PDF pages via chat completions image_url."""
    captured_payloads: list[dict] = []

    def handler(request: httpx.Request) -> httpx.Response:
        import json

        payload = json.loads(request.content.decode("utf-8"))
        captured_payloads.append(payload)
        return httpx.Response(
            200,
            json={"choices": [{"message": {"content": "Extracted OpenAI OCR text"}}]},
        )

    mock_client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    provider = OpenAiProvider(settings=Settings(OPENAI_API_KEY="test-key"), http_client=mock_client)

    img_text = await provider.extract_text_from_document(b"\x89PNG\r\n\x1a\nfake-png", mime_type="image/png")
    assert img_text == "Extracted OpenAI OCR text"
    first_content = captured_payloads[0]["messages"][0]["content"]
    assert first_content[1]["type"] == "image_url"
    assert first_content[1]["image_url"]["url"].startswith("data:image/png;base64,")
    assert first_content[1]["image_url"]["detail"] == "high"

    doc = fitz.open()
    page = doc.new_page()
    page.insert_text((50, 50), "PDF visual page")
    pdf_bytes = doc.tobytes()
    doc.close()

    pdf_text = await provider.extract_text_from_document(pdf_bytes, mime_type="application/pdf")
    assert pdf_text == "Extracted OpenAI OCR text"
    assert len(captured_payloads) == 2

    with pytest.raises(ProviderError):
        await provider.extract_text_from_document(b"", mime_type="image/png")

    with pytest.raises(ProviderError):
        await provider.extract_text_from_document(b"plain text", mime_type="text/plain")
