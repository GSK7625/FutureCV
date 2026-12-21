import { JobAlertSettings } from "~/features/candidate/components/settings/JobAlertSettings";

export default function CandidateJobAlertsPage() {
  return (
    <>
      <title>Thông báo việc làm - FutureCV</title>
      <meta
        name="description"
        content="Thiết lập cảnh báo việc làm phù hợp với mục tiêu nghề nghiệp trên FutureCV."
      />
      <div className="mx-auto max-w-4xl py-2">
        <JobAlertSettings />
      </div>
    </>
  );
}
