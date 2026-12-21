import { UserManagementView } from "~/features/admin/components/UserManagementView";

export function meta() {
  return [{ title: "Quản lý người dùng - FutureCV" }];
}

export default function UserManagementPage() {
  return <UserManagementView />;
}
