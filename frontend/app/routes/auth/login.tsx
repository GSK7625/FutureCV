import { LoginView } from "~/features/auth/components/LoginView";

export function meta() {
  return [{ title: "Đăng nhập - FutureCV" }];
}

export default function LoginPage() {
  return <LoginView />;
}
