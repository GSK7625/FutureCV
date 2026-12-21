import { CompanyManagementView } from "~/features/admin/components/CompanyManagementView";

export function meta() {
  return [{ title: "Quản lý công ty - FutureCV" }];
}

export default function CompanyManagementPage() {
  return <CompanyManagementView />;
}
