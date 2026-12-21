export interface PublicSystemSettings {
  siteName: string;
  siteDescription: string | null;
  supportEmail: string | null;
  supportPhone: string | null;
  contactAddress: string | null;
}

export interface SystemSettings extends PublicSystemSettings {
  requireApprovalForVerifiedCompanies: boolean;
  version: number;
  updatedAt: string | null;
}

export type UpdateSystemSettingsRequest = Omit<SystemSettings, "updatedAt">;

export interface SettingsFormValues {
  siteName: string;
  siteDescription: string;
  supportEmail: string;
  supportPhone: string;
  contactAddress: string;
  requireApprovalForVerifiedCompanies: boolean;
}
