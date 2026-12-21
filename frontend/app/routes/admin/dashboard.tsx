import { AdminDashboardView } from "~/features/admin/components/AdminDashboardView";

export default function AdminDashboardPage() {
  return (
    <>
      <title>Tổng quan hệ thống - FutureCV</title>
      <meta
        name="description"
        content="Theo dõi hoạt động và thống kê tổng quan của nền tảng FutureCV."
      />
      <AdminDashboardView />
    </>
  );
}
