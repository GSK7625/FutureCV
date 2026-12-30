import { PersonalInfoSettings } from "~/features/candidate/components/settings/PersonalInfoSettings";

export default function CandidatePersonalInfoPage() {
  return (
    <>
      <title>Thông tin cá nhân - FutureCV</title>
      <meta
        name="description"
        content="Cập nhật hồ sơ và thông tin liên hệ cá nhân của bạn trên FutureCV."
      />
      <div className="mx-auto max-w-4xl py-2">
        <PersonalInfoSettings />
      </div>
    </>
  );
}
