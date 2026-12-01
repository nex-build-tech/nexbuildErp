// Import Dependencies
import { Outlet } from "react-router";
import clsx from "clsx";

// Local Imports
import { Page } from "@/components/shared/Page";
import { Sidebar } from "./Sidebar";
import { Card } from "@/components/ui";
import { useThemeContext } from "@/app/contexts/theme/context";
import { useAuthContext } from "@/app/contexts/auth/context";
import { getRoleCode } from "@/app/navigation";
import { Header as MainHeader } from "@/app/layouts/MainLayout/Header";
import { Header as SideblockHeader } from "@/app/layouts/Sideblock/Header";

// ----------------------------------------------------------------------

export default function Settings() {
  const { themeLayout } = useThemeContext();
  const { user } = useAuthContext();
  const roleCode = getRoleCode(user?.role);
  const isBoss = roleCode === "boss" || roleCode === "owner" || roleCode === "director";

  const Header = themeLayout === "sideblock" ? SideblockHeader : MainHeader;

  return (
    <Page title="Setting">
      <Header />
      <main
        className={clsx(
          "main-content transition-content grid flex-1 grid-cols-1 place-content-start px-(--margin-x) py-6",
          isBoss && "!ml-0 !mr-0 w-full",
        )}
      >
        <Card className="h-full w-full p-4 sm:px-5 2xl:mx-auto 2xl:max-w-5xl">
          <Outlet />
        </Card>
      </main>
      {!isBoss && <Sidebar />}
    </Page>
  );
}
