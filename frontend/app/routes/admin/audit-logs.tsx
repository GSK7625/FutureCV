import { AuditLogsView } from "~/features/admin/components/AuditLogsView";

export default function AuditLogsPage() {
  return (
    <>
      <title>Nhật ký hoạt động - FutureCV</title>
      <meta
        name="description"
        content="Theo dõi nhật ký hoạt động và các thao tác quản trị trên hệ thống FutureCV."
      />
      <AuditLogsView />
    </>
  );
}
