import { ReactNode, useCallback, useEffect, useState } from "react";
import axios from "@/utils/axios";
import { applyTenantDocumentBranding } from "@/utils/themePalette";
import {
  getRootDomain,
  getBrowserHostname,
  isBareLocalhostOrIp,
  isPlatformHostname,
} from "@/utils/tenantHost";
import {
  PublicTenantConfig,
  TenantBootstrapContext,
} from "./context";

export function TenantBootstrapProvider({ children }: { children: ReactNode }) {
  const [isBootstrapping, setIsBootstrapping] = useState(true);
  const [mode, setMode] = useState<"tenant" | "platform">(() =>
    isPlatformHostname(getBrowserHostname()) ? "platform" : "tenant",
  );
  const [rootDomain, setRootDomain] = useState<string>(() => getRootDomain());
  const [resolvedHost, setResolvedHost] = useState<string>(() => getBrowserHostname());
  const [tenantConfig, setTenantConfig] = useState<PublicTenantConfig | null>(null);
  const [workspaceError, setWorkspaceError] = useState<{
    status: number;
    message: string;
  } | null>(null);

  const fetchConfig = useCallback(async (overrideSlug?: string) => {
    setIsBootstrapping(true);
    setWorkspaceError(null);
    try {
      const hostname = getBrowserHostname();
      const effectiveSlug =
        overrideSlug?.trim() ||
        (isBareLocalhostOrIp(hostname)
          ? localStorage.getItem("active_tenant_slug") || "kings"
          : "");
      const slugParam = effectiveSlug
        ? `?slug=${encodeURIComponent(effectiveSlug)}`
        : "";
      const res = await axios.get(`/public/tenant-config${slugParam}`);
      const payload = res.data?.data ?? res.data;

      if (payload?.rootDomain) setRootDomain(payload.rootDomain);
      if (payload?.resolvedHost) setResolvedHost(payload.resolvedHost);
      if (payload?.mode === "tenant" || payload?.mode === "platform") {
        setMode(payload.mode);
      }

      const resolvedTenant: PublicTenantConfig | null = payload?.tenant || null;
      setTenantConfig(resolvedTenant);

      if (resolvedTenant) {
        applyTenantDocumentBranding(resolvedTenant);
        if (!isPlatformHostname(getBrowserHostname()) && resolvedTenant.slug) {
          localStorage.setItem("active_tenant_slug", resolvedTenant.slug);
        }
      } else if (payload?.platform?.primaryColor) {
        applyTenantDocumentBranding({
          name: payload.platform.name || "NexBuild ERP",
          primaryColor: payload.platform.primaryColor,
          secondaryColor: payload.platform.secondaryColor,
        });
      }
    } catch (err: any) {
      const status = err?.response?.status;
      if (status === 403 || status === 404) {
        setWorkspaceError({
          status,
          message:
            err?.message ||
            (status === 403
              ? "This organization workspace is currently suspended or inactive."
              : "No organization workspace is configured for this domain."),
        });
      }
    } finally {
      setIsBootstrapping(false);
    }
  }, []);

  useEffect(() => {
    void fetchConfig();
  }, [fetchConfig]);

  return (
    <TenantBootstrapContext
      value={{
        isBootstrapping,
        mode,
        rootDomain,
        resolvedHost,
        tenantConfig,
        workspaceError,
        refreshTenantConfig: fetchConfig,
      }}
    >
      {children}
    </TenantBootstrapContext>
  );
}
