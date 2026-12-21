export function formatDetailDate(value: string | null | undefined): string {
  if (!value) return "Chưa cập nhật";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Chưa cập nhật" : date.toLocaleString("vi-VN");
}

export function safeWebsiteUrl(value: string | null | undefined): string | null {
  if (!value?.trim()) return null;
  const input = value.trim();
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(input) ? input : `https://${input}`);
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

export function formatDetailRange(min: number | null, max: number | null, unit: string, fallback: string): string {
  if (min == null && max == null) return fallback;
  const number = (value: number) => value.toLocaleString("vi-VN");
  if (min != null && max != null) return `${number(min)} - ${number(max)} ${unit}`;
  return min != null ? `Từ ${number(min)} ${unit}` : `Đến ${number(max!)} ${unit}`;
}
