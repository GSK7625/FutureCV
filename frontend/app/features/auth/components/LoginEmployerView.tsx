import { LoginForm } from "./LoginForm";

export function LoginEmployerView() {
  return (
    <LoginForm
      title="Đăng nhập Nhà tuyển dụng"
      subtitle="Quản lý tuyển dụng chuyên nghiệp, hiệu quả."
      idPrefix="login-employer"
      registerPrompt="Bạn chưa có tài khoản nhà tuyển dụng?"
      switchPrompt="Bạn là ứng viên?"
      switchLinkText="Đăng nhập ứng viên"
      switchTo="/login"
    />
  );
}
