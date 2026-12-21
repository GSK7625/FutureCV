/**
 * @file job-detail.tsx
 * @description Route xem chi tiết việc làm ứng viên.
 * @architecture Thin Route Pattern (≤ 20 dòng): Ủy quyền toàn bộ UI cho JobDetailView.
 */

import { useParams } from "react-router";
import { JobDetailView } from "~/features/candidate/components/job-detail/JobDetailView";

export default function JobDetailPage() {
  const { jobId = "" } = useParams();
  return (
    <>
      <title>Chi tiết việc làm - FutureCV</title>
      <meta
        name="description"
        content="Xem mô tả công việc, yêu cầu ứng tuyển, phúc lợi và thông tin doanh nghiệp trên FutureCV."
      />
      <JobDetailView jobId={jobId} />
    </>
  );
}
