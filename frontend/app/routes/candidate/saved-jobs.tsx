/**
 * @file saved-jobs.tsx
 * @description Route trang việc làm đã lưu của ứng viên (/candidate/saved-jobs - P3-UC04).
 */
import { SavedJobsView } from "~/features/candidate/components/saved-jobs/SavedJobsView";

export default function CandidateSavedJobsPage() {
  return (
    <>
      <title>Việc làm đã lưu - FutureCV</title>
      <meta
        name="description"
        content="Xem lại danh sách các công việc yêu thích bạn đã lưu trên FutureCV."
      />
      <SavedJobsView />
    </>
  );
}
