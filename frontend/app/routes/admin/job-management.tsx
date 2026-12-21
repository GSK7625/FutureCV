import { JobManagementView } from "~/features/admin/components/JobManagementView";

export function meta() {
  return [{ title: "Quản lý tin tuyển dụng - FutureCV" }];
}

export default function JobManagementPage() {
  return <JobManagementView />;
}
