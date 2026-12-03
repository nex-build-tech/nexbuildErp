import { isBareLocalhostOrIp } from "@/utils/tenantHost";

function resolveApiBaseUrl(): string {
  const configured = (import.meta.env.VITE_API_URL || "").trim().replace(/\/+$/, "");

  // In production or on any subdomain / custom domain, always call same-origin /api/v1
  // so the browser preserves the exact tenant Host header through Nginx / Vite proxy.
  if (typeof window !== "undefined") {
    if (
      !configured ||
      configured === "same-origin" ||
      !isBareLocalhostOrIp(window.location.hostname.toLowerCase()) ||
      configured === window.location.origin
    ) {
      return "/api/v1";
    }
  }

  return configured ? `${configured}/api/v1` : "/api/v1";
}

export const JWT_HOST_API: string = resolveApiBaseUrl();
