import type { ClientLoaderFunctionArgs } from "react-router";
import { Outlet, useLocation } from "react-router";
import { requireRole } from "~/guards/requireRole";
import { PublicHeader } from "./public/PublicHeader";
import { PublicFooter } from "./public/PublicFooter";

export const clientLoader = ({ request }: ClientLoaderFunctionArgs) => {
  const url = new URL(request.url);
  const returnTo = `${url.pathname}${url.search}`;
  const { user } = requireRole(["candidate"], returnTo);
  return { user };
};

export default function CandidateLayout() {
  const location = useLocation();
  const isAssistantWorkspace = location.pathname.startsWith("/candidate/career-assistant");

  return (
    <div
      className={
        isAssistantWorkspace
          ? "flex min-h-screen lg:h-screen lg:overflow-hidden flex-col bg-background print:bg-white"
          : "flex min-h-screen flex-col bg-background print:bg-white"
      }
    >
      <div className="print:hidden">
        <PublicHeader />
      </div>

      <main
        className={
          isAssistantWorkspace
            ? "mx-auto flex w-full max-w-[1560px] flex-1 min-h-0 flex-col px-3 py-3 sm:px-5 lg:px-6 print:p-0 print:m-0 print:max-w-none print:w-full"
            : "container-page mx-auto flex-1 px-margin-mobile py-8 md:px-margin-desktop print:p-0 print:m-0 print:max-w-none print:w-full"
        }
      >
        <Outlet />
      </main>

      {!isAssistantWorkspace && (
        <div className="print:hidden">
          <PublicFooter />
        </div>
      )}
    </div>
  );
}
