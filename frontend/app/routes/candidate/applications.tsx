/**
 * @file applications.tsx
 * @description Route danh sách hồ sơ việc làm đã ứng tuyển của ứng viên (/candidate/applications - FC-81b).
 */
import { ApplicationsView } from "~/features/candidate/components/applications/ApplicationsView";

export default function CandidateApplicationsPage() {
  return (
    <>
      <title>Việc làm đã ứng tuyển - FutureCV</title>
      <meta
        name="description"
        content="Theo dõi danh sách và trạng thái các hồ sơ việc làm bạn đã ứng tuyển trên FutureCV."
      />
      <ApplicationsView />
    </>
  );
}
