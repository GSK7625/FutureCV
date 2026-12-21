import { RegisterView } from "~/features/auth/components/RegisterView";

export default function RegisterPage() {
  return (
    <>
      <title>Đăng ký - FutureCV</title>
      <meta
        name="description"
        content="Tạo tài khoản ứng viên hoặc nhà tuyển dụng miễn phí trên FutureCV."
      />
      <RegisterView />
    </>
  );
}
