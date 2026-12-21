import type { ReactNode } from "react";

export function DetailField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-label-sm text-ink-muted">{label}</dt>
      <dd className="mt-1 break-words text-body-md text-ink">
        {children == null || children === "" ? "Chưa cập nhật" : children}
      </dd>
    </div>
  );
}

export function DetailSection({ title, content }: { title: string; content: string | null | undefined }) {
  return (
    <section className="border-t border-border-subtle pt-5">
      <h4 className="font-semibold text-navy">{title}</h4>
      <p className="mt-2 whitespace-pre-wrap break-words text-body-md text-ink-variant">
        {content?.trim() || "Chưa cập nhật"}
      </p>
    </section>
  );
}
