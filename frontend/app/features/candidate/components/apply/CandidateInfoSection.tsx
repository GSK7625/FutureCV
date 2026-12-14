/**
 * @file CandidateInfoSection.tsx
 * @description Phần hiển thị thông tin ứng viên đã xác thực từ tài khoản (FC-81a).
 */

import { IconCheck } from "@tabler/icons-react";
import { Skeleton } from "~/components/ui";

interface CandidateInfoSectionProps {
  fullName?: string;
  email?: string;
  phone?: string;
  isLoading?: boolean;
}

export function CandidateInfoSection({
  fullName,
  email,
  phone,
  isLoading,
}: CandidateInfoSectionProps) {
  return (
    <section className="rounded-2xl border border-border-subtle bg-white p-5 sm:p-6 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-navy/8 pb-4 mb-4">
        <div className="flex items-center gap-3">
          <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-navy text-xs font-bold text-white">
            1
          </span>
          <div>
            <h2 className="text-base font-bold text-navy">Thông tin ứng viên</h2>
            <p className="text-xs text-ink-variant mt-0.5">
              Hồ sơ được liên kết trực tiếp với tài khoản của bạn
            </p>
          </div>
        </div>
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200/70 text-emerald-700 text-xs font-semibold">
          <IconCheck size={14} />
          <span>Đã xác thực</span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5 text-sm">
        <div className="p-3.5 rounded-xl bg-surface-low/70 border border-border-subtle">
          <span className="text-[11px] font-medium text-ink-muted block">Họ và tên</span>
          <span className="font-semibold text-navy mt-0.5 block">
            {isLoading ? (
              <Skeleton className="h-5 w-28 mt-0.5 rounded-md" />
            ) : (
              fullName || "—"
            )}
          </span>
        </div>

        <div className="p-3.5 rounded-xl bg-surface-low/70 border border-border-subtle">
          <span className="text-[11px] font-medium text-ink-muted block">Email liên hệ</span>
          <span className="font-semibold text-navy mt-0.5 block truncate">
            {isLoading ? (
              <Skeleton className="h-5 w-36 mt-0.5 rounded-md" />
            ) : (
              email || "—"
            )}
          </span>
        </div>

        {phone && (
          <div className="p-3.5 rounded-xl bg-surface-low/70 border border-border-subtle">
            <span className="text-[11px] font-medium text-ink-muted block">Số điện thoại</span>
            <span className="font-semibold text-navy mt-0.5 block">{phone}</span>
          </div>
        )}
      </div>
    </section>
  );
}
