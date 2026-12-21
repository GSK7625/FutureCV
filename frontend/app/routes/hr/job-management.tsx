import { EmployerJobsPage } from "~/features/hr/components/EmployerJobsPage";

export default function Page() {
  return (
    <>
      <title>Quản lý tin tuyển dụng - FutureCV</title>
      <meta
        name="description"
        content="Đăng mới, chỉnh sửa và theo dõi trạng thái các tin tuyển dụng của doanh nghiệp trên FutureCV."
      />
      <EmployerJobsPage />
    </>
  );
}
