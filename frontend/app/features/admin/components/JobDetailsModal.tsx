import { useQuery } from "@tanstack/react-query";
import { Badge, Button, Modal, Skeleton } from "~/components/ui";
import { QueryBoundary } from "~/components/shared/QueryBoundary";
import { formatEducationRequirement } from "~/features/hr/contracts/hrContracts";
import { adminService } from "../services/adminService";
import type { AdminJobDetailResponse } from "../types";
import { DetailField, DetailSection } from "./DetailContent";
import { formatDetailDate, formatDetailRange } from "./detailFormatting";

interface JobDetailsModalProps {
  jobId: string | null;
  onClose: () => void;
  onModerate: (job: AdminJobDetailResponse, action: "approve" | "reject") => void;
}

export function JobDetailsModal({ jobId, onClose, onModerate }: JobDetailsModalProps) {
  const query = useQuery({
    queryKey: ["admin-job", jobId],
    queryFn: () => adminService().getJob(jobId!),
    enabled: Boolean(jobId),
    retry: false,
  });
  const job = query.data;
  const status = job?.approvalStatus;
  return (
    <Modal open={Boolean(jobId)} onClose={onClose} title="Chi tiết tin tuyển dụng" className="max-w-4xl" footer={<div className="flex w-full flex-wrap justify-end gap-3">
      <Button variant="secondary" onClick={onClose}>Đóng</Button>
      {job && !query.error && status === "Pending" && <>
        <Button variant="danger" onClick={() => onModerate(job, "reject")}>Từ chối tin</Button>
        <Button onClick={() => onModerate(job, "approve")}>Duyệt tin</Button>
      </>}
    </div>}>
      <QueryBoundary isLoading={query.isLoading} error={query.error} onRetry={() => query.refetch()} skeleton={<div role="status" aria-label="Đang tải chi tiết tin tuyển dụng" className="space-y-4"><Skeleton className="h-10 w-2/3" /><Skeleton className="h-28 w-full" /><Skeleton className="h-40 w-full" /></div>}>
        {job && <article className="space-y-6">
          <div><div className="mb-3 flex flex-wrap gap-2">
            <Badge variant={status === "Approved" ? "success" : status === "Rejected" ? "danger" : "gold"}>{status === "Approved" ? "Đã duyệt" : status === "Rejected" ? "Từ chối" : status === "Pending" ? "Chờ duyệt" : status === "Draft" ? "Nháp" : status}</Badge>
            <Badge variant="neutral">{job.isExpired ? "Hết hạn" : job.isActive ? "Đang mở" : "Đã đóng"}</Badge>
          </div><h3 className="break-words text-headline-md text-navy">{job.title}</h3><p className="mt-1 text-ink-muted">{job.company.name}</p></div>
          <dl className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <DetailField label="Ngành nghề">{job.categoryName}</DetailField>
            <DetailField label="Cấp bậc">{job.levelName}</DetailField>
            <DetailField label="Loại hình làm việc">{job.employmentTypeName}</DetailField>
            <DetailField label="Địa điểm">{job.locationName}</DetailField>
            <DetailField label="Mức lương">{formatDetailRange(job.salaryMin, job.salaryMax, job.salaryCurrency || "VND", "Thỏa thuận")}</DetailField>
            <DetailField label="Kinh nghiệm">{formatDetailRange(job.experienceYearsMin, job.experienceYearsMax, "năm", "Không yêu cầu")}</DetailField>
            <DetailField label="Học vấn">{formatEducationRequirement(job.educationRequirementState, job.educationRequirement)}</DetailField>
            <DetailField label="Số lượng tuyển">{job.positionsCount}</DetailField>
            <DetailField label="Hạn ứng tuyển">{job.deadline ? formatDetailDate(job.deadline) : "Không giới hạn"}</DetailField>
            <DetailField label="Ngày đăng">{formatDetailDate(job.createdAt)}</DetailField>
            <DetailField label="Cập nhật lần cuối">{formatDetailDate(job.updatedAt)}</DetailField>
            <DetailField label="Lượt xem">{job.viewCount}</DetailField>
          </dl>
          <DetailSection title="Mô tả công việc" content={job.description} />
          <DetailSection title="Yêu cầu ứng viên" content={job.requirements} />
          <DetailSection title="Quyền lợi" content={job.benefits} />
          <section className="border-t border-border-subtle pt-5"><h4 className="font-semibold text-navy">Kỹ năng</h4><div className="mt-3 flex flex-wrap gap-2">{job.skills.length ? job.skills.map(skill => <Badge key={skill.skillId} variant={skill.isRequired ? "navy" : "neutral"}>{skill.skillName} ({skill.isRequired ? "Bắt buộc" : "Ưu tiên"})</Badge>) : <p className="text-ink-muted">Chưa cập nhật</p>}</div></section>
          <section className="border-t border-border-subtle pt-5"><h4 className="font-semibold text-navy">Thông tin công ty</h4><dl className="mt-3 grid gap-4 sm:grid-cols-2"><DetailField label="Tên công ty">{job.company.name}</DetailField><DetailField label="Ngành nghề công ty">{job.company.industry}</DetailField><DetailField label="Quy mô">{job.company.scale}</DetailField><DetailField label="Địa chỉ công ty">{job.company.address}</DetailField></dl></section>
        </article>}
      </QueryBoundary>
    </Modal>
  );
}
