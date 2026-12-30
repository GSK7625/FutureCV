import { CareerAssistantPage } from "~/features/career-assistant/CareerAssistantPage";
import { extractUserIdFromJwt, useAuthStore } from "~/stores/useAuthStore";

export default function CareerAssistantRoute() {
  const userId = useAuthStore((state) => state.user?.id || extractUserIdFromJwt(state.accessToken));
  return (
    <>
      <title>Trợ lý nghề nghiệp AI - FutureCV</title>
      <meta
        name="description"
        content="Tư vấn lộ trình nghề nghiệp, cải thiện CV và luyện phỏng vấn cùng trợ lý AI FutureCV."
      />
      <CareerAssistantPage key={userId || "auth"} />
    </>
  );
}
