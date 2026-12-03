// Import Dependencies
import { Outlet, ScrollRestoration } from "react-router";
import { lazy } from "react";

// Local Imports
import { useTenantBootstrap } from "@/app/contexts/tenant/context";
import { useAuthContext } from "@/app/contexts/auth/context";
import { SplashScreen } from "@/components/template/SplashScreen";
import { Loadable } from "@/components/shared/Loadable";
import { Progress } from "@/components/template/Progress";

const Toaster = Loadable(lazy(() => import("@/components/template/Toaster")));
// const Customizer = Loadable(
//   lazy(() => import("components/template/Customizer")),
// );
const Tooltip = Loadable(lazy(() => import("@/components/template/Tooltip")));

// ----------------------------------------------------------------------

function Root() {
  const { isBootstrapping, workspaceError, resolvedHost } = useTenantBootstrap();
  const { isInitialized } = useAuthContext();

  if (isBootstrapping || !isInitialized) {
    return <SplashScreen />;
  }

  if (workspaceError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-dark-900 px-4">
        <div className="max-w-md w-full bg-white dark:bg-dark-800 rounded-3xl border border-slate-200 dark:border-dark-700 shadow-xl p-8 text-center space-y-4">
          <div className="size-14 mx-auto rounded-2xl bg-rose-100 dark:bg-rose-950 text-rose-600 dark:text-rose-400 flex items-center justify-center text-2xl font-black">
            {workspaceError.status === 403 ? "!" : "?"}
          </div>
          <h1 className="text-xl font-black text-slate-900 dark:text-white">
            {workspaceError.status === 403
              ? "Workspace Suspended"
              : "Workspace Not Found"}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {workspaceError.message}
          </p>
          {resolvedHost && (
            <div className="text-xs font-mono text-slate-400 bg-slate-100 dark:bg-dark-700 rounded-lg py-1.5 px-3 inline-block">
              Host: {resolvedHost}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <>
      <Progress />
      <ScrollRestoration />
      <Outlet />
      <Tooltip />
      <Toaster />
      {/* <Customizer /> */}
    </>
  );
}

export default Root;
