import { SecurityPrivacySettings } from "~/features/candidate/components/settings/SecurityPrivacySettings";

export default function CandidateSecurityPage() {
  return (
    <>
      <title>Bảo mật và quyền riêng tư - FutureCV</title>
      <meta
        name="description"
        content="Quản lý thiết lập bảo mật và quyền riêng tư cho tài khoản FutureCV."
      />
      <div className="mx-auto max-w-4xl py-2">
        <SecurityPrivacySettings />
      </div>
    </>
  );
}
