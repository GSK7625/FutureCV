import { ChangePasswordSettings } from "~/features/candidate/components/settings/ChangePasswordSettings";

export default function CandidateChangePasswordPage() {
  return (
    <>
      <title>Đổi mật khẩu - FutureCV</title>
      <meta
        name="description"
        content="Cập nhật mật khẩu để bảo vệ tài khoản ứng viên trên FutureCV."
      />
      <div className="mx-auto max-w-4xl py-2">
        <ChangePasswordSettings />
      </div>
    </>
  );
}
