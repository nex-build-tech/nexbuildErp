import type { PublicTenantConfig } from "@/app/contexts/tenant/context";
import kingsLogoUrl from "@/assets/kingsLogo.svg";
import {
  extractSubdomainSlug,
  getBrowserHostname,
  isAdminPortalHost,
} from "@/utils/tenantHost";

// ----------------------------------------------------------------------
// Tenant Configuration: Subdomain -> Brand Identity
// Backed dynamically by GET /api/v1/public/tenant-config with clean presets/fallbacks.
// ----------------------------------------------------------------------

export interface TenantBrandConfig {
  slug: string;
  name: string;
  tagline: string;
  loginHeading: string;
  location: string;
  heroImage: string;
  logoUrl?: string | null;
  accentColor: string;
  accentColorDark: string;
  logoInitials: string;
  pattern: "grid" | "dots" | "diagonal" | "circuit" | "hexagon";
  stats: Array<{ label: string; value: string }>;
}

export const TENANT_REGISTRY: Record<string, TenantBrandConfig> = {
  kings: {
    slug: "kings",
    name: "Kings Builders & Developers",
    tagline: "Shaping Mumbai's Skyline with Quality & Trust",
    loginHeading: "Welcome back",
    location: "Mumbai, Maharashtra, India",
    heroImage:
      "https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=1400&q=85&fm=webp",
    logoUrl: kingsLogoUrl,
    accentColor: "#C5A04E",
    accentColorDark: "#A07A2A",
    logoInitials: "KB",
    pattern: "grid",
    stats: [
      { label: "Years of Legacy", value: "33+ Yrs" },
      { label: "Homes Delivered", value: "302+" },
      { label: "On-Time OC", value: "100%" },
    ],
  },

  default: {
    slug: "default",
    name: "NexBuild ERP Platform",
    tagline: "Enterprise Construction & Realty Management",
    loginHeading: "Welcome back",
    location: "Multi-Tenant Cloud ERP",
    heroImage:
      "https://images.unsplash.com/photo-1503387762-592deb58ef4e?w=1200&q=80&fm=webp",
    accentColor: "#4F46E5",
    accentColorDark: "#312E81",
    logoInitials: "NB",
    pattern: "circuit",
    stats: [
      { label: "Cloud Isolation", value: "Strict" },
      { label: "Security", value: "JWT + MFA" },
      { label: "Uptime SLA", value: "99.9%" },
    ],
  },
};

function darkenHex(hex: string, amount = 0.25): string {
  const clean = hex.replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return "#1E293B";
  const r = Math.max(0, Math.round(parseInt(full.slice(0, 2), 16) * (1 - amount)));
  const g = Math.max(0, Math.round(parseInt(full.slice(2, 4), 16) * (1 - amount)));
  const b = Math.max(0, Math.round(parseInt(full.slice(4, 6), 16) * (1 - amount)));
  return `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b.toString(16).padStart(2, "0")}`;
}

function getInitials(name: string): string {
  const words = (name || "NB")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return (words[0] || "NB").slice(0, 2).toUpperCase();
}

export function detectTenantSlug(): string {
  const sub = extractSubdomainSlug(getBrowserHostname());
  if (sub) return sub;
  return "kings";
}

export function buildDynamicTenantBrandConfig(
  apiTenant: PublicTenantConfig | null,
): TenantBrandConfig {
  const hostname = getBrowserHostname();

  if (isAdminPortalHost(hostname)) {
    return {
      slug: "platform-admin",
      name: "NexBuild Platform Admin",
      tagline: "SaaS Multi-Tenant Control Plane & Billing Console",
      loginHeading: "Platform Root Sign In",
      location: "Super Admin Control Plane",
      heroImage: TENANT_REGISTRY.default.heroImage,
      accentColor: "#4F46E5",
      accentColorDark: "#312E81",
      logoInitials: "SA",
      pattern: "circuit",
      stats: TENANT_REGISTRY.default.stats,
    };
  }

  if (apiTenant) {
    const slugLower = apiTenant.slug.toLowerCase();
    const preset =
      TENANT_REGISTRY[slugLower] ||
      (slugLower.includes("kings") ? TENANT_REGISTRY.kings : undefined);
    const primaryHex = apiTenant.primaryColor || preset?.accentColor || "#4F46E5";
    const secondaryHex = apiTenant.secondaryColor || darkenHex(primaryHex, 0.25);
    const rawLogo =
      apiTenant.logoUrl && apiTenant.logoUrl !== "/assets/kings-logo.svg"
        ? apiTenant.logoUrl
        : apiTenant.faviconUrl && apiTenant.faviconUrl !== "/assets/kings-logo.svg"
          ? apiTenant.faviconUrl
          : preset?.logoUrl || null;

    return {
      slug: apiTenant.slug,
      name: apiTenant.name,
      tagline: apiTenant.tagline || preset?.tagline || "Construction & Realty Workspace",
      loginHeading: apiTenant.loginHeading || "Welcome back",
      location: preset?.location || `${apiTenant.slug.toUpperCase()} Workspace`,
      heroImage:
        apiTenant.loginBackgroundUrl ||
        preset?.heroImage ||
        TENANT_REGISTRY.default.heroImage,
      logoUrl: rawLogo,
      accentColor: primaryHex,
      accentColorDark: secondaryHex,
      logoInitials: preset?.logoInitials || getInitials(apiTenant.name),
      pattern: preset?.pattern || "grid",
      stats: preset?.stats || [
        { label: "Active Modules", value: String(apiTenant.modules?.length || 1) },
        { label: "Access", value: apiTenant.mfaEnabled ? "MFA Protected" : "JWT" },
        { label: "Status", value: (apiTenant.status || "active").toUpperCase() },
      ],
    };
  }

  const fallbackSlug = extractSubdomainSlug(hostname) || "default";
  return TENANT_REGISTRY[fallbackSlug] ?? TENANT_REGISTRY.default;
}

export function getTenantConfig(slug?: string): TenantBrandConfig {
  const key = (slug ?? detectTenantSlug()).toLowerCase();
  return TENANT_REGISTRY[key] ?? TENANT_REGISTRY.default;
}
