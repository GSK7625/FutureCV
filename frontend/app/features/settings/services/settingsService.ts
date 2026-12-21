import { fetcher } from "~/lib/fetcher";
import type { PublicSystemSettings, SystemSettings, UpdateSystemSettingsRequest } from "../types";

export const settingsService = {
  getPublic: () => fetcher<PublicSystemSettings>("/api/settings"),
  getAdmin: () => fetcher<SystemSettings>("/api/admin/settings", { auth: true }),
  update: (request: UpdateSystemSettingsRequest) =>
    fetcher<SystemSettings>("/api/admin/settings", { method: "PUT", auth: true, body: request }),
};
