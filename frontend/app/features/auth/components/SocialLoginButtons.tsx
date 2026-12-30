import { IconBrandFacebook, IconBrandGoogle } from "@tabler/icons-react";
import { useUIStore } from "~/stores/useUIStore";

interface SocialLoginButtonsProps {
  actionLabel?: "Đăng nhập" | "Đăng ký";
}

export function SocialLoginButtons({ actionLabel = "Đăng nhập" }: SocialLoginButtonsProps) {
  const showToast = useUIStore((s) => s.showToast);

  return (
    <>
      <div className="mb-4 grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => showToast(`${actionLabel} Google sẽ ra mắt sớm.`, "info")}
          className="flex h-10 items-center justify-center gap-2 rounded-default bg-navy px-3 text-label-sm font-semibold text-white shadow-sm transition-all hover:bg-navy-secondary active:scale-[0.98]"
        >
          <IconBrandGoogle size={18} />
          Google
        </button>
        <button
          type="button"
          onClick={() => showToast(`${actionLabel} Facebook sẽ ra mắt sớm.`, "info")}
          className="flex h-10 items-center justify-center gap-2 rounded-default bg-[#1877F2] px-3 text-label-sm font-semibold text-white shadow-sm transition-all hover:bg-[#166fe5] active:scale-[0.98]"
        >
          <IconBrandFacebook size={18} />
          Facebook
        </button>
      </div>

      <div className="mb-4 flex items-center gap-3" aria-hidden>
        <div className="h-px flex-1 bg-border-strong" />
        <span className="text-[11px] uppercase tracking-wider text-ink-muted">Hoặc</span>
        <div className="h-px flex-1 bg-border-strong" />
      </div>
    </>
  );
}
