import { CareerAssistantPage } from "~/features/career-assistant/CareerAssistantPage";
import { extractUserIdFromJwt, useAuthStore } from "~/stores/useAuthStore";

export default function CareerAssistantRoute() {
  const userId = useAuthStore((state) => state.user?.id || extractUserIdFromJwt(state.accessToken));
  return <CareerAssistantPage key={userId || "auth"} />;
}
