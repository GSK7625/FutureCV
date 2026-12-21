import { LoginEmployerView } from "~/features/auth/components/LoginEmployerView";

export function meta() {
  return [{ title: "Đăng nhập Nhà tuyển dụng - FutureCV" }];
}

export default function LoginEmployerPage() {
  return <LoginEmployerView />;
}
