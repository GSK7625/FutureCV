"""Port interface for document parsing and text extraction."""

from abc import ABC, abstractmethod
from dataclasses import dataclass


@dataclass(frozen=True)
class ParsedPdfPage:
    """Per-page extraction result from a PDF document."""

    page_number: int
    text: str
    char_count: int
    image_coverage_ratio: float = 0.0
    needs_ocr: bool = False


@dataclass(frozen=True)
class ParsedPdfDocument:
    """Full page-aware parse output for a PDF document."""

    pages: list[ParsedPdfPage]
    full_text: str


class DocumentParserPort(ABC):
    """Abstract interface for parsing and extracting raw text from documents."""

    @abstractmethod
    async def parse_pdf(self, file_bytes: bytes) -> str:
        """
        Extract text from raw PDF file bytes.

        Raises:
            DocumentParsingError: If file is invalid or corrupted.
            DocumentSizeLimitExceededError: If file exceeds maximum size limit.
            DocumentPageLimitExceededError: If page count exceeds maximum allowable pages.
        """
        raise NotImplementedError

    async def parse_pdf_pages(self, file_bytes: bytes) -> ParsedPdfDocument:
        """
        Extract text per page with metadata for selective page-level OCR.

        Adapters that do not override this fall back to single-chunk parse_pdf().
        """
        try:
            text = await self.parse_pdf(file_bytes)
        except Exception as exc:
            details = getattr(exc, "details", None)
            if isinstance(details, dict) and details.get("reason") == "empty_or_scanned_pdf":
                return ParsedPdfDocument(
                    pages=[
                        ParsedPdfPage(
                            page_number=1,
                            text="",
                            char_count=0,
                            image_coverage_ratio=1.0,
                            needs_ocr=True,
                        )
                    ],
                    full_text="",
                )
            raise

        stripped = text.strip()
        if not stripped:
            return ParsedPdfDocument(
                pages=[
                    ParsedPdfPage(
                        page_number=1,
                        text="",
                        char_count=0,
                        image_coverage_ratio=1.0,
                        needs_ocr=True,
                    )
                ],
                full_text="",
            )

        return ParsedPdfDocument(
            pages=[
                ParsedPdfPage(
                    page_number=1,
                    text=text,
                    char_count=len(stripped),
                    image_coverage_ratio=0.0,
                    needs_ocr=False,
                )
            ],
            full_text=text,
        )

    async def render_page_image(self, file_bytes: bytes, page_number: int, dpi: int = 180) -> bytes | None:
        """Render a 1-based PDF page to PNG bytes for selective OCR, or None if unavailable."""
        return None
