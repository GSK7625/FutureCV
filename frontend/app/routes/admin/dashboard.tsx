import { AdminDashboardView } from "~/features/admin/components/AdminDashboardView";

export function meta() {
  return [{ title: "Tổng quan hệ thống - FutureCV" }];
}

export default function AdminDashboardPage() {
  return <AdminDashboardView />;
}
