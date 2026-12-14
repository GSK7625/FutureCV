export type CvSourceType = "uploaded_cv" | "web_cv" | "profile_fallback" | "unknown";
export type RequirementPriority = "required" | "preferred";
export type EvidenceStatus = "evidenced" | "mentioned_only" | "missing";

export interface RequirementEvidenceItem {
  requirement: string;
  priority: RequirementPriority | string;
  status: EvidenceStatus | string;
  snippet?: string | null;
  location?: string | null;
  page?: number | null;
  sourceSection?: string | null;
  cvSource?: CvSourceType | string | null;
  verifiedFromPdf?: boolean;
  inSkillScore?: boolean;
  note?: string | null;
}

export interface EvidenceStatusMeta {
  tone: "evidenced" | "mentioned_only" | "missing";
  label: string;
}

export function getEvidenceStatusMeta(status?: string | null): EvidenceStatusMeta {
  if (status === "evidenced") {
    return { tone: "evidenced", label: "Có bằng chứng" };
  }
  if (status === "mentioned_only") {
    return { tone: "mentioned_only", label: "Có nhắc đến, cần làm rõ" };
  }
  return { tone: "missing", label: "Chưa tìm thấy trong CV" };
}

export function formatEvidenceSourceLabel(
  cvSource?: string | null,
  verifiedFromPdf?: boolean | null,
): string {
  if (cvSource === "uploaded_cv") {
    return verifiedFromPdf ? "Trích nguyên văn từ PDF" : "CV đã tải lên";
  }
  if (cvSource === "web_cv") {
    return "CV tạo trên hệ thống";
  }
  if (cvSource === "profile_fallback") {
    return "Hồ sơ tài khoản (dữ liệu dự phòng)";
  }
  return "Dữ liệu CV đã trích xuất";
}

export function summarizeEvidenceCounts(items: readonly RequirementEvidenceItem[]): {
  evidenced: number;
  mentionedOnly: number;
  missing: number;
} {
  let evidenced = 0;
  let mentionedOnly = 0;
  let missing = 0;

  for (const item of items) {
    if (item.status === "evidenced") evidenced += 1;
    else if (item.status === "mentioned_only") mentionedOnly += 1;
    else missing += 1;
  }

  return { evidenced, mentionedOnly, missing };
}
