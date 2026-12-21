"""Contracts for CV Analysis feature."""

from typing import Literal

from pydantic import BaseModel, Field, field_validator

from app.contracts.common import ResponseMeta
from app.contracts.cv import StructuredCv


class CvPageText(BaseModel):
    """Extracted text and provenance for a single CV page."""

    page_number: int = Field(ge=1, description="1-based page number in the source PDF")
    text: str = Field(default="", description="Extracted text content of the page")
    extraction_method: Literal["text", "ocr", "partial", "unreadable"] = Field(
        description="How text on this page was obtained"
    )


class CvAnalysisContentRequest(BaseModel):
    """Request payload when sending trusted raw text or pre-extracted content instead of PDF file."""

    raw_text: str = Field(
        ...,
        min_length=1,
        max_length=50_000,
        description="Raw extracted text of the CV document (1 to 50,000 characters)",
    )
    candidate_id: str | None = Field(
        default=None,
        max_length=256,
        description="Optional candidate identifier for tracking",
    )

    @field_validator("raw_text")
    @classmethod
    def validate_raw_text(cls, v: str) -> str:
        """Ensure raw_text is not whitespace-only."""
        if not v.strip():
            raise ValueError("raw_text cannot be empty or whitespace only")
        return v


class CvAnalysisResponse(BaseModel):
    """Result of CV analysis containing structured extraction and quality evaluation."""

    structured_cv: StructuredCv = Field(description="Extracted structured CV information")
    cv_score: int = Field(description="Overall CV quality score between 0 and 100", ge=0, le=100)
    strengths: list[str] = Field(default_factory=list, description="Key structural and content strengths identified")
    weaknesses: list[str] = Field(default_factory=list, description="Weaknesses or missing critical components")
    improvement_suggestions: list[str] = Field(
        default_factory=list,
        description="Actionable suggestions to improve CV quality and impact",
    )
    missing_skills: list[str] = Field(
        default_factory=list,
        description="Recommended complementary skills missing from the CV for the candidate's domain",
    )
    meta: ResponseMeta = Field(default_factory=ResponseMeta, description="Execution metadata")
    raw_text: str | None = Field(default=None, description="Raw extracted text of the CV document")
    pages: list[CvPageText] = Field(
        default_factory=list,
        description="Per-page extracted text with 1-based page numbers (populated for PDF analysis)",
    )
    ocr_pages: list[int] = Field(
        default_factory=list,
        description="1-based page numbers extracted via Vision OCR",
    )
    partial_pages: list[int] = Field(
        default_factory=list,
        description="1-based page numbers where OCR failed or was incomplete while partial native text was kept",
    )
    unreadable_pages: list[int] = Field(
        default_factory=list,
        description="1-based page numbers with no usable extracted content",
    )
    warnings: list[str] = Field(
        default_factory=list,
        description="Non-fatal extraction warnings for partially read or unreadable PDF pages",
    )
