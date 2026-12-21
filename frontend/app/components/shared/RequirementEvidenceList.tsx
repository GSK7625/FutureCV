import { IconAlertCircle, IconCheck, IconFileText, IconMinus } from "@tabler/icons-react";
import {
  formatEvidenceSourceLabel,
  getEvidenceStatusMeta,
  summarizeEvidenceCounts,
  type RequirementEvidenceItem,
} from "~/features/matching/evidenceUtils";

interface RequirementEvidenceListProps {
  items: readonly RequirementEvidenceItem[];
  compact?: boolean;
  title?: string;
}

export function RequirementEvidenceList({
  items,
  compact = false,
  title = "Đối chiếu yêu cầu JD với bằng chứng CV",
}: RequirementEvidenceListProps) {
  if (!items.length) return null;

  const counts = summarizeEvidenceCounts(items);
  const firstWithSource = items.find((item) => item.verifiedFromPdf) ?? items[0];
  const headerSourceLabel = formatEvidenceSourceLabel(
    firstWithSource?.cvSource,
    Boolean(firstWithSource?.verifiedFromPdf),
  );

  return (
    <div className={compact ? "space-y-2" : "space-y-2.5"}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <IconFileText size={compact ? 14 : 15} className="text-navy shrink-0" aria-hidden="true" />
          <span className={compact ? "text-[11px] font-bold text-navy" : "text-xs font-bold text-navy"}>
            {title}
          </span>
          <span className="rounded-full border border-border-subtle bg-surface-low px-2 py-0.5 text-[10px] font-medium text-ink-variant">
            {headerSourceLabel}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          {counts.evidenced > 0 && (
            <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 font-semibold text-emerald-700">
              {counts.evidenced} có bằng chứng
            </span>
          )}
          {counts.mentionedOnly > 0 && (
            <span className="rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 font-semibold text-amber-800">
              {counts.mentionedOnly} cần làm rõ
            </span>
          )}
          {counts.missing > 0 && (
            <span className="rounded-full bg-slate-100 border border-slate-200 px-2 py-0.5 font-semibold text-slate-600">
              {counts.missing} chưa thấy
            </span>
          )}
        </div>
      </div>

      <div className={compact ? "space-y-1.5" : "space-y-2"}>
        {items.map((item) => {
          const statusMeta = getEvidenceStatusMeta(item.status);
          const itemSourceLabel = formatEvidenceSourceLabel(item.cvSource, item.verifiedFromPdf);
          const pillClass =
            statusMeta.tone === "evidenced"
              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
              : statusMeta.tone === "mentioned_only"
                ? "bg-amber-50 text-amber-800 border-amber-200"
                : "bg-slate-100 text-slate-600 border-slate-200";
          const cardClass =
            statusMeta.tone === "evidenced"
              ? "border-emerald-200/70 bg-emerald-50/25"
              : statusMeta.tone === "mentioned_only"
                ? "border-amber-200/70 bg-amber-50/25"
                : "border-border-subtle bg-surface-low/60";

          return (
            <div
              key={`${item.priority}:${item.requirement}`}
              className={`rounded-default border ${cardClass} ${compact ? "p-2.5" : "p-3"}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                  <span className={compact ? "text-xs font-bold text-navy" : "text-xs font-bold text-navy"}>
                    {item.requirement}
                  </span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                      item.priority === "required"
                        ? "bg-navy/10 text-navy"
                        : "bg-surface-high text-ink-muted"
                    }`}
                  >
                    {item.priority === "required" ? "Bắt buộc" : "Ưu tiên"}
                  </span>
                </div>

                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${pillClass}`}
                >
                  {statusMeta.tone === "evidenced" ? (
                    <IconCheck size={11} aria-hidden="true" />
                  ) : statusMeta.tone === "mentioned_only" ? (
                    <IconAlertCircle size={11} aria-hidden="true" />
                  ) : (
                    <IconMinus size={11} aria-hidden="true" />
                  )}
                  <span>{statusMeta.label}</span>
                </span>
              </div>

              {(item.location || item.snippet) && (
                <div className="mt-1.5 space-y-1 text-xs">
                  {item.location && (
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-ink-muted">
                      <span className="font-medium text-navy/90">{item.location}</span>
                      <span>·</span>
                      <span>{itemSourceLabel}</span>
                    </div>
                  )}
                  {item.snippet && (
                    <blockquote className="rounded border border-border-subtle/80 bg-white/90 px-2.5 py-1.5 text-[11px] italic text-ink-variant leading-relaxed">
                      "{item.snippet}"
                    </blockquote>
                  )}
                </div>
              )}

              {item.note && (
                <p
                  className={`mt-1.5 text-[11px] leading-snug ${
                    !item.inSkillScore && item.status !== "missing"
                      ? "font-medium text-amber-800"
                      : "text-ink-muted"
                  }`}
                >
                  {item.note}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
