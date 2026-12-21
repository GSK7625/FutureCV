import { ForgotPasswordView } from "~/features/auth/components/ForgotPasswordView";

export function meta() {
  return [{ title: "Quên mật khẩu - FutureCV" }];
}

export default function ForgotPasswordPage() {
  return <ForgotPasswordView />;
}
