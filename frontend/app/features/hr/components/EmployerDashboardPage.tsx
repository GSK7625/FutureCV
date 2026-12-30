import type { ReactNode } from "react";
import { Link } from "react-router";
import {
  IconArrowRight,
  IconBriefcase,
  IconCircleCheck,
  IconClock,
  IconInbox,
  IconPower,
  IconUserPlus,
  IconUsers,
} from "@tabler/icons-react";
import { buttonVariants, Card, CardContent, Skeleton } from "~/components/ui";
import { QueryBoundary } from "~/components/shared/QueryBoundary";
import { CompanyLogo } from "~/components/shared/CompanyLogo";
import { cn } from "~/lib/cn";
import { useAuthStore } from "~/stores/useAuthStore";
import { useCompanyProfile } from "~/features/hr/hooks/useCompanyProfile";
import { useEmployerDashboardStats } from "~/features/hr/hooks/useRecruiterApplications";
import {
  applicationStatusLabels,
  statusThemeConfig,
} from "~/features/hr/components/ApplicationStatusBadge";

const numberFormatter = new Intl.NumberFormat("vi-VN");

export function EmployerDashboardPage() {
  const user = useAuthStore((state) => state.user);
  const companyQuery = useCompanyProfile();
  const statsQuery = useEmployerDashboardStats();
  const stats = statsQuery.data;

  return (
    <section aria-labelledby="dashboard-title">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-label font-semibold text-gold">TỔNG QUAN</p>
          <h1 id="dashboard-title" className="mt-1 text-headline text-navy">
            Xin chào, {user?.fullName || "Nhà tuyển dụng"}
          </h1>
          <p className="mt-2 text-ink-variant">
            Theo dõi tin tuyển dụng, hồ sơ ứng viên và hoàn thiện thông tin doanh nghiệp.
          </p>
        </div>
        <Link
          to="/hr/jobs"
          className={cn(buttonVariants({ variant: "primary", size: "md" }), "w-full sm:w-auto")}
        >
          Quản lý tin tuyển dụng
          <IconArrowRight size={18} aria-hidden="true" />
        </Link>
      </div>

      <QueryBoundary
        isLoading={statsQuery.isLoading}
        error={statsQuery.error}
        onRetry={() => void statsQuery.refetch()}
        skeleton={
          <div className="mt-7 space-y-5">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {Array.from({ length: 4 }).map((_, index) => (
                <Skeleton key={index} className="h-32" />
              ))}
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              {Array.from({ length: 3 }).map((_, index) => (
                <Skeleton key={index} className="h-32" />
              ))}
            </div>
            <Skeleton className="h-36" />
          </div>
        }
      >
        <div className="mt-7 space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Tổng tin tuyển dụng"
              value={stats?.totalJobs ?? 0}
              icon={<IconBriefcase size={22} aria-hidden="true" />}
            />
            <StatCard
              label="Tin đang mở"
              value={stats?.activeJobs ?? 0}
              icon={<IconPower size={22} aria-hidden="true" />}
            />
            <StatCard
              label="Tin chờ duyệt"
              value={stats?.pendingJobs ?? 0}
              icon={<IconClock size={22} aria-hidden="true" />}
            />
            <StatCard
              label="Tin đã duyệt"
              value={stats?.approvedJobs ?? 0}
              icon={<IconCircleCheck size={22} aria-hidden="true" />}
            />
          </div>

          <div className="space-y-4">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-body-lg font-semibold text-navy">Tổng quan ứng viên toàn công ty</h2>
              <Link
                to="/hr/pipeline"
                className="inline-flex items-center gap-1.5 text-label font-semibold text-navy hover:text-gold"
              >
                Xem quy trình tuyển dụng
                <IconArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <StatCard
                label="Tổng hồ sơ ứng tuyển"
                value={stats?.totalApplications ?? 0}
                icon={<IconUsers size={22} aria-hidden="true" />}
              />
              <StatCard
                label="Ứng viên mới (7 ngày)"
                value={stats?.newApplicationsLast7Days ?? 0}
                icon={<IconUserPlus size={22} aria-hidden="true" />}
              />
              <StatCard
                label="Chờ sàng lọc"
                value={stats?.unreviewedApplications ?? 0}
                icon={<IconInbox size={22} aria-hidden="true" />}
              />
            </div>

            <Card>
              <CardContent className="p-5">
                <p className="text-label font-semibold text-gold">PHÂN BỔ THEO GIAI ĐOẠN</p>
                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                  {(stats?.stageBreakdown ?? []).map((item) => {
                    const theme = statusThemeConfig[item.stage];
                    return (
                      <div
                        key={item.stage}
                        className={cn(
                          "rounded-default border border-border-subtle border-t-2 bg-surface-low/40 p-3",
                          theme?.topBorder,
                        )}
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className={cn(
                              "h-2 w-2 shrink-0 rounded-full",
                              theme?.dotColor ?? "bg-slate-400",
                            )}
                            aria-hidden="true"
                          />
                          <p className="truncate text-caption font-medium text-ink-muted">
                            {applicationStatusLabels[item.stage] ?? item.stage}
                          </p>
                        </div>
                        <p className="mt-2 text-title tabular-nums font-bold text-navy">
                          {numberFormatter.format(item.count)}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </QueryBoundary>

      <div className="mt-7 grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
        <QueryBoundary
          isLoading={companyQuery.isLoading}
          error={companyQuery.error}
          onRetry={() => companyQuery.refetch()}
          skeleton={<Skeleton className="h-48" />}
        >
          <Card>
            <CardContent className="p-6">
              <p className="text-label font-semibold text-gold">HỒ SƠ DOANH NGHIỆP</p>
              <div className="mt-4 flex items-start gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-default bg-navy/10 text-navy">
                  <CompanyLogo
                    src={companyQuery.data?.logoUrl}
                    alt={`Logo ${companyQuery.data?.name ?? ""}`}
                    name={companyQuery.data?.name}
                    fallbackIconSize={25}
                  />
                </div>
                <div className="min-w-0">
                  <h2 className="text-body-lg font-semibold text-navy">
                    {companyQuery.data?.name ?? "Chưa có hồ sơ công ty"}
                  </h2>
                  <p className="mt-1 text-label text-ink-muted">
                    {companyQuery.data
                      ? `${companyQuery.data.industry ?? "Chưa cập nhật ngành nghề"} · ${companyQuery.data.verifiedStatus === "Verified" ? "Đã xác minh" : "Chưa xác minh"}`
                      : "Tạo hồ sơ công ty trước khi quản lý thông tin doanh nghiệp."}
                  </p>
                  <Link
                    to="/hr/company"
                    className="mt-4 inline-flex items-center gap-2 text-label font-semibold text-navy hover:text-gold"
                  >
                    {companyQuery.data ? "Cập nhật hồ sơ" : "Tạo hồ sơ công ty"}
                    <IconArrowRight size={17} aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </CardContent>
          </Card>
        </QueryBoundary>
        <Card>
          <CardContent className="p-6">
            <p className="text-label font-semibold text-gold">ỨNG TUYỂN VÀ QUY TRÌNH</p>
            <h2 className="mt-4 text-body-lg font-semibold text-navy">
              Quản lý ứng viên theo từng tin tuyển dụng
            </h2>
            <p className="mt-2 text-label text-ink-variant">
              Xem hồ sơ ứng viên và theo dõi cập nhật trạng thái tuyển dụng theo quy trình.
            </p>
            <Link
              to="/hr/pipeline"
              className="mt-4 inline-flex items-center gap-2 text-label font-semibold text-navy hover:text-gold"
            >
              Mở quy trình tuyển dụng
              <IconArrowRight size={17} aria-hidden="true" />
            </Link>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}

function StatCard({ label, value, icon }: { label: string; value: number; icon: ReactNode }) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-center justify-between">
          <p className="text-label font-medium text-ink-muted">{label}</p>
          <span className="flex h-10 w-10 items-center justify-center rounded-default bg-navy/10 text-navy">
            {icon}
          </span>
        </div>
        <p className="mt-4 text-headline tabular-nums text-navy">
          {numberFormatter.format(value)}
        </p>
      </CardContent>
    </Card>
  );
}
