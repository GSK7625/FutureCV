/**
 * @file CvPickerSection.tsx
 * @description Phần chọn, tải lên và xem trước PDF trực tiếp trong trang ứng tuyển (FC-81a, P3-UC01).
 */

import { useEffect, useState, type ChangeEvent, type RefObject } from "react";
import {
  IconCheck,
  IconCloudUpload,
  IconExternalLink,
  IconEye,
  IconEyeOff,
  IconFileText,
  IconFileTypePdf,
  IconMaximize,
  IconX,
} from "@tabler/icons-react";
import type { CvResponse } from "../../types";
import { Skeleton } from "~/components/ui";

interface CvPickerSectionProps {
  cvs: CvResponse[];
  selectedCvId: string;
  onSelectCv: (id: string) => void;
  isLoading: boolean;
  isUploadingInline: boolean;
  onUploadFile: (e: ChangeEvent<HTMLInputElement>) => void;
  fileInputRef: RefObject<HTMLInputElement | null>;
}

function isSafePdfUrl(url?: string | null): url is string {
  if (!url) return false;
  const trimmed = url.trim();
  return (
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("/")
  );
}

export function CvPickerSection({
  cvs,
  selectedCvId,
  onSelectCv,
  isLoading,
  isUploadingInline,
  onUploadFile,
  fileInputRef,
}: CvPickerSectionProps) {
  const [previewCvId, setPreviewCvId] = useState<string | null>(null);
  const [fullscreenPreview, setFullscreenPreview] = useState(false);

  const previewCv = previewCvId
    ? cvs.find((cv) => cv.id === previewCvId && isSafePdfUrl(cv.fileUrl)) ?? null
    : null;

  useEffect(() => {
    if (!fullscreenPreview) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setFullscreenPreview(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [fullscreenPreview]);

  useEffect(() => {
    if (!previewCv && fullscreenPreview) {
      setFullscreenPreview(false);
    }
  }, [previewCv, fullscreenPreview]);

  const togglePreview = (cvId: string) => {
    setPreviewCvId((prev) => (prev === cvId ? null : cvId));
    setFullscreenPreview(false);
  };

  return (
    <section className="rounded-2xl border border-border-subtle bg-white p-5 sm:p-6 shadow-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-navy/8 pb-4 mb-5">
        <div className="flex items-center gap-3">
          <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-navy text-xs font-bold text-white">
            2
          </span>
          <div>
            <h2 className="text-base font-bold text-navy">Chọn CV ứng tuyển</h2>
            <p className="text-xs text-ink-variant mt-0.5">
              Chọn bản CV lưu trên hệ thống, xem trước PDF ngay tại đây hoặc tải lên file mới
            </p>
          </div>
        </div>

        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,application/pdf"
            className="hidden"
            onChange={onUploadFile}
          />
          <button
            type="button"
            disabled={isUploadingInline}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-navy/20 bg-surface-low text-xs font-semibold text-navy hover:bg-navy/5 hover:border-navy transition-all active:scale-[0.98] disabled:opacity-60 cursor-pointer"
          >
            {isUploadingInline ? (
              <>
                <span className="w-3.5 h-3.5 rounded-full border-2 border-navy/25 border-t-gold animate-spin" />
                <span>Đang phân tích...</span>
              </>
            ) : (
              <>
                <IconCloudUpload size={15} />
                <span>Tải lên CV khác (.pdf)</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Inline Upload Progress Notice */}
      {isUploadingInline && (
        <div className="mb-4 flex items-center gap-3 rounded-xl border border-gold/35 bg-gold/8 px-4 py-3 text-xs">
          <span
            className="h-5 w-5 shrink-0 rounded-full border-2 border-navy/15 border-t-gold animate-spin"
            aria-hidden="true"
          />
          <div>
            <p className="font-bold text-navy">Đang tải lên và phân tích CV bằng AI...</p>
            <p className="text-[11px] text-ink-muted">
              Hệ thống đang lưu trữ PDF và trích xuất nội dung cho bước đối chiếu (thường mất vài giây).
            </p>
          </div>
        </div>
      )}

      {/* Danh sách CV */}
      {isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-16 w-full rounded-xl" />
        </div>
      ) : cvs.length === 0 ? (
        /* Chưa có CV nào: Dropzone lớn */
        <div
          role="button"
          tabIndex={isUploadingInline ? -1 : 0}
          onClick={() => !isUploadingInline && fileInputRef.current?.click()}
          onKeyDown={(e) => !isUploadingInline && e.key === "Enter" && fileInputRef.current?.click()}
          className="flex flex-col items-center justify-center p-8 rounded-xl border-2 border-dashed border-navy/20 bg-surface-low/50 hover:bg-navy/[0.02] hover:border-gold cursor-pointer transition-all text-center"
        >
          <div className="w-12 h-12 rounded-full bg-navy/5 text-navy flex items-center justify-center mb-3">
            <IconCloudUpload size={24} stroke={1.5} />
          </div>
          <h3 className="font-semibold text-sm text-navy">Bạn chưa có CV nào trong hồ sơ</h3>
          <p className="text-xs text-ink-variant mt-1 max-w-sm">
            Bấm để tải lên CV định dạng PDF (tối đa 5MB) để tiến hành ứng tuyển vị trí này.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {cvs.map((cv) => {
            const isSelected = selectedCvId === cv.id;
            const isPreviewing = previewCv?.id === cv.id;
            const hasSafePdf = isSafePdfUrl(cv.fileUrl);

            return (
              <div
                key={cv.id}
                role="button"
                tabIndex={0}
                onClick={() => onSelectCv(cv.id)}
                onKeyDown={(e) => e.key === "Enter" && onSelectCv(cv.id)}
                className={`group rounded-xl border p-3.5 sm:p-4 flex items-center justify-between gap-3 transition-all cursor-pointer ${
                  isSelected
                    ? "border-navy bg-navy/[0.025] ring-1 ring-navy/30 shadow-2xs"
                    : "border-border-subtle bg-surface-low/40 hover:border-navy/30 hover:bg-white"
                }`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div
                    className={`w-10 h-10 shrink-0 rounded-xl flex items-center justify-center transition-colors ${
                      isSelected ? "bg-navy text-white shadow-xs" : "bg-navy/6 text-navy"
                    }`}
                  >
                    <IconFileText size={20} stroke={1.6} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-sm font-bold text-navy truncate">
                        {cv.title || "Bản CV ứng tuyển"}
                      </h4>
                      {cv.isPrimary && (
                        <span className="shrink-0 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-semibold">
                          CV Chính
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-ink-muted mt-0.5 truncate">
                      {cv.fileType ? cv.fileType.toUpperCase() : "PDF"}
                      {cv.fileSizeBytes ? ` · ${Math.round(cv.fileSizeBytes / 1024)} KB` : ""}
                      {" · "}
                      Tải lên: {new Date(cv.uploadedAt).toLocaleDateString("vi-VN")}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  {hasSafePdf && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        togglePreview(cv.id);
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                        isPreviewing
                          ? "border-gold bg-gold/15 text-navy"
                          : "border-border-strong bg-white text-navy hover:border-gold hover:bg-gold/5"
                      }`}
                    >
                      {isPreviewing ? <IconEyeOff size={14} /> : <IconEye size={14} />}
                      <span>{isPreviewing ? "Ẩn xem trước" : "Xem trước"}</span>
                    </button>
                  )}

                  <div
                    className={`w-6 h-6 rounded-full border flex items-center justify-center transition-all ${
                      isSelected
                        ? "border-navy bg-navy text-white"
                        : "border-navy/25 bg-white"
                    }`}
                  >
                    {isSelected && <IconCheck size={14} stroke={2.5} />}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* In-Page PDF Previewer */}
      {previewCv && isSafePdfUrl(previewCv.fileUrl) && (
        <div className="mt-4 overflow-hidden rounded-xl border border-navy/15 bg-surface-low shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle bg-white px-3.5 py-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <IconFileTypePdf size={17} className="shrink-0 text-danger" />
              <span className="truncate text-xs font-bold text-navy">
                Xem trước: {previewCv.title || "Bản CV PDF"}
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setFullscreenPreview(true)}
                className="inline-flex items-center gap-1 rounded-lg border border-border-subtle bg-surface-low px-2.5 py-1 text-[11px] font-semibold text-navy hover:border-gold hover:bg-white transition-colors cursor-pointer"
              >
                <IconMaximize size={13} />
                <span>Mở rộng</span>
              </button>

              <a
                href={previewCv.fileUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-border-subtle bg-surface-low px-2.5 py-1 text-[11px] font-semibold text-navy hover:border-gold hover:bg-white transition-colors"
              >
                <IconExternalLink size={13} />
                <span className="hidden sm:inline">Tab mới</span>
              </a>

              <button
                type="button"
                onClick={() => setPreviewCvId(null)}
                aria-label="Đóng xem trước PDF"
                title="Đóng xem trước"
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-ink-muted hover:bg-danger/10 hover:text-danger transition-colors cursor-pointer"
              >
                <IconX size={15} />
              </button>
            </div>
          </div>

          <iframe
            src={`${previewCv.fileUrl}#toolbar=1&navpanes=0&view=FitH`}
            title={`Xem trước CV ${previewCv.title || ""}`}
            className="h-[520px] w-full border-0 bg-slate-100"
          />
        </div>
      )}

      {/* Fullscreen PDF Modal */}
      {fullscreenPreview && previewCv && isSafePdfUrl(previewCv.fileUrl) && (
        <div
          className="fixed inset-0 z-overlay flex items-center justify-center bg-navy/60 p-3 sm:p-6 backdrop-blur-[4px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setFullscreenPreview(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Xem toàn màn hình ${previewCv.title || "CV"}`}
            className="flex h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-border-subtle bg-white shadow-overlay"
          >
            <div className="flex items-center justify-between gap-3 border-b border-border-subtle px-4 py-3">
              <div className="flex items-center gap-2 min-w-0">
                <IconFileTypePdf size={18} className="shrink-0 text-danger" />
                <h3 className="truncate text-sm font-bold text-navy">
                  {previewCv.title || "Xem trước CV PDF"}
                </h3>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={previewCv.fileUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-border-subtle bg-surface-low px-3 py-1.5 text-xs font-semibold text-navy hover:border-gold hover:bg-white transition-colors"
                >
                  <IconExternalLink size={14} />
                  <span>Mở tab mới</span>
                </a>
                <button
                  type="button"
                  onClick={() => setFullscreenPreview(false)}
                  aria-label="Đóng cửa sổ xem trước PDF"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-danger/10 hover:text-danger transition-colors cursor-pointer"
                >
                  <IconX size={17} />
                </button>
              </div>
            </div>

            <iframe
              src={`${previewCv.fileUrl}#toolbar=1&navpanes=0&view=FitH`}
              title={`Xem toàn màn hình ${previewCv.title || ""}`}
              className="w-full flex-1 border-0 bg-slate-100"
            />
          </div>
        </div>
      )}
    </section>
  );
}
