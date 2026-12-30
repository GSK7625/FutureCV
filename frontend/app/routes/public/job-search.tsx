/**
 * @file job-search.tsx
 * @description Route công khai tìm kiếm danh sách việc làm (/jobs).
 * @architecture Thin Route Pattern (≤ 20 dòng): Ủy quyền toàn bộ UI cho JobListView.
 */

import { JobListView } from "~/features/candidate/components/job-list/JobListView";

export default function JobListPage() {
  return (
    <>
      <title>Tìm việc làm - FutureCV</title>
      <meta
        name="description"
        content="Tìm kiếm và lọc hàng nghìn cơ hội việc làm phù hợp theo ngành nghề, địa điểm và mức lương trên FutureCV."
      />
      <JobListView />
    </>
  );
}
