import { JobManagementView } from "~/features/admin/components/JobManagementView";

export default function JobManagementPage() {
  return (
    <>
      <title>Quản lý tin tuyển dụng - FutureCV</title>
      <meta
        name="description"
        content="Kiểm duyệt và quản lý các tin tuyển dụng trên hệ thống FutureCV."
      />
      <JobManagementView />
    </>
  );
}
