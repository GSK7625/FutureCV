const NAME_IDENTIFIER_CLAIM =
  "http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier";

function decodeBase64Url(segment: string): string | null {
  try {
    const normalized = segment.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized.padEnd(normalized.length + ((4 - (normalized.length % 4)) % 4), "=");
    if (typeof atob === "function") {
      const binary = atob(padded);
      const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
      return new TextDecoder("utf-8").decode(bytes);
    }
    if (typeof Buffer !== "undefined") {
      return Buffer.from(padded, "base64").toString("utf-8");
    }
    return null;
  } catch {
    return null;
  }
}

export function extractUserIdFromJwt(token?: string | null): string {
  if (!token || typeof token !== "string") return "";
  const parts = token.split(".");
  if (parts.length < 2 || !parts[1]) return "";
  const decoded = decodeBase64Url(parts[1]);
  if (!decoded) return "";
  try {
    const payload = JSON.parse(decoded) as Record<string, unknown>;
    const rawId = payload.sub ?? payload.nameid ?? payload[NAME_IDENTIFIER_CLAIM];
    return typeof rawId === "string" ? rawId.trim() : "";
  } catch {
    return "";
  }
}
