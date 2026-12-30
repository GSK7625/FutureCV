import { CompanyManagementView } from "~/features/admin/components/CompanyManagementView";

export default function CompanyManagementPage() {
  return (
    <>
      <title>Quản lý công ty - FutureCV</title>
      <meta
        name="description"
        content="Xác thực và quản lý hồ sơ các doanh nghiệp trên hệ thống FutureCV."
      />
      <CompanyManagementView />
    </>
  );
}
