// Import Dependencies
import clsx from "clsx";
import { Outlet } from "react-router";

// Local Imports
import { Header } from "./Header";
import { Sidebar } from "./Sidebar";
import { useDisablePasswordAutofill } from "@/utils/useDisablePasswordAutofill";
import { useAuthContext } from "@/app/contexts/auth/context";
import { getRoleCode } from "@/app/navigation";

// ----------------------------------------------------------------------

export default function MainLayout() {
  useDisablePasswordAutofill();
  const { user } = useAuthContext();
  const roleCode = getRoleCode(user?.role);
  const isBoss = roleCode === "boss" || roleCode === "owner" || roleCode === "director";

  return (
    <>
      <Header />
      <main
        className={clsx(
          "main-content transition-content grid grid-cols-1 px-(--margin-x) py-6",
          isBoss && "!ml-0 !mr-0 w-full"
        )}
      >
        <Outlet />
      </main>
      {!isBoss && <Sidebar />}
    </>
  );
}
