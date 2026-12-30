/**
 * @file my-cvs.tsx
 * @description Route thin wrapper cho trang Quản lý CV (/candidate/cvs — FC-82).
 * Sửa triệt để lỗi 404 từ dropdown điều hướng ứng viên.
 */
import { CvManagementView } from "~/features/candidate/components/cv-management/CvManagementView";

export default function MyCvsPage() {
  return (
    <>
      <title>Quản lý CV - FutureCV</title>
      <meta
        name="description"
        content="Quản lý kho hồ sơ CV cá nhân và chọn CV mặc định để ứng tuyển trên FutureCV."
      />
      <CvManagementView />
    </>
  );
}
