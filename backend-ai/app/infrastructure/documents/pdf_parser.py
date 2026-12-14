"""PyMuPDF-based secure document parser implementing DocumentParserPort."""

import anyio
import fitz  # PyMuPDF

from app.core.config import Settings, get_settings
from app.core.exceptions import (
    DocumentPageLimitExceededError,
    DocumentParsingError,
    DocumentSizeLimitExceededError,
)
from app.observability.logging import get_logger
from app.ports.document_parser import DocumentParserPort, ParsedPdfDocument, ParsedPdfPage

logger = get_logger(__name__)

_TextBlock = tuple[float, float, float, float, str]


def _compute_rects_union_area(rects: list[tuple[float, float, float, float]]) -> float:
    """Compute exact union area of axis-aligned (x0, y0, x1, y1) rectangles via sweep line."""
    if not rects:
        return 0.0

    xs = sorted({coord for r in rects for coord in (r[0], r[2])})
    total_area = 0.0
    for idx in range(len(xs) - 1):
        x0, x1 = xs[idx], xs[idx + 1]
        if x1 <= x0:
            continue
        ys = sorted((r[1], r[3]) for r in rects if r[0] <= x0 and r[2] >= x1)
        if not ys:
            continue

        cur_start, cur_end = ys[0]
        y_covered = 0.0
        for next_start, next_end in ys[1:]:
            if next_start <= cur_end:
                cur_end = max(cur_end, next_end)
            else:
                y_covered += cur_end - cur_start
                cur_start, cur_end = next_start, next_end
        y_covered += cur_end - cur_start
        total_area += (x1 - x0) * y_covered

    return total_area


def _compute_page_image_coverage(page: fitz.Page) -> float:
    """Estimate fraction of page area covered by embedded raster images (0.0 to 1.0)."""
    page_rect = page.rect
    page_area = float(page_rect.width * page_rect.height)
    if page_area <= 0.0:
        return 0.0

    rects: list[tuple[float, float, float, float]] = []
    for img in page.get_images(full=True):
        xref = img[0]
        for rect in page.get_image_rects(xref):
            clipped = rect & page_rect
            if not clipped.is_empty and clipped.width > 1.0 and clipped.height > 1.0:
                rects.append((float(clipped.x0), float(clipped.y0), float(clipped.x1), float(clipped.y1)))

    union_area = _compute_rects_union_area(rects)
    return min(1.0, max(0.0, union_area / page_area))


def _extract_page_text(page: fitz.Page) -> str:
    """Extract page text while preserving two-column reading order when a column gutter exists."""
    page_width = float(page.rect.width)
    raw_blocks = page.get_text("blocks")
    text_blocks: list[_TextBlock] = []
    for blk in raw_blocks:
        if len(blk) >= 7 and blk[6] == 0:
            cleaned = str(blk[4] or "").strip()
            if cleaned:
                text_blocks.append((float(blk[0]), float(blk[1]), float(blk[2]), float(blk[3]), cleaned))

    if page_width <= 0.0 or len(text_blocks) < 4:
        return page.get_text("text") or ""

    min_gutter = 0.28 * page_width
    max_gutter = 0.58 * page_width
    candidates: set[float] = {
        round(ratio * page_width, 2) for ratio in (0.30, 0.34, 0.38, 0.42, 0.46, 0.50, 0.54)
    }
    for b_left in text_blocks:
        for b_right in text_blocks:
            if b_right[0] > b_left[2]:
                mid = (b_left[2] + b_right[0]) / 2.0
                if min_gutter <= mid <= max_gutter:
                    candidates.add(round(mid, 2))

    best_split: tuple[tuple[int, int, float], list[_TextBlock], list[_TextBlock], list[_TextBlock]] | None = None
    for gutter in sorted(candidates):
        left = [b for b in text_blocks if b[2] <= gutter + 4.0 and (b[0] + b[2]) / 2.0 < gutter]
        left_set = set(left)
        right = [b for b in text_blocks if b not in left_set and b[0] >= gutter - 4.0]
        if len(left) < 2 or len(right) < 2:
            continue

        left_min_y = min(b[1] for b in left)
        left_max_y = max(b[3] for b in left)
        right_min_y = min(b[1] for b in right)
        right_max_y = max(b[3] for b in right)
        if min(left_max_y, right_max_y) <= max(left_min_y, right_min_y):
            continue

        right_set = set(right)
        spanning = [b for b in text_blocks if b not in left_set and b not in right_set]
        col_top_y = min(left_min_y, right_min_y)
        body_spanning = [b for b in spanning if b[3] > col_top_y + 12.0]
        body_count = len(left) + len(right) + len(body_spanning)
        if body_count <= 0 or (len(left) + len(right)) < 0.7 * body_count:
            continue

        score = (len(left) + len(right), -len(body_spanning), -abs(gutter - 0.42 * page_width))
        if best_split is None or score > best_split[0]:
            best_split = (score, left, right, spanning)

    if best_split is None:
        return page.get_text("text") or ""

    _, left, right, spanning = best_split
    col_top_y = min(min(b[1] for b in left), min(b[1] for b in right))
    header_blocks = sorted((b for b in spanning if b[3] <= col_top_y + 12.0), key=lambda b: (round(b[1], 1), b[0]))
    other_spanning = sorted((b for b in spanning if b[3] > col_top_y + 12.0), key=lambda b: (round(b[1], 1), b[0]))
    ordered = [
        *header_blocks,
        *sorted(left, key=lambda b: (round(b[1], 1), b[0])),
        *sorted(right, key=lambda b: (round(b[1], 1), b[0])),
        *other_spanning,
    ]
    return "\n".join(b[4] for b in ordered)


class PyMuPdfDocumentParser(DocumentParserPort):
    """Secure PDF text extraction using PyMuPDF executed in background threadpool."""

    def __init__(self, settings: Settings | None = None) -> None:
        self.settings = settings or get_settings()

    def _validate_and_open(self, file_bytes: bytes) -> fitz.Document:
        """Validate byte limits and PDF magic header, then open PyMuPDF document."""
        byte_len = len(file_bytes)
        if byte_len > self.settings.max_upload_size_bytes:
            raise DocumentSizeLimitExceededError(
                max_size_bytes=self.settings.max_upload_size_bytes,
                actual_size_bytes=byte_len,
            )

        header_prefix = file_bytes[:1024]
        if b"%PDF-" not in header_prefix:
            raise DocumentParsingError(
                "Invalid PDF format: file does not contain a valid %PDF- header in the initial 1024 bytes",
                details={"reason": "invalid_magic_bytes"},
            )

        try:
            doc = fitz.open(stream=file_bytes, filetype="pdf")
        except Exception as e:
            raise DocumentParsingError(
                f"Failed to open PDF document: {e!s}",
                details={"reason": "corrupt_pdf"},
            ) from e

        if doc.page_count > self.settings.max_pdf_pages:
            actual_pages = doc.page_count
            doc.close()
            raise DocumentPageLimitExceededError(
                max_pages=self.settings.max_pdf_pages,
                actual_pages=actual_pages,
            )

        if doc.page_count == 0:
            doc.close()
            raise DocumentParsingError(
                "PDF document contains no pages",
                details={"reason": "empty_or_scanned_pdf"},
            )

        return doc

    def _sync_parse_pages(self, file_bytes: bytes) -> ParsedPdfDocument:
        """Synchronously parse PDF per page with image-coverage telemetry and OCR flags."""
        doc = self._validate_and_open(file_bytes)
        try:
            pages: list[ParsedPdfPage] = []
            accumulated_chars = 0

            for page_idx in range(doc.page_count):
                page = doc.load_page(page_idx)
                page_text = _extract_page_text(page)
                separator_len = 2 if pages else 0
                accumulated_chars += len(page_text) + separator_len

                if accumulated_chars > self.settings.max_extracted_text_chars:
                    raise DocumentParsingError(
                        f"Extracted CV text exceeds the maximum allowable limit of "
                        f"{self.settings.max_extracted_text_chars} characters",
                        details={
                            "reason": "text_limit_exceeded",
                            "max_chars": self.settings.max_extracted_text_chars,
                            "processed_pages": page_idx + 1,
                        },
                    )

                char_count = len(page_text.strip())
                image_ratio = round(_compute_page_image_coverage(page), 4)
                needs_ocr = char_count < self.settings.ocr_min_char_threshold or (
                    image_ratio >= self.settings.ocr_image_coverage_threshold
                    and char_count < self.settings.ocr_image_page_max_chars
                )
                pages.append(
                    ParsedPdfPage(
                        page_number=page_idx + 1,
                        text=page_text,
                        char_count=char_count,
                        image_coverage_ratio=image_ratio,
                        needs_ocr=needs_ocr,
                    )
                )

            full_text = "\n\n".join(p.text for p in pages if p.text.strip()).strip()
            logger.info("Parsed PDF per page (%d pages, %d native chars)", doc.page_count, len(full_text))
            return ParsedPdfDocument(pages=pages, full_text=full_text)
        finally:
            doc.close()

    def _sync_parse(self, file_bytes: bytes) -> str:
        """Synchronous CPU-bound PDF extraction raising if no native text exists."""
        parsed = self._sync_parse_pages(file_bytes)
        if not parsed.full_text:
            raise DocumentParsingError(
                "PDF document contains no extractable text (it may be a scanned image)",
                details={"reason": "empty_or_scanned_pdf"},
            )
        return parsed.full_text

    def _sync_render_page_image(self, file_bytes: bytes, page_number: int, dpi: int) -> bytes | None:
        """Render a single 1-based page to RGB PNG bytes for Vision OCR."""
        if b"%PDF-" not in file_bytes[:1024]:
            return None

        doc = fitz.open(stream=file_bytes, filetype="pdf")
        try:
            if page_number < 1 or page_number > doc.page_count:
                return None
            page = doc.load_page(page_number - 1)
            pixmap = page.get_pixmap(dpi=dpi, alpha=False)
            return bytes(pixmap.tobytes("png"))
        finally:
            doc.close()

    async def parse_pdf(self, file_bytes: bytes) -> str:
        """Asynchronously parse PDF by offloading to anyio thread pool."""
        return await anyio.to_thread.run_sync(self._sync_parse, file_bytes)

    async def parse_pdf_pages(self, file_bytes: bytes) -> ParsedPdfDocument:
        """Asynchronously extract per-page PDF text and OCR signals via thread pool."""
        return await anyio.to_thread.run_sync(self._sync_parse_pages, file_bytes)

    async def render_page_image(self, file_bytes: bytes, page_number: int, dpi: int = 180) -> bytes | None:
        """Asynchronously render a single 1-based PDF page to PNG bytes."""
        return await anyio.to_thread.run_sync(self._sync_render_page_image, file_bytes, page_number, dpi)
