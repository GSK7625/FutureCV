import type { SettingsFormValues, SystemSettings, UpdateSystemSettingsRequest } from "../types.ts";

export function toSettingsForm(settings: SystemSettings): SettingsFormValues {
  return {
    siteName: settings.siteName,
    siteDescription: settings.siteDescription ?? "",
    supportEmail: settings.supportEmail ?? "",
    supportPhone: settings.supportPhone ?? "",
    contactAddress: settings.contactAddress ?? "",
    requireApprovalForVerifiedCompanies: settings.requireApprovalForVerifiedCompanies,
  };
}

export function toSettingsRequest(form: SettingsFormValues, version: number): UpdateSystemSettingsRequest {
  const optional = (value: string) => value.trim() || null;
  return {
    siteName: form.siteName.trim(),
    siteDescription: optional(form.siteDescription),
    supportEmail: optional(form.supportEmail),
    supportPhone: optional(form.supportPhone),
    contactAddress: optional(form.contactAddress),
    requireApprovalForVerifiedCompanies: form.requireApprovalForVerifiedCompanies,
    version,
  };
}

export function validateSettingsForm(form: SettingsFormValues): Partial<Record<keyof SettingsFormValues, string>> {
  const errors: Partial<Record<keyof SettingsFormValues, string>> = {};
  if (!form.siteName.trim()) errors.siteName = "Vui lòng nhập tên website.";
  else if (form.siteName.trim().length > 100) errors.siteName = "Tên website không được vượt quá 100 ký tự.";
  if (form.siteDescription.trim().length > 500) errors.siteDescription = "Giới thiệu không được vượt quá 500 ký tự.";
  if (form.supportEmail.trim() && (form.supportEmail.trim().length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.supportEmail.trim()))) {
    errors.supportEmail = "Email hỗ trợ không đúng định dạng.";
  }
  if (form.supportPhone.trim() && (form.supportPhone.trim().length > 30 || !/^\+?[0-9][0-9 ().-]{4,28}[0-9]$/.test(form.supportPhone.trim()))) {
    errors.supportPhone = "Số điện thoại hỗ trợ không hợp lệ (6–30 ký tự).";
  }
  if (form.contactAddress.trim().length > 500) errors.contactAddress = "Địa chỉ không được vượt quá 500 ký tự.";
  return errors;
}

export function settingsHaveChanges(form: SettingsFormValues, saved: SystemSettings): boolean {
  return JSON.stringify(toSettingsRequest(form, saved.version)) !==
    JSON.stringify(toSettingsRequest(toSettingsForm(saved), saved.version));
}
