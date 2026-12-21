import { useEffect, useState, type FormEvent } from "react";
import { useBlocker } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { IconBuildingStore, IconMail, IconSettings, IconShieldCheck } from "@tabler/icons-react";
import { Badge, Button, Card, CardContent, CardHeader, Field, Input, Modal, Skeleton, Switch } from "~/components/ui";
import { QueryBoundary } from "~/components/shared/QueryBoundary";
import { ApiError } from "~/lib/fetcher";
import { useUIStore } from "~/stores/useUIStore";
import { settingsService } from "~/features/settings/services/settingsService";
import { publicSettingsQueryKey } from "~/features/settings/hooks/usePublicSettings";
import { settingsHaveChanges, toSettingsForm, toSettingsRequest, validateSettingsForm } from "~/features/settings/contracts/settingsForm";
import type { SettingsFormValues, SystemSettings } from "~/features/settings/types";

const settingsQueryKey = ["admin-settings"] as const;
const fieldLabels: Record<keyof SettingsFormValues, string> = {
  siteName: "Tên website", siteDescription: "Giới thiệu website", supportEmail: "Email hỗ trợ",
  supportPhone: "Số điện thoại hỗ trợ", contactAddress: "Địa chỉ liên hệ",
  requireApprovalForVerifiedCompanies: "Quy tắc duyệt tin",
};

export default function SystemConfigPage() {
  const query = useQuery({
    queryKey: settingsQueryKey, queryFn: settingsService.getAdmin,
    refetchOnWindowFocus: false, refetchOnReconnect: false, gcTime: 0, retry: false,
  });
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex items-start gap-3">
        <div className="rounded-xl bg-gold/10 p-3 text-gold"><IconSettings size={24} /></div>
        <div><h1 className="text-2xl font-bold text-ink sm:text-3xl">Cấu hình hệ thống</h1>
          <p className="mt-2 text-body-md text-ink-muted">Quản lý thông tin website, liên hệ hỗ trợ và quy tắc duyệt tin tuyển dụng.</p></div>
      </div>
      <QueryBoundary isLoading={query.isLoading} error={query.data ? null : query.error} onRetry={() => query.refetch()}
        skeleton={<div role="status" aria-label="Đang tải cấu hình" className="space-y-5"><Skeleton className="h-64 w-full" /><Skeleton className="h-56 w-full" /><Skeleton className="h-36 w-full" /></div>}>
        {query.data && <SettingsForm key={query.data.version} initial={query.data} reloadError={Boolean(query.error)} onReload={() => query.refetch()} />}
      </QueryBoundary>
    </div>
  );
}

function SettingsForm({ initial, reloadError, onReload }: {
  initial: SystemSettings; reloadError: boolean; onReload: () => Promise<unknown>;
}) {
  const client = useQueryClient();
  const showToast = useUIStore(state => state.showToast);
  const [form, setForm] = useState(() => toSettingsForm(initial));
  const [errors, setErrors] = useState<Partial<Record<keyof SettingsFormValues, string>>>({});
  const [confirmSave, setConfirmSave] = useState(false);
  const [confirmReload, setConfirmReload] = useState(false);
  const dirty = settingsHaveChanges(form, initial);
  const blocker = useBlocker(({ currentLocation, nextLocation }) => dirty && currentLocation.pathname !== nextLocation.pathname);
  const mutation = useMutation({
    mutationFn: settingsService.update,
    onSuccess: saved => {
      setConfirmSave(false);
      client.setQueryData(settingsQueryKey, saved);
      client.setQueryData(publicSettingsQueryKey, {
        siteName: saved.siteName, siteDescription: saved.siteDescription,
        supportEmail: saved.supportEmail, supportPhone: saved.supportPhone, contactAddress: saved.contactAddress,
      });
      showToast("Đã lưu cấu hình hệ thống.", "success");
    },
    onError: () => setConfirmSave(false),
  });
  const conflict = mutation.error instanceof ApiError && mutation.error.status === 409;
  useEffect(() => {
    if (!dirty) return;
    const beforeUnload = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", beforeUnload);
    return () => window.removeEventListener("beforeunload", beforeUnload);
  }, [dirty]);

  const setField = <K extends keyof SettingsFormValues>(key: K, value: SettingsFormValues[K]) => {
    setForm(previous => ({ ...previous, [key]: value }));
    setErrors(previous => ({ ...previous, [key]: undefined }));
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const next = validateSettingsForm(form);
    setErrors(next);
    const first = Object.keys(next)[0];
    if (first) { document.getElementById(`settings-${first}`)?.focus(); return; }
    if (dirty) setConfirmSave(true);
  };
  const normalized = toSettingsRequest(form, initial.version);
  const previous = toSettingsRequest(toSettingsForm(initial), initial.version);
  const changedFields = (Object.keys(fieldLabels) as Array<keyof SettingsFormValues>).filter(key => normalized[key] !== previous[key]);

  return (
    <>
      <form onSubmit={submit} noValidate className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 text-body-sm text-ink-muted">
          <span>{initial.updatedAt ? `Cập nhật lần cuối: ${new Date(initial.updatedAt).toLocaleString("vi-VN")}` : "Cấu hình mặc định của hệ thống"}</span>
          <Badge variant={dirty ? "gold" : "success"}>{dirty ? "Có thay đổi chưa lưu" : "Đã đồng bộ"}</Badge>
        </div>
        {(mutation.error || reloadError) && <div role="alert" className="rounded-xl border border-danger/20 bg-danger/5 p-4 text-body-sm text-danger">
          <p>{mutation.error?.message || "Không tải được cấu hình mới. Vui lòng thử lại."}</p>
          {(conflict || reloadError) && <Button type="button" variant="secondary" size="sm" className="mt-3" onClick={() => setConfirmReload(true)}>Tải cấu hình mới</Button>}
        </div>}
        <fieldset disabled={mutation.isPending} className="space-y-6 disabled:opacity-70">
          <Card>
            <CardHeader><h2 className="flex items-center gap-2 text-headline-md text-navy"><IconBuildingStore size={22} />Thông tin website</h2><p className="mt-1 text-body-sm text-ink-muted">Hiển thị tên trên thanh điều hướng, phần giới thiệu và bản quyền ở chân trang.</p></CardHeader>
            <CardContent className="space-y-5">
              <Field label="Tên website" htmlFor="settings-siteName" required error={errors.siteName}>
                <Input id="settings-siteName" value={form.siteName} maxLength={100} error={errors.siteName} onChange={e => setField("siteName", e.target.value)} />
              </Field>
              <Field label="Giới thiệu website" htmlFor="settings-siteDescription" error={errors.siteDescription} hint={`${form.siteDescription.length}/500 ký tự · Hiển thị tại chân trang website.`}>
                <textarea id="settings-siteDescription" value={form.siteDescription} maxLength={500} rows={3}
                  aria-invalid={Boolean(errors.siteDescription)} onChange={e => setField("siteDescription", e.target.value)}
                  className="w-full resize-y rounded-default border border-border-strong bg-white px-3.5 py-3 text-body-md text-ink focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/20" />
              </Field>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><h2 className="flex items-center gap-2 text-headline-md text-navy"><IconMail size={22} />Liên hệ hỗ trợ</h2><p className="mt-1 text-body-sm text-ink-muted">Thông tin công khai tại chân trang để ứng viên và nhà tuyển dụng liên hệ.</p></CardHeader>
            <CardContent className="grid gap-5 sm:grid-cols-2">
              <Field label="Email hỗ trợ" htmlFor="settings-supportEmail" error={errors.supportEmail}>
                <Input id="settings-supportEmail" type="email" value={form.supportEmail} maxLength={254} error={errors.supportEmail} placeholder="hotro@futurecv.vn" onChange={e => setField("supportEmail", e.target.value)} />
              </Field>
              <Field label="Số điện thoại hỗ trợ" htmlFor="settings-supportPhone" error={errors.supportPhone}>
                <Input id="settings-supportPhone" type="tel" value={form.supportPhone} maxLength={30} error={errors.supportPhone} placeholder="024 6680 5588" onChange={e => setField("supportPhone", e.target.value)} />
              </Field>
              <Field label="Địa chỉ liên hệ" htmlFor="settings-contactAddress" error={errors.contactAddress} className="sm:col-span-2">
                <Input id="settings-contactAddress" value={form.contactAddress} maxLength={500} error={errors.contactAddress} onChange={e => setField("contactAddress", e.target.value)} />
              </Field>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><h2 className="flex items-center gap-2 text-headline-md text-navy"><IconShieldCheck size={22} />Quy tắc duyệt tin tuyển dụng</h2></CardHeader>
            <CardContent>
              <div className="flex items-start justify-between gap-6">
                <div><label htmlFor="settings-requireApprovalForVerifiedCompanies" className="font-semibold text-ink">Yêu cầu duyệt tin của công ty đã xác thực</label>
                  <p className="mt-2 text-body-sm text-ink-muted">{form.requireApprovalForVerifiedCompanies ? "Mọi tin đăng mới đều ở trạng thái chờ QTV duyệt trước khi xuất hiện công khai." : "Tin đăng mới của công ty đã xác thực được tự động duyệt. Công ty chưa xác thực vẫn phải chờ duyệt."}</p>
                </div>
                <Switch id="settings-requireApprovalForVerifiedCompanies" ariaLabel="Yêu cầu duyệt tin của công ty đã xác thực" checked={form.requireApprovalForVerifiedCompanies} onChange={value => setField("requireApprovalForVerifiedCompanies", value)} />
              </div>
              <p className="mt-4 rounded-lg bg-surface-low p-3 text-body-sm text-ink-muted">Áp dụng cho tin đăng mới sau khi lưu. Trạng thái các tin hiện có được giữ nguyên.</p>
            </CardContent>
          </Card>
        </fieldset>
        <div className="sticky bottom-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-subtle bg-surface p-4 shadow-surface">
          <p className="text-body-sm text-ink-muted">{dirty ? "Kiểm tra thay đổi trước khi lưu." : "Bạn đang xem cấu hình đã lưu."}</p>
          <div className="flex gap-3">
            <Button type="button" variant="secondary" disabled={!dirty || mutation.isPending} onClick={() => { setForm(toSettingsForm(initial)); setErrors({}); mutation.reset(); }}>Hủy thay đổi</Button>
            <Button type="submit" disabled={!dirty || mutation.isPending}>{mutation.isPending ? "Đang lưu..." : "Lưu cấu hình"}</Button>
          </div>
        </div>
      </form>
      <Modal open={confirmSave} onClose={() => { if (!mutation.isPending) setConfirmSave(false); }} title="Xác nhận lưu cấu hình"
        footer={<><Button variant="secondary" disabled={mutation.isPending} onClick={() => setConfirmSave(false)}>Quay lại</Button><Button disabled={mutation.isPending} onClick={() => mutation.mutate(normalized)}>{mutation.isPending ? "Đang lưu..." : "Xác nhận lưu"}</Button></>}>
        <p className="mb-4 text-body-sm text-ink-muted">Các mục sau sẽ được cập nhật cho toàn hệ thống:</p>
        <dl className="space-y-4">{changedFields.map(key => <div key={key}><dt className="text-label-sm text-ink-muted">{fieldLabels[key]}</dt><dd className="mt-1 whitespace-pre-wrap break-words text-body-md text-ink">{key === "requireApprovalForVerifiedCompanies" ? normalized[key] ? "Mọi tin mới đều cần QTV duyệt" : "Tự động duyệt tin mới của công ty đã xác thực" : normalized[key] || "Để trống"}</dd></div>)}</dl>
      </Modal>
      <Modal open={confirmReload} onClose={() => setConfirmReload(false)} title="Tải cấu hình mới"
        footer={<><Button variant="secondary" onClick={() => setConfirmReload(false)}>Quay lại</Button><Button onClick={() => { setConfirmReload(false); void onReload(); }}>Tải cấu hình mới</Button></>}>
        <p>Các thay đổi chưa lưu sẽ được thay bằng cấu hình mới nhất trên hệ thống.</p>
      </Modal>
      <Modal open={blocker.state === "blocked"} onClose={() => blocker.reset?.()} title="Bạn có thay đổi chưa lưu"
        footer={<><Button variant="secondary" onClick={() => blocker.reset?.()}>Tiếp tục chỉnh sửa</Button><Button variant="danger" onClick={() => blocker.proceed?.()}>Rời trang</Button></>}>
        <p>Các thay đổi cấu hình chưa lưu sẽ bị bỏ khi bạn rời trang này.</p>
      </Modal>
    </>
  );
}

