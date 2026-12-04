import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { ShieldCheckIcon, ExclamationTriangleIcon } from "@heroicons/react/24/outline";
import { Page } from "@/components/shared/Page";
import { Button } from "@/components/ui";
import { useAuthContext } from "@/app/contexts/auth/context";
import { useTenantBootstrap } from "@/app/contexts/tenant/context";
import { HOME_PATH } from "@/constants/app";

// Guard against React StrictMode double-effect consuming the one-time handoff code twice
const consumedSsoCodes = new Set<string>();

export default function SsoExchangePage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { exchangeSsoHandoff } = useAuthContext();
  const { tenantConfig } = useTenantBootstrap();
  const [error, setError] = useState<string | null>(null);
  const exchangeRef = useRef(exchangeSsoHandoff);
  exchangeRef.current = exchangeSsoHandoff;
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;

  const code = (searchParams.get("code") || searchParams.get("token") || "").trim();

  useEffect(() => {
    if (!code) {
      setError("Workspace SSO handoff code is missing.");
      return;
    }

    if (consumedSsoCodes.has(code)) {
      return;
    }
    consumedSsoCodes.add(code);

    let cancelled = false;
    (async () => {
      try {
        await exchangeRef.current(code);
        if (!cancelled) {
          navigateRef.current(HOME_PATH, { replace: true });
        }
      } catch (err: any) {
        if (!cancelled) {
          setError(err?.message || "Workspace SSO link is invalid or has expired.");
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [code]);

  return (
    <Page title={`${tenantConfig?.name || "Workspace"} — SSO Sign In`}>
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-dark-900 px-4">
        <div className="max-w-md w-full bg-white dark:bg-dark-800 rounded-3xl border border-slate-200 dark:border-dark-700 p-8 shadow-xl text-center space-y-4">
          {error ? (
            <>
              <div className="size-14 mx-auto rounded-2xl bg-rose-100 dark:bg-rose-950 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                <ExclamationTriangleIcon className="size-7" />
              </div>
              <h1 className="text-lg font-black text-slate-900 dark:text-white">
                Workspace Handoff Failed
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {error}
              </p>
              <Button
                color="primary"
                onClick={() => navigate("/login", { replace: true })}
                className="mt-2 w-full justify-center"
              >
                Continue to Workspace Sign In
              </Button>
            </>
          ) : (
            <>
              <div className="size-14 mx-auto rounded-2xl bg-primary-100 dark:bg-primary-950 text-primary-600 dark:text-primary-400 flex items-center justify-center animate-pulse">
                <ShieldCheckIcon className="size-7" />
              </div>
              <h1 className="text-lg font-black text-slate-900 dark:text-white">
                Opening {tenantConfig?.name || "Workspace"}...
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Verifying single-use Super Admin handoff credentials.
              </p>
            </>
          )}
        </div>
      </div>
    </Page>
  );
}
