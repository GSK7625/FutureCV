import {
  IconAlertCircle,
  IconCheck,
  IconRefresh,
  IconSparkles,
  IconX,
} from "@tabler/icons-react";
import { Badge, Button } from "~/components/ui";
import { RequirementEvidenceList } from "~/components/shared/RequirementEvidenceList";
import type { JobMatchPreviewResponse } from "~/features/candidate/types";

interface MatchInspectorPanelProps {
  matchPreview?: JobMatchPreviewResponse | null;
  matchLoading: boolean;
  matchError: Error | null;
  onRetryMatch: () => void;
  onClose: () => void;
}

function getScoreStyle(score: number) {
  if (score >= 80) {
    return {
      badge: "success" as const,
      stroke: "#2e7d6b",
      label: "Rất phù hợp",
    };
  }
  if (score >= 50) {
    return {
      badge: "gold" as const,
      stroke: "#c8963e",
      label: "Khá tiềm năng",
    };
  }
  return {
    badge: "danger" as const,
    stroke: "#ba1a1a",
    label: "Cần bổ sung thêm",
  };
}

function MatchScoreDial({ score, isLoading = false }: { score: number; isLoading?: boolean }) {
  const size = 72;
  const strokeWidth = 6;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.min(100, Math.max(0, score));
  const offset = circumference - (clamped / 100) * circumference;
  const style = getScoreStyle(clamped);

  if (isLoading) {
    return (
      <div
        className="relative flex-shrink-0 flex items-center justify-center"
        style={{ width: size, height: size }}
        aria-label="Đang tính điểm phù hợp"
      >
        <svg width={size} height={size} className="animate-spin">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth={strokeWidth}
            className="text-border-strong"
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#c8963e"
            strokeWidth={strokeWidth}
            strokeDasharray={`${circumference * 0.28} ${circumference * 0.72}`}
            strokeLinecap="round"
          />
        </svg>
        <span className="absolute w-2 h-2 rounded-full bg-gold animate-pulse" />
      </div>
    );
  }

  return (
    <div className="relative flex-shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-border-strong"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={style.stroke}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          style={{ transition: "stroke-dashoffset 0.7s cubic-bezier(0.22,1,0.36,1)" }}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="text-lg font-bold text-navy">{clamped}%</span>
      </div>
    </div>
  );
}

export function MatchInspectorPanel({
  matchPreview,
  matchLoading,
  matchError,
  onRetryMatch,
  onClose,
}: MatchInspectorPanelProps) {
  const isInsufficientJobData = matchPreview?.matchStatus === "insufficient_job_data";
  const scoreStyle = matchPreview && !isInsufficientJobData ? getScoreStyle(matchPreview.matchScore) : null;

  return (
    <div className="flex h-full flex-col bg-surface">
      {/* Header */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border-subtle px-4 py-3">
        <div className="flex items-center gap-2 min-w-0">
          <IconSparkles size={16} className="shrink-0 text-gold" />
          <h2 className="truncate text-sm font-bold text-navy">Đối chiếu CV &amp; JD</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng bảng đối chiếu"
          title="Thu gọn bảng đối chiếu"
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-high hover:text-navy transition-colors cursor-pointer"
        >
          <IconX size={16} />
        </button>
      </div>

      {/* Scrollable Inspector Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {matchLoading ? (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-gold/25 bg-gold/5 px-4 py-7 text-center">
            <MatchScoreDial score={0} isLoading />
            <div className="space-y-1">
              <p className="text-xs font-bold text-navy">Đang tính điểm phù hợp &amp; dẫn chứng...</p>
              <p className="text-[11px] text-ink-muted leading-relaxed">
                Hệ thống đang đối chiếu kỹ năng, kinh nghiệm và trích bằng chứng từ CV của bạn.
              </p>
            </div>
          </div>
        ) : matchError ? (
          <div role="alert" className="rounded-xl border border-warning/30 bg-warning/8 p-3.5 space-y-2.5">
            <div className="flex items-start gap-2 text-xs text-ink-variant">
              <IconAlertCircle size={16} className="mt-0.5 shrink-0 text-warning" />
              <span>Không tải được điểm Match chính thức ({matchError.message}). Bạn vẫn có thể trò chuyện bình thường.</span>
            </div>
            <Button size="sm" variant="secondary" className="h-7 px-2.5 text-xs" onClick={onRetryMatch}>
              <IconRefresh size={13} />
              Thử lại
            </Button>
          </div>
        ) : matchPreview && isInsufficientJobData ? (
          <div className="rounded-xl border border-border-subtle bg-surface-low p-4 space-y-2">
            <Badge variant="neutral" shape="pill">
              Chưa đủ dữ liệu để đánh giá
            </Badge>
            <p className="text-xs text-ink-variant leading-relaxed">
              {matchPreview.matchWarning ??
                "Tin tuyển dụng chưa có đủ tiêu chí (kỹ năng, kinh nghiệm hoặc học vấn) để đánh giá độ phù hợp đáng tin cậy."}
            </p>
          </div>
        ) : matchPreview && scoreStyle ? (
          <>
            {/* Score Summary Card */}
            <div className="flex items-center gap-3.5 rounded-xl border border-border-subtle bg-surface-low/50 p-3.5">
              <MatchScoreDial score={matchPreview.matchScore} />
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant={scoreStyle.badge} shape="pill">
                    {scoreStyle.label}
                  </Badge>
                  <Badge variant="neutral" shape="pill">
                    {matchPreview.isAiPreview ? "AI Matching" : "Hệ thống đối chiếu"}
                  </Badge>
                </div>
                <p className="text-[11px] text-ink-muted leading-snug">
                  Khớp <strong className="text-navy">{matchPreview.matchedSkills.length}</strong> kỹ năng
                  {" · "}
                  Thiếu <strong className="text-navy">{matchPreview.missingSkills.length}</strong> kỹ năng
                </p>
              </div>
            </div>

            {/* Matched & Missing Skills */}
            <div className="space-y-3">
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-success">
                  Kỹ năng phù hợp ({matchPreview.matchedSkills.length})
                </p>
                {matchPreview.matchedSkills.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {matchPreview.matchedSkills.map((skill) => (
                      <Badge key={skill} variant="success">
                        <IconCheck size={12} />
                        {skill}
                      </Badge>
                    ))}
                  </div>
                ) : (
                  <p className="text-[12px] italic text-ink-muted">Chưa ghi nhận kỹ năng khớp trực tiếp.</p>
                )}
              </div>

              <div className="space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-warning">
                  Kỹ năng còn thiếu ({matchPreview.missingSkills.length})
                </p>
                {matchPreview.missingSkills.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {matchPreview.missingSkills.map((skill) => (
                      <Badge key={skill} variant="gold">
                        {skill}
                      </Badge>
                    ))}
                  </div>
                ) : (
                  <p className="text-[12px] italic text-ink-muted">Chưa ghi nhận kỹ năng bắt buộc còn thiếu.</p>
                )}
              </div>
            </div>

            {/* JD Requirement Evidence */}
            {matchPreview.requirementEvidence && matchPreview.requirementEvidence.length > 0 && (
              <div className="border-t border-border-subtle pt-3">
                <RequirementEvidenceList items={matchPreview.requirementEvidence} compact />
              </div>
            )}
          </>
        ) : null}
      </div>
    </div>
  );
}
