import { useEffect, useState } from "react";
import {
  IconSparkles,
  IconLoader2,
  IconRefresh,
  IconBriefcase,
  IconSchool,
  IconCheck,
  IconAlertCircle,
} from "@tabler/icons-react";
import type { JobMatchPreviewResponse } from "../../types";
import { RequirementEvidenceList } from "~/components/shared/RequirementEvidenceList";

interface MatchPreviewSectionProps {
  preview: JobMatchPreviewResponse | null | undefined;
  isLoading: boolean;
  hasAnalyzed: boolean;
  onAnalyze: () => void;
  selectedCvTitle?: string | null;
  isCvChangedAfterAnalysis?: boolean;
  scanKey?: string;
}

const LOADING_STAGES = [
  { threshold: 15, label: "Đọc & trích xuất cấu trúc CV" },
  { threshold: 42, label: "Đối chiếu kỹ năng & yêu cầu JD" },
  { threshold: 68, label: "Xác thực bằng chứng theo trang PDF" },
  { threshold: 84, label: "Tổng hợp điểm tương thích & nhận xét AI" },
] as const;

function CircularScoreDial({
  percent,
  strokeColor,
  subtitle,
  spinning = false,
}: {
  percent: number;
  strokeColor: string;
  subtitle: string;
  spinning?: boolean;
}) {
  const size = 104;
  const strokeWidth = 8;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.min(100, Math.max(0, percent));
  const offset = circumference - (clamped / 100) * circumference;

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
          className="text-slate-100"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          style={{
            transition: spinning ? "stroke-dashoffset 120ms linear" : "stroke-dashoffset 90ms linear",
          }}
        />
      </svg>

      {spinning && (
        <svg
          width={size}
          height={size}
          className="absolute inset-0 animate-spin pointer-events-none"
        >
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#c8963e"
            strokeWidth={3}
            strokeDasharray={`${circumference * 0.16} ${circumference * 0.84}`}
            strokeLinecap="round"
          />
        </svg>
      )}

      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-2xl font-bold text-navy tabular-nums leading-none">
          {clamped}%
        </span>
        <span className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
          {subtitle}
        </span>
      </div>
    </div>
  );
}

export function MatchPreviewSection({
  preview,
  isLoading,
  hasAnalyzed,
  onAnalyze,
  selectedCvTitle,
  isCvChangedAfterAnalysis,
  scanKey = "",
}: MatchPreviewSectionProps) {
  const [loadingProgress, setLoadingProgress] = useState(12);
  const [displayScore, setDisplayScore] = useState(0);

  const isInsufficientJobData = preview?.matchStatus === "insufficient_job_data";
  const targetScore =
    !isLoading && preview && !isInsufficientJobData
      ? Math.min(100, Math.max(0, preview.matchScore))
      : 0;

  // Smooth asymptotically rising loading progress (8% -> 92%) while waiting on AI
  useEffect(() => {
    if (!isLoading) return;
    setLoadingProgress(12);

    const timer = window.setInterval(() => {
      setLoadingProgress((prev) => {
        if (prev >= 92) return 92;
        const remaining = 92 - prev;
        const step = Math.max(1, Math.round(remaining * 0.12));
        return Math.min(92, prev + step);
      });
    }, 160);

    return () => window.clearInterval(timer);
  }, [isLoading]);

  // Smooth ease-out cubic count-up (0 -> actual matchScore) whenever analysis completes
  useEffect(() => {
    if (isLoading || !preview || isInsufficientJobData) {
      setDisplayScore(0);
      return;
    }

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    if (prefersReducedMotion || targetScore === 0) {
      setDisplayScore(targetScore);
      return;
    }

    let rafId = 0;
    const duration = 900;
    const startTime = performance.now();
    setDisplayScore(0);

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplayScore(Math.round(eased * targetScore));
      if (t < 1) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isLoading, preview, isInsufficientJobData, targetScore, scanKey]);

  const getScoreMeta = (score: number) => {
    if (score >= 80) {
      return {
        badgeBg: "bg-emerald-600 text-white",
        barGradient: "from-emerald-500 to-teal-500",
        stroke: "#2e7d6b",
        topAccent: "from-emerald-500 via-teal-500 to-emerald-400",
        label: "Rất phù hợp",
      };
    }
    if (score >= 50) {
      return {
        badgeBg: "bg-amber-600 text-white",
        barGradient: "from-amber-500 to-emerald-500",
        stroke: "#c8963e",
        topAccent: "from-amber-500 via-gold to-emerald-500",
        label: "Khá tiềm năng",
      };
    }
    return {
      badgeBg: "bg-rose-600 text-white",
      barGradient: "from-rose-500 to-amber-500",
      stroke: "#ba1a1a",
      topAccent: "from-rose-500 to-amber-500",
      label: "Cần cân nhắc",
    };
  };

  const scoreMeta = preview
    ? isInsufficientJobData
      ? {
          badgeBg: "bg-slate-600 text-white",
          barGradient: "from-slate-300 to-slate-400",
          stroke: "#64748b",
          topAccent: "from-slate-300 to-slate-400",
          label: "Chưa đủ dữ liệu để đánh giá",
        }
      : getScoreMeta(targetScore)
    : null;

  return (
    <section className="overflow-hidden rounded-2xl border border-border-subtle bg-white shadow-sm transition-all">
      {/* Subtle top semantic bar */}
      <div
        className={`h-1 w-full bg-gradient-to-r ${
          isLoading
            ? "from-amber-400 via-gold to-emerald-500"
            : scoreMeta?.topAccent ?? "from-navy/30 via-gold to-navy/30"
        }`}
      />

      <div className="p-5 sm:p-6">
        {/* Card Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-navy/8 pb-4 mb-4 gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-100/80 border border-amber-300/50 flex items-center justify-center text-amber-700 shrink-0">
              <IconSparkles size={19} />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm sm:text-base font-bold text-navy">
                  Độ phù hợp hồ sơ (AI Match Preview)
                </h3>
                {selectedCvTitle && (
                  <span className="hidden md:inline-block px-2 py-0.5 rounded-full bg-navy/6 text-navy text-[11px] font-semibold truncate max-w-[200px]">
                    {selectedCvTitle}
                  </span>
                )}
              </div>
              <p className="text-xs text-ink-variant mt-0.5">
                Phân tích đối chiếu toàn diện kỹ năng, kinh nghiệm và học vấn với yêu cầu vị trí
              </p>
            </div>
          </div>

          {isLoading ? (
            <div className="inline-flex items-center gap-2 text-xs font-bold text-amber-800 bg-amber-50 px-3.5 py-1.5 rounded-full border border-amber-200 self-start sm:self-auto tabular-nums">
              <IconLoader2 size={14} className="animate-spin text-amber-700" />
              <span>Đang chấm... {loadingProgress}%</span>
            </div>
          ) : hasAnalyzed && preview ? (
            <div className="flex items-center gap-2 self-start sm:self-auto">
              <div
                className={`px-3.5 py-1 rounded-full text-xs font-bold shadow-2xs transition-colors tabular-nums ${
                  scoreMeta?.badgeBg || "bg-navy text-white"
                }`}
              >
                {isInsufficientJobData
                  ? "Chưa đủ dữ liệu để đánh giá"
                  : `${displayScore}% Phù hợp • ${scoreMeta?.label}`}
              </div>
              <button
                type="button"
                onClick={onAnalyze}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-border-subtle text-xs font-medium text-navy hover:border-gold hover:bg-gold/5 transition-colors cursor-pointer"
                title="Phân tích lại"
              >
                <IconRefresh size={13} />
                <span>Quét lại</span>
              </button>
            </div>
          ) : null}
        </div>

        {/* State 1: Live Animated Scanning & Progressive Percentage */}
        {isLoading ? (
          <div className="rounded-xl border border-gold/25 bg-surface-low/50 p-4 sm:p-5">
            <div className="flex flex-col sm:flex-row items-center gap-5">
              <CircularScoreDial
                percent={loadingProgress}
                strokeColor="#1a2c4e"
                subtitle="Đang quét"
                spinning
              />

              <div className="flex-1 w-full space-y-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-navy">
                      AI đang đối chiếu hồ sơ với yêu cầu công việc...
                    </span>
                    <span className="font-bold text-gold tabular-nums">{loadingProgress}%</span>
                  </div>
                  <div className="w-full bg-navy/8 h-2.5 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-amber-500 via-teal-500 to-emerald-500 rounded-full transition-all duration-150 ease-out"
                      style={{ width: `${loadingProgress}%` }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  {LOADING_STAGES.map((stage, idx) => {
                    const done = loadingProgress >= stage.threshold;
                    const active =
                      !done &&
                      (idx === 0 || loadingProgress >= LOADING_STAGES[idx - 1].threshold);
                    return (
                      <div
                        key={stage.label}
                        className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs transition-colors ${
                          done
                            ? "border-emerald-200 bg-emerald-50/70 text-emerald-800 font-medium"
                            : active
                              ? "border-gold/40 bg-white text-navy font-semibold"
                              : "border-border-subtle bg-white/60 text-ink-muted"
                        }`}
                      >
                        {done ? (
                          <IconCheck size={14} className="shrink-0 text-emerald-600" />
                        ) : active ? (
                          <span className="h-3.5 w-3.5 shrink-0 rounded-full border-2 border-navy/20 border-t-gold animate-spin" />
                        ) : (
                          <span className="h-2 w-2 mx-0.5 shrink-0 rounded-full bg-slate-300" />
                        )}
                        <span className="truncate">{stage.label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        ) : !hasAnalyzed ? (
          /* State 2: Ready / Prompt to Scan */
          <div className="py-1">
            <p className="text-xs sm:text-sm text-ink-variant leading-relaxed">
              Sử dụng AI để kiểm tra nhanh mức độ phù hợp của bản CV{" "}
              {selectedCvTitle ? (
                <strong className="text-navy font-semibold">“{selectedCvTitle}”</strong>
              ) : (
                "đang chọn"
              )}{" "}
              và đối chiếu bằng chứng cho từng yêu cầu trong JD trước khi nộp đơn.
            </p>
            <div className="mt-4 flex items-center justify-start">
              <button
                type="button"
                onClick={onAnalyze}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-navy text-white text-xs font-semibold hover:bg-navy-secondary transition-all shadow-xs cursor-pointer active:scale-[0.98]"
              >
                <IconSparkles size={15} className="text-gold" />
                <span>Phân tích độ phù hợp với AI</span>
              </button>
            </div>
          </div>
        ) : preview ? (
          /* State 3: Animated Score Count-Up + Full Breakdown */
          <div className="space-y-4">
            {isCvChangedAfterAnalysis && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl bg-amber-50 border border-amber-200/70 text-xs">
                <span className="text-amber-900 font-medium">
                  Bạn vừa chọn một bản CV khác. Bấm cập nhật để xem phân tích cho bản CV mới.
                </span>
                <button
                  type="button"
                  onClick={onAnalyze}
                  className="px-3 py-1 rounded-lg bg-navy text-white font-semibold hover:bg-navy-secondary transition-colors shrink-0 inline-flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
                >
                  <IconRefresh size={13} />
                  <span>Cập nhật phân tích</span>
                </button>
              </div>
            )}

            {/* Match Score Hero Dial + Progress Bar OR Insufficient Job Data */}
            {isInsufficientJobData ? (
              <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-xs text-slate-700">
                <IconAlertCircle size={16} className="shrink-0 text-slate-500 mt-0.5" />
                <span>
                  {preview.matchWarning ??
                    "Tin tuyển dụng chưa có đủ tiêu chí (kỹ năng, kinh nghiệm hoặc học vấn) để đánh giá độ phù hợp đáng tin cậy."}
                </span>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row items-center gap-5 rounded-xl border border-border-subtle bg-surface-low/50 p-4">
                <CircularScoreDial
                  percent={displayScore}
                  strokeColor={scoreMeta?.stroke ?? "#c8963e"}
                  subtitle="Độ phù hợp"
                />

                <div className="flex-1 w-full space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-navy">Chỉ số tương thích tổng thể</span>
                    <span className="text-sm font-bold text-navy tabular-nums">
                      {displayScore}/100
                    </span>
                  </div>

                  <div className="w-full bg-navy/8 h-2.5 rounded-full overflow-hidden">
                    <div
                      className={`h-full bg-gradient-to-r ${
                        scoreMeta?.barGradient || "from-amber-500 to-emerald-500"
                      } rounded-full transition-[width] duration-100 ease-linear`}
                      style={{ width: `${displayScore}%` }}
                    />
                  </div>

                  <p className="text-xs text-ink-muted">
                    Đánh giá tổng hợp giữa kỹ năng khớp ({preview.matchedSkills?.length || 0}), kỹ năng còn thiếu ({preview.missingSkills?.length || 0}), kinh nghiệm và học vấn.
                  </p>
                </div>
              </div>
            )}

            {/* Criteria Breakdown: 3 Columns Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {/* 1. Kỹ năng tương thích */}
              <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200/60 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-1.5 mb-2">
                    <div className="w-5 h-5 rounded-full bg-emerald-200/80 text-emerald-800 flex items-center justify-center shrink-0">
                      <IconCheck size={12} stroke={3} />
                    </div>
                    <span className="text-[11px] uppercase tracking-wider font-bold text-emerald-900">
                      Kỹ năng khớp ({preview.matchedSkills?.length || 0})
                    </span>
                  </div>
                  {preview.matchedSkills && preview.matchedSkills.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {preview.matchedSkills.map((sk) => (
                        <span
                          key={sk}
                          className="px-2 py-0.5 rounded-md bg-white border border-emerald-300/60 text-emerald-800 text-[11px] font-medium shadow-2xs"
                        >
                          {sk}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-ink-muted italic">Chưa ghi nhận kỹ năng khớp trực tiếp</p>
                  )}
                </div>

                {preview.missingSkills && preview.missingSkills.length > 0 && (
                  <div className="mt-3 pt-2.5 border-t border-emerald-200/50">
                    <span className="text-[10px] uppercase tracking-wider font-semibold text-amber-800 block mb-1">
                      Cần bổ sung ({preview.missingSkills.length}):
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {preview.missingSkills.map((sk) => (
                        <span
                          key={sk}
                          className="px-1.5 py-0.5 rounded bg-amber-100/80 border border-amber-300/60 text-amber-900 text-[10px] font-medium"
                        >
                          {sk}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* 2. Kinh nghiệm thực tế */}
              <div className="p-3.5 rounded-xl bg-navy/5 border border-navy/10 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-1.5 mb-2">
                    <div className="w-5 h-5 rounded-full bg-navy/10 text-navy flex items-center justify-center shrink-0">
                      <IconBriefcase size={12} stroke={2.5} />
                    </div>
                    <span className="text-[11px] uppercase tracking-wider font-bold text-navy">
                      Kinh nghiệm làm việc
                    </span>
                  </div>
                  <p className="text-xs text-ink-variant leading-relaxed">
                    {preview.experienceComparison ||
                      "Đã đối chiếu số năm kinh nghiệm thực tế với yêu cầu của vị trí."}
                  </p>
                </div>
              </div>

              {/* 3. Trình độ học vấn & Bằng cấp */}
              <div className="p-3.5 rounded-xl bg-navy/5 border border-navy/10 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-1.5 mb-2">
                    <div className="w-5 h-5 rounded-full bg-navy/10 text-navy flex items-center justify-center shrink-0">
                      <IconSchool size={12} stroke={2.5} />
                    </div>
                    <span className="text-[11px] uppercase tracking-wider font-bold text-navy">
                      Trình độ học vấn
                    </span>
                  </div>
                  <p className="text-xs text-ink-variant leading-relaxed">
                    {preview.educationComparison ||
                      "Đáp ứng yêu cầu học vấn và chuyên ngành đào tạo."}
                  </p>
                </div>
              </div>
            </div>

            {!isInsufficientJobData &&
              preview.requirementEvidence &&
              preview.requirementEvidence.length > 0 && (
                <div className="rounded-xl border border-navy/10 bg-white p-4">
                  <RequirementEvidenceList items={preview.requirementEvidence} />
                </div>
              )}

            {/* AI Explanation & Recommendations */}
            {preview.explanationDetails ? (
              <div className="bg-surface-low/90 p-4 rounded-xl border border-navy/10 space-y-3">
                <div className="flex items-center gap-1.5 text-xs font-bold text-navy">
                  <IconSparkles size={14} className="text-amber-600" />
                  <span>Đánh giá chuyên sâu &amp; Lời khuyên từ AI:</span>
                </div>
                <p className="text-xs text-ink leading-relaxed font-medium">
                  {preview.explanationDetails.summary}
                </p>

                {preview.explanationDetails.strengths && preview.explanationDetails.strengths.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    <span className="text-[10px] uppercase tracking-wider font-bold text-emerald-800 block">
                      Điểm mạnh có bằng chứng xác thực:
                    </span>
                    <div className="space-y-1">
                      {preview.explanationDetails.strengths.map((st, idx) => (
                        <div key={idx} className="flex items-start gap-1.5 text-xs text-ink-variant">
                          <span className="text-emerald-600 mt-0.5">•</span>
                          <span>
                            <strong className="text-navy">{st.item}</strong>: {st.statement}{" "}
                            {st.evidence_source && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                                {st.evidence_source}
                              </span>
                            )}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {preview.explanationDetails.gaps && preview.explanationDetails.gaps.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    <span className="text-[10px] uppercase tracking-wider font-bold text-amber-800 block">
                      Khoảng cách yêu cầu &amp; rủi ro:
                    </span>
                    <div className="space-y-1">
                      {preview.explanationDetails.gaps.map((gap, idx) => (
                        <div key={idx} className="flex items-start gap-1.5 text-xs text-ink-variant">
                          <span className="text-amber-600 mt-0.5">•</span>
                          <span>
                            <strong className="text-navy">{gap.requirement}</strong>: {gap.statement}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {preview.explanationDetails.recommendations && preview.explanationDetails.recommendations.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    <span className="text-[10px] uppercase tracking-wider font-bold text-navy block">
                      Khuyến nghị cải thiện hồ sơ:
                    </span>
                    <div className="space-y-1">
                      {preview.explanationDetails.recommendations.map((rec, idx) => (
                        <div key={idx} className="flex items-start gap-1.5 text-xs text-ink-variant">
                          <span className="text-navy mt-0.5 font-semibold">{idx + 1}.</span>
                          <span>{rec}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : preview.explanation ? (
              <div className="bg-surface-low/90 p-4 rounded-xl border border-navy/10 space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-navy">
                  <IconSparkles size={14} className="text-amber-600" />
                  <span>Đánh giá chuyên sâu &amp; Lời khuyên từ AI:</span>
                </div>
                <p className="text-xs text-ink-variant leading-relaxed whitespace-pre-line">
                  {preview.explanation}
                </p>
              </div>
            ) : null}
          </div>
        ) : (
          <p className="text-xs text-ink-muted italic py-1">
            Không thể tải thông tin phân tích độ phù hợp. Bạn vẫn có thể nộp hồ sơ bình thường.
          </p>
        )}
      </div>
    </section>
  );
}
