import { UserManagementView } from "~/features/admin/components/UserManagementView";

export default function UserManagementPage() {
  return (
    <>
      <title>Quản lý người dùng - FutureCV</title>
      <meta
        name="description"
        content="Quản lý tài khoản và phân quyền người dùng trên hệ thống FutureCV."
      />
      <UserManagementView />
    </>
  );
}
