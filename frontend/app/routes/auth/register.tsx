import { RegisterView } from "~/features/auth/components/RegisterView";

export function meta() {
  return [{ title: "Đăng ký - FutureCV" }];
}

export default function RegisterPage() {
  return <RegisterView />;
}
