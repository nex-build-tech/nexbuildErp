import { Navigate } from "react-router";
import { useAuthContext } from "@/app/contexts/auth/context";
import { useTenantBootstrap } from "@/app/contexts/tenant/context";
import { HOME_PATH } from "@/constants/app";
import { isDedicatedWorkspaceHost } from "@/utils/tenantHost";
import LandingPage from "./index";

export default function LandingEntryRoute() {
  const { isAuthenticated } = useAuthContext();
  const { mode } = useTenantBootstrap();

  if (isAuthenticated) {
    return <Navigate to={HOME_PATH} replace />;
  }

  if (mode === "tenant" || isDedicatedWorkspaceHost()) {
    return <Navigate to="/login" replace />;
  }

  return <LandingPage />;
}
