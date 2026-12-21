/**
 * @file PublicFooter.tsx
 * @description Chân trang (Footer) hiển thị thông tin giới thiệu, các nhóm liên kết ứng viên/nhà tuyển dụng và bản quyền.
 * @architecture Tuân thủ SRP (Chỉ quản lý UI chân trang) & OCP (Nạp dữ liệu từ FOOTER_SECTIONS trong navConfig).
 */

import { memo } from "react";
import { Link } from "react-router";

import { FOOTER_SECTIONS } from "./navConfig";
import { usePublicSettings } from "~/features/settings/hooks/usePublicSettings";

export const PublicFooter = memo(function PublicFooter() {
  const settings = usePublicSettings();
  return (
    <footer className="mt-auto border-t border-border-subtle bg-navy text-white">
      <div className="container-page mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-4">
          <div className="flex flex-col gap-4">
            <Link to="/" className="flex items-center">
              {settings.siteName === "FutureCV" ? <img
                src="/Logo.png"
                alt={settings.siteName}
                className="h-8 w-auto object-contain brightness-0 invert"
              /> : <span className="break-words text-xl font-bold">{settings.siteName}</span>}
            </Link>
            <p className="text-body-sm text-white/70">
              {settings.siteDescription}
            </p>
          </div>

          {FOOTER_SECTIONS.map((sec) => (
            <div key={sec.title}>
              <h4 className="mb-4 text-label font-bold uppercase tracking-wider text-gold">
                {sec.title}
              </h4>
              <ul className="flex flex-col gap-2.5 text-body-sm text-white/70">
                {sec.links?.map((link) => (
                  <li key={link.label}>
                    <Link to={link.href} className="hover:text-white">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <div>
            <h4 className="mb-4 text-label font-bold uppercase tracking-wider text-gold">Liên hệ hỗ trợ</h4>
            <ul className="flex flex-col gap-2.5 break-words text-body-sm text-white/70">
              {settings.supportPhone && <li>Hotline: <a href={`tel:${settings.supportPhone.replace(/[^+0-9]/g, "")}`} className="hover:text-white">{settings.supportPhone}</a></li>}
              {settings.supportEmail && <li>Email: <a href={`mailto:${settings.supportEmail}`} className="hover:text-white">{settings.supportEmail}</a></li>}
              {settings.contactAddress && <li>Địa chỉ: {settings.contactAddress}</li>}
            </ul>
          </div>
        </div>

        <div className="mt-12 border-t border-white/10 pt-6 text-center text-label-sm text-white/50">
          © {new Date().getFullYear()} {settings.siteName}. Tất cả các quyền được bảo lưu.
        </div>
      </div>
    </footer>
  );
});
