import type { ClientLoaderFunctionArgs } from "react-router";
import { useParams } from "react-router";
import { requireRole } from "~/guards/requireRole";
import { ApplyFormView } from "~/features/candidate/components/apply/ApplyFormView";

export const clientLoader = ({ request }: ClientLoaderFunctionArgs) => {
  const url = new URL(request.url);
  const returnTo = `${url.pathname}${url.search}`;
  const { user } = requireRole(["candidate"], returnTo);
  return { user };
};

export default function ApplyFormPage() {
  const { jobId = "" } = useParams();
  return (
    <>
      <title>Ứng tuyển việc làm - FutureCV</title>
      <meta
        name="description"
        content="Gửi hồ sơ ứng tuyển và chọn CV phù hợp cho vị trí tuyển dụng trên FutureCV."
      />
      <ApplyFormView jobId={jobId} />
    </>
  );
}
