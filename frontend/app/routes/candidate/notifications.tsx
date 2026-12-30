import { JobAlertSettings } from "~/features/candidate/components/settings/JobAlertSettings";

export default function CandidateNotificationsPage() {
  return (
    <>
      <title>Cài đặt thông báo - FutureCV</title>
      <meta
        name="description"
        content="Tùy chỉnh thông báo việc làm và cập nhật hồ sơ ứng tuyển trên FutureCV."
      />
      <div className="mx-auto max-w-4xl py-2">
        <JobAlertSettings />
      </div>
    </>
  );
}
