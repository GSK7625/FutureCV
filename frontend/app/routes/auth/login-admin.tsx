import { LoginAdminView } from "~/features/auth/components/LoginAdminView";

export function meta() {
  return [{ title: "Đăng nhập Quản trị viên - FutureCV" }];
}

export default function LoginAdminPage() {
  return <LoginAdminView />;
}
