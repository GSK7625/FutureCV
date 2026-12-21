import { ResetPasswordView } from "~/features/auth/components/ResetPasswordView";

export default function ResetPasswordPage() {
  return (
    <>
      <title>Đặt lại mật khẩu - FutureCV</title>
      <meta
        name="description"
        content="Thiết lập mật khẩu mới cho tài khoản FutureCV của bạn."
      />
      <ResetPasswordView />
    </>
  );
}
