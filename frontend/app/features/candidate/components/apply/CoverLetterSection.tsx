/**
 * @file CoverLetterSection.tsx
 * @description Phần nhập thư giới thiệu ứng tuyển (FC-81a).
 */

interface CoverLetterSectionProps {
  value: string;
  onChange: (value: string) => void;
}

export function CoverLetterSection({ value, onChange }: CoverLetterSectionProps) {
  return (
    <section className="rounded-2xl border border-border-subtle bg-white p-5 sm:p-6 shadow-xs">
      <div className="flex items-center gap-3 border-b border-navy/8 pb-4 mb-4">
        <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-navy text-xs font-bold text-white">
          3
        </span>
        <div>
          <h2 className="text-base font-bold text-navy">
            Thư giới thiệu <span className="text-xs font-normal text-ink-muted">(Không bắt buộc)</span>
          </h2>
          <p className="text-xs text-ink-variant mt-0.5">
            Chia sẻ ngắn gọn lý do bạn phù hợp và hào hứng với vị trí này
          </p>
        </div>
      </div>

      <div className="relative">
        <textarea
          rows={4}
          value={value}
          maxLength={1500}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Kính gửi Nhà tuyển dụng, tôi quan tâm đến vị trí này bởi vì..."
          className="w-full rounded-xl border border-border-strong bg-surface-low/40 p-3.5 text-sm text-navy outline-none transition-all placeholder:text-ink-muted focus:border-gold focus:bg-white focus:ring-2 focus:ring-gold/15"
        />
        <div className="mt-1 text-right text-[11px] text-ink-muted tabular-nums">
          {value.length} / 1500 ký tự
        </div>
      </div>
    </section>
  );
}
