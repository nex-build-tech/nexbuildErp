import { createSafeContext } from "@/utils/createSafeContext";

export interface PublicTenantConfig {
  slug: string;
  name: string;
  tagline?: string | null;
  logoUrl?: string | null;
  primaryColor?: string | null;
  secondaryColor?: string | null;
  accentColor?: string | null;
  loginBackgroundUrl?: string | null;
  faviconUrl?: string | null;
  loginHeading?: string | null;
  mfaEnabled?: boolean;
  status?: string;
  modules?: string[];
}

export interface TenantBootstrapContextValue {
  isBootstrapping: boolean;
  mode: "tenant" | "platform";
  rootDomain: string;
  resolvedHost: string;
  tenantConfig: PublicTenantConfig | null;
  workspaceError: { status: number; message: string } | null;
  refreshTenantConfig: (overrideSlug?: string) => Promise<void>;
}

export const [TenantBootstrapContext, useTenantBootstrap] =
  createSafeContext<TenantBootstrapContextValue>(
    "useTenantBootstrap must be used within TenantBootstrapProvider",
  );
