import { Link } from "react-router";
import {
  IconAlertCircle,
  IconBriefcase,
  IconChevronRight,
  IconFileText,
  IconHistory,
  IconLayoutSidebar,
  IconSearch,
  IconSparkles,
  IconX,
} from "@tabler/icons-react";
import type { CvResponse, Job, JobMatchPreviewResponse } from "~/features/candidate/types";

interface ContextTopBarProps {
  cvs: CvResponse[];
  cvsLoading: boolean;
  cvsError: Error | null;
  selectedCvId: string;
  selectedCvTitleFallback?: string | null;
  onSelectCv: (cvId: string) => void;
  onRetryCvs: () => void;

  selectedJobId: string;
  selectedJob?: Job | null;
  selectedJobTitleFallback?: string | null;
  jobLoading: boolean;
  onOpenJobPicker: () => void;
  onClearJob: () => void;

  matchPreview?: JobMatchPreviewResponse | null;
  matchLoading: boolean;
  matchError: Error | null;
  canShowMatch: boolean;
  inspectorOpen: boolean;
  onToggleInspector: () => void;

  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  onOpenMobileHistory: () => void;
  conversationCount?: number;

  busy: boolean;
}

function getScorePillClass(score: number): string {
  if (score >= 80) return "bg-emerald-50 text-emerald-700 border-emerald-200";
  if (score >= 50) return "bg-gold/15 text-navy border-gold/40";
  return "bg-danger/10 text-danger border-danger/25";
}

export function ContextTopBar({
  cvs,
  cvsLoading,
  cvsError,
  selectedCvId,
  selectedCvTitleFallback,
  onSelectCv,
  onRetryCvs,
  selectedJobId,
  selectedJob,
  selectedJobTitleFallback,
  jobLoading,
  onOpenJobPicker,
  onClearJob,
  matchPreview,
  matchLoading,
  matchError,
  canShowMatch,
  inspectorOpen,
  onToggleInspector,
  sidebarOpen,
  onToggleSidebar,
  onOpenMobileHistory,
  conversationCount,
  busy,
}: ContextTopBarProps) {
  const parsedCvs = cvs.filter((cv) => cv.parseStatus === "Parsed");
  const hasAnyUnparsedOnly = cvs.length > 0 && parsedCvs.length === 0;
  const selectedCv = cvs.find((cv) => cv.id === selectedCvId);
  const isInsufficientJobData = matchPreview?.matchStatus === "insufficient_job_data";

  const jobDisplay =
    jobLoading && selectedJobId
      ? "Đang tải việc làm..."
      : selectedJob
        ? `${selectedJob.title}${selectedJob.company ? ` — ${selectedJob.company}` : ""}`
        : selectedJobId
          ? selectedJobTitleFallback || "Việc làm đã chọn"
          : "Chọn việc làm mục tiêu...";

  return (
    <header className="shrink-0 border-b border-border-subtle bg-surface px-3 py-2.5 sm:px-4 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {/* Left: Workspace toggle & compact title */}
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onToggleSidebar}
            title={sidebarOpen ? "Thu gọn lịch sử" : "Mở lịch sử hội thoại"}
            aria-label={sidebarOpen ? "Thu gọn lịch sử hội thoại" : "Mở lịch sử hội thoại"}
            className="hidden lg:inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border-subtle bg-surface-low text-navy hover:border-gold hover:bg-white transition-colors cursor-pointer"
          >
            <IconLayoutSidebar size={17} />
          </button>

          <button
            type="button"
            onClick={onOpenMobileHistory}
            aria-label="Mở lịch sử hội thoại"
            className="inline-flex lg:hidden h-8 items-center gap-1.5 rounded-lg border border-border-subtle bg-surface-low px-2.5 text-xs font-semibold text-navy hover:border-gold cursor-pointer"
          >
            <IconHistory size={15} />
            <span>Lịch sử{conversationCount ? ` (${conversationCount})` : ""}</span>
          </button>

          <div className="flex items-center gap-1.5 min-w-0">
            <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-navy text-gold">
              <IconSparkles size={15} />
            </span>
            <h1 id="career-title" className="truncate text-sm sm:text-base font-bold text-navy">
              Trợ lý nghề nghiệp AI
            </h1>
          </div>
        </div>

        {/* Right: Inline Context Controls */}
        <div className="flex flex-wrap items-center gap-2 flex-1 justify-end min-w-0">
          {/* Compact CV Selector Pill */}
          {cvsLoading ? (
            <div className="h-9 w-44 animate-pulse rounded-xl bg-surface-high" />
          ) : (
            <div className="flex h-9 items-center gap-1.5 rounded-xl border border-border-strong bg-surface-low/60 px-2.5 max-w-[250px] focus-within:border-gold focus-within:bg-white transition-colors">
              <IconFileText size={14} className="shrink-0 text-gold" aria-hidden="true" />
              <label htmlFor="career-cv-select" className="sr-only">
                Chọn CV đã phân tích
              </label>
              <select
                id="career-cv-select"
                value={selectedCvId}
                disabled={busy || !!cvsError}
                onChange={(event) => onSelectCv(event.target.value)}
                className="min-w-0 flex-1 truncate bg-transparent text-xs font-medium text-ink focus:outline-none disabled:opacity-50"
              >
                <option value="">Không dùng CV (tư vấn chung)</option>
                {selectedCvId && !selectedCv && (
                  <option value={selectedCvId}>
                    {selectedCvTitleFallback || "CV của cuộc trò chuyện đã lưu"}
                  </option>
                )}
                {cvs.map((cv) => {
                  const isParsed = cv.parseStatus === "Parsed";
                  const prefix = cv.isPrimary ? "★ " : "";
                  const suffix = isParsed
                    ? cv.isPrimary
                      ? " (CV chính)"
                      : ""
                    : ` (${cv.parseStatus === "Pending" ? "Đang phân tích" : "Chưa phân tích xong"})`;
                  return (
                    <option key={cv.id} value={cv.id} disabled={!isParsed}>
                      {`${prefix}${cv.title || "CV chưa đặt tên"}${suffix}`}
                    </option>
                  );
                })}
              </select>
              <Link
                to="/candidate/cvs"
                title="Quản lý Kho CV"
                className="shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-semibold text-navy/80 hover:bg-navy/8 hover:text-navy transition-colors"
              >
                Kho CV
              </Link>
            </div>
          )}

          {/* Compact Job Picker Pill */}
          <div className="flex h-9 items-center rounded-xl border border-border-strong bg-white px-2.5 max-w-[270px] hover:border-gold transition-colors">
            <button
              type="button"
              disabled={busy}
              onClick={onOpenJobPicker}
              className="flex min-w-0 flex-1 items-center gap-1.5 text-left text-xs disabled:opacity-50 cursor-pointer"
              title={jobDisplay}
            >
              <IconBriefcase size={14} className="shrink-0 text-gold" aria-hidden="true" />
              <span className={`truncate ${selectedJobId ? "font-semibold text-navy" : "text-ink-muted"}`}>
                {jobDisplay}
              </span>
              <span className="ml-1 inline-flex shrink-0 items-center gap-0.5 text-[11px] font-semibold text-navy/75">
                <IconSearch size={12} />
                <span className="hidden sm:inline">{selectedJobId ? "Đổi" : "Chọn"}</span>
              </span>
            </button>

            {selectedJobId && (
              <button
                type="button"
                disabled={busy}
                onClick={onClearJob}
                title="Bỏ chọn việc làm"
                aria-label="Bỏ chọn việc làm"
                className="ml-1.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-ink-muted hover:bg-danger/10 hover:text-danger disabled:opacity-50 cursor-pointer"
              >
                <IconX size={13} />
              </button>
            )}
          </div>

          {/* Match & Evidence Inspector Toggle Button */}
          {canShowMatch && (
            <button
              type="button"
              onClick={onToggleInspector}
              aria-expanded={inspectorOpen}
              className={`inline-flex h-9 items-center gap-2 rounded-xl border px-3 text-xs font-bold transition-all cursor-pointer ${
                inspectorOpen
                  ? "border-gold bg-gold/12 text-navy shadow-2xs"
                  : "border-border-strong bg-white text-navy hover:border-gold"
              }`}
            >
              {matchLoading ? (
                <>
                  <span
                    className="h-3.5 w-3.5 rounded-full border-2 border-navy/20 border-t-gold animate-spin"
                    aria-hidden="true"
                  />
                  <span>Đang đối chiếu</span>
                </>
              ) : matchError ? (
                <>
                  <IconAlertCircle size={14} className="text-warning" />
                  <span>Lỗi đối chiếu</span>
                </>
              ) : matchPreview && isInsufficientJobData ? (
                <>
                  <IconAlertCircle size={14} className="text-ink-muted" />
                  <span>Chưa đủ dữ liệu</span>
                </>
              ) : matchPreview ? (
                <>
                  <span
                    className={`rounded-full border px-1.5 py-0.5 text-[11px] leading-none font-bold ${getScorePillClass(matchPreview.matchScore)}`}
                  >
                    {matchPreview.matchScore}%
                  </span>
                  <span>Đối chiếu JD</span>
                </>
              ) : (
                <span>Đối chiếu JD</span>
              )}
              <IconChevronRight
                size={14}
                className={`transition-transform duration-200 ${inspectorOpen ? "rotate-90 xl:rotate-180" : ""}`}
              />
            </button>
          )}
        </div>
      </div>

      {/* Conditional micro-alerts (only when CV missing, unparsed, or error) */}
      {cvsError && (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-danger/20 bg-danger/5 px-3 py-1.5 text-xs text-danger">
          <span>Không tải được danh sách CV.</span>
          <button type="button" onClick={onRetryCvs} className="font-semibold underline cursor-pointer">
            Thử lại
          </button>
        </div>
      )}
      {!cvsLoading && !cvsError && hasAnyUnparsedOnly && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-warning/30 bg-warning/8 px-3 py-1.5 text-xs text-ink-variant">
          <span>CV của bạn chưa hoàn tất phân tích. Vào Kho CV để kích hoạt trước khi đối chiếu JD.</span>
          <Link to="/candidate/cvs" className="font-semibold text-navy underline">
            Mở Kho CV
          </Link>
        </div>
      )}
      {!cvsLoading && !cvsError && cvs.length === 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border-subtle bg-surface-low px-3 py-1.5 text-xs text-ink-muted">
          <span>Bạn chưa có CV nào trong hồ sơ để đối chiếu với việc làm.</span>
          <Link to="/candidate/cvs" className="font-semibold text-navy underline">
            Tải hoặc tạo CV ngay
          </Link>
        </div>
      )}
    </header>
  );
}
