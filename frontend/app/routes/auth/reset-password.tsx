import { ResetPasswordView } from "~/features/auth/components/ResetPasswordView";

export function meta() {
  return [{ title: "Đặt lại mật khẩu - FutureCV" }];
}

export default function ResetPasswordPage() {
  return <ResetPasswordView />;
}
