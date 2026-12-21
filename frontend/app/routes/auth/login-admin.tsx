import { LoginAdminView } from "~/features/auth/components/LoginAdminView";

export default function LoginAdminPage() {
  return (
    <>
      <title>Đăng nhập Quản trị viên - FutureCV</title>
      <meta
        name="description"
        content="Đăng nhập vào khu vực quản trị hệ thống FutureCV."
      />
      <LoginAdminView />
    </>
  );
}
