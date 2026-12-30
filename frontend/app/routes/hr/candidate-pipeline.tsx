import { RecruitmentPipelinePage } from "~/features/hr/components/RecruitmentPipelinePage";

export default function Page() {
  return (
    <>
      <title>Quy trình tuyển dụng - FutureCV</title>
      <meta
        name="description"
        content="Quản lý hồ sơ ứng viên và theo dõi tiến độ tuyển dụng theo từng giai đoạn trên FutureCV."
      />
      <RecruitmentPipelinePage />
    </>
  );
}
