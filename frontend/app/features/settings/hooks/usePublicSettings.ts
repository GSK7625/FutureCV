import { useQuery } from "@tanstack/react-query";
import { settingsService } from "../services/settingsService";
import type { PublicSystemSettings } from "../types";

export const publicSettingsQueryKey = ["public-settings"] as const;
export const defaultPublicSettings: PublicSystemSettings = {
  siteName: "FutureCV",
  siteDescription: "Nền tảng tuyển dụng và tạo CV ứng dụng AI hàng đầu tại Việt Nam. Kết nối nhân tài với hàng nghìn doanh nghiệp uy tín.",
  supportEmail: "hotro@futurecv.vn",
  supportPhone: "024 6680 5588",
  contactAddress: "Hà Nội & TP. Hồ Chí Minh",
};

export function usePublicSettings() {
  const query = useQuery({
    queryKey: publicSettingsQueryKey,
    queryFn: settingsService.getPublic,
    staleTime: 60_000,
    retry: false,
  });
  return query.data ?? defaultPublicSettings;
}
