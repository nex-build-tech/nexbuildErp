const RESERVED_HOSTS = new Set([
  "www",
  "admin",
  "api",
  "app",
  "superadmin",
  "super-admin",
  "platform",
  "mail",
  "smtp",
  "static",
  "cdn",
  "assets",
  "docs",
  "status",
  "support",
  "help",
  "billing",
  "localhost",
]);

export function getRootDomain(): string {
  const configured = (import.meta.env.VITE_ROOT_DOMAIN || "nexbuilderp.com")
    .toLowerCase()
    .trim()
    .replace(/^\.+/, "");
  return configured || "nexbuilderp.com";
}

export function getBrowserHostname(): string {
  if (typeof window === "undefined") return "";
  return window.location.hostname.toLowerCase().trim();
}

export function isBareLocalhostOrIp(hostname = getBrowserHostname()): boolean {
  if (!hostname) return true;
  if (hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1") {
    return true;
  }
  return /^\d{1,3}(\.\d{1,3}){3}$/.test(hostname);
}

export function extractSubdomainSlug(hostname = getBrowserHostname()): string | null {
  if (!hostname || isBareLocalhostOrIp(hostname)) return null;

  if (hostname.endsWith(".localhost")) {
    const sub = hostname.slice(0, -".localhost".length);
    if (!sub || sub.includes(".") || RESERVED_HOSTS.has(sub)) return null;
    return sub;
  }

  const rootDomain = getRootDomain();
  if (rootDomain && hostname.endsWith(`.${rootDomain}`)) {
    const sub = hostname.slice(0, -(rootDomain.length + 1));
    if (!sub || sub.includes(".") || RESERVED_HOSTS.has(sub)) return null;
    return sub;
  }

  const parts = hostname.split(".");
  if (parts.length > 2 && parts[0] && !RESERVED_HOSTS.has(parts[0])) {
    return parts[0];
  }
  return null;
}

export function isAdminPortalHost(hostname = getBrowserHostname()): boolean {
  if (!hostname) return false;
  if (hostname === "admin.localhost") return true;
  const rootDomain = getRootDomain();
  return hostname === `admin.${rootDomain}` || hostname.startsWith("admin.");
}

export function isPlatformHostname(hostname = getBrowserHostname()): boolean {
  if (!hostname || isBareLocalhostOrIp(hostname)) return true;
  const rootDomain = getRootDomain();
  if (hostname === rootDomain) return true;
  for (const prefix of ["www", "admin", "api", "app"]) {
    if (hostname === `${prefix}.${rootDomain}` || hostname === `${prefix}.localhost`) {
      return true;
    }
  }
  return false;
}

export function isDedicatedWorkspaceHost(hostname = getBrowserHostname()): boolean {
  if (isAdminPortalHost(hostname)) return true;
  return !isPlatformHostname(hostname);
}

export function buildWorkspaceUrl(targetHostname: string, pathWithQuery: string): string {
  if (typeof window === "undefined") {
    return `https://${targetHostname}${pathWithQuery}`;
  }
  const currentHost = window.location.hostname.toLowerCase();
  const isLocalEnv =
    currentHost === "localhost" ||
    currentHost === "127.0.0.1" ||
    currentHost.endsWith(".localhost");

  const cleanPath = pathWithQuery.startsWith("/") ? pathWithQuery : `/${pathWithQuery}`;

  if (isLocalEnv) {
    const slug = extractSubdomainSlug(targetHostname) || targetHostname.split(".")[0];
    const port = window.location.port ? `:${window.location.port}` : "";
    return `${window.location.protocol}//${slug}.localhost${port}${cleanPath}`;
  }

  return `${window.location.protocol}//${targetHostname}${cleanPath}`;
}
