import { useQuery } from "@tanstack/react-query";
import { Badge, Button, Modal, Skeleton } from "~/components/ui";
import { CompanyLogo } from "~/components/shared/CompanyLogo";
import { QueryBoundary } from "~/components/shared/QueryBoundary";
import { adminService } from "../services/adminService";
import type { CompanyProfileResponse } from "../types";
import { DetailField, DetailSection } from "./DetailContent";
import { formatDetailDate, safeWebsiteUrl } from "./detailFormatting";

interface CompanyDetailsModalProps {
  companyId: string | null;
  onClose: () => void;
  onApprove: (company: CompanyProfileResponse) => void;
  onReject: (company: CompanyProfileResponse) => void;
}

export function CompanyDetailsModal({ companyId, onClose, onApprove, onReject }: CompanyDetailsModalProps) {
  const query = useQuery({
    queryKey: ["admin-company", companyId],
    queryFn: () => adminService().getCompany(companyId!),
    enabled: Boolean(companyId),
    retry: false,
  });
  const company = query.data;
  const website = safeWebsiteUrl(company?.website);
  const status = company?.status;

  return (
    <Modal open={Boolean(companyId)} onClose={onClose} title="Chi tiết công ty" className="max-w-3xl" footer={<div className="flex w-full flex-wrap justify-end gap-3">
      <Button variant="secondary" onClick={onClose}>Đóng</Button>
      {company && !query.error && status === "Pending" && <>
        <Button variant="danger" onClick={() => onReject(company)}>Từ chối công ty</Button>
        <Button onClick={() => onApprove(company)}>Duyệt công ty</Button>
      </>}
    </div>}>
      <QueryBoundary isLoading={query.isLoading} error={query.error} onRetry={() => query.refetch()} skeleton={<div role="status" aria-label="Đang tải chi tiết công ty" className="space-y-4"><Skeleton className="h-16 w-2/3" /><Skeleton className="h-28 w-full" /><Skeleton className="h-32 w-full" /></div>}>
        {company && <article className="space-y-6">
          <div className="flex items-center gap-4">
            <CompanyLogo src={company.logoUrl} name={company.companyName} alt={company.companyName} className="h-16 w-16 shrink-0 rounded-xl object-contain" fallbackType="initial" fallbackClassName="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-surface-high text-2xl" />
            <div className="min-w-0"><h3 className="break-words text-headline-md text-navy">{company.companyName || "Chưa đặt tên"}</h3><div className="mt-2"><Badge variant={status === "Verified" ? "success" : status === "Rejected" ? "danger" : "gold"}>{status === "Verified" ? "Đã xác thực" : status === "Rejected" ? "Từ chối" : status === "Pending" ? "Chờ duyệt" : status}</Badge></div></div>
          </div>
          <dl className="grid gap-5 sm:grid-cols-2">
            <DetailField label="Mã số thuế">{company.taxCode}</DetailField>
            <DetailField label="Ngành nghề">{company.industry}</DetailField>
            <DetailField label="Quy mô">{company.companySize}</DetailField>
            <DetailField label="Email nhà tuyển dụng">{company.email}</DetailField>
            <DetailField label="Số điện thoại">{company.phoneNumber}</DetailField>
            <DetailField label="Website">{website ? <a className="text-navy underline underline-offset-2" href={website} target="_blank" rel="noopener noreferrer">{company.website}</a> : company.website}</DetailField>
            <DetailField label="Địa chỉ">{company.address}</DetailField>
            <DetailField label="Ngày tạo">{formatDetailDate(company.createdAt)}</DetailField>
            <DetailField label="Cập nhật lần cuối">{formatDetailDate(company.updatedAt)}</DetailField>
            <DetailField label="Ngày xác thực">{formatDetailDate(company.verifiedAt)}</DetailField>
          </dl>
          <DetailSection title="Giới thiệu công ty" content={company.description} />
        </article>}
      </QueryBoundary>
    </Modal>
  );
}
