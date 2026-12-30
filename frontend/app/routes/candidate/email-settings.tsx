import { EmailNotificationSettings } from "~/features/candidate/components/settings/EmailNotificationSettings";

export default function CandidateEmailSettingsPage() {
  return (
    <>
      <title>Cài đặt email - FutureCV</title>
      <meta
        name="description"
        content="Quản lý tùy chọn nhận thông báo qua email từ FutureCV."
      />
      <div className="mx-auto max-w-4xl py-2">
        <EmailNotificationSettings />
      </div>
    </>
  );
}
