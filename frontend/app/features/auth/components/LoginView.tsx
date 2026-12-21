import { LoginForm } from "./LoginForm";

export function LoginView() {
  return (
    <LoginForm
      title="Đăng nhập"
      subtitle="Chào mừng bạn quay trở lại với tương lai sự nghiệp."
      idPrefix="login"
      registerPrompt="Bạn chưa có tài khoản?"
      switchPrompt="Bạn là nhà tuyển dụng?"
      switchLinkText="Đăng nhập nhà tuyển dụng"
      switchTo="/login-employer"
    />
  );
}
