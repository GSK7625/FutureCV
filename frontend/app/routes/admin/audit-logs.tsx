import { AuditLogsView } from "~/features/admin/components/AuditLogsView";

export function meta() {
  return [{ title: "Nhật ký hoạt động - FutureCV" }];
}

export default function AuditLogsPage() {
  return <AuditLogsView />;
}
