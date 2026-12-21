import { ForgotPasswordView } from "~/features/auth/components/ForgotPasswordView";

export default function ForgotPasswordPage() {
  return (
    <>
      <title>Quên mật khẩu - FutureCV</title>
      <meta
        name="description"
        content="Gửi yêu cầu đặt lại mật khẩu cho tài khoản FutureCV của bạn."
      />
      <ForgotPasswordView />
    </>
  );
}
