// Import Dependencies
import clsx from "clsx";

// Local Imports
import { CompanyHeaderSelector } from "@/components/template/CompanySelector";
import { SidebarToggleBtn } from "@/components/shared/SidebarToggleBtn";
import { Profile } from "../Profile";
import { useThemeContext } from "@/app/contexts/theme/context";
import { useAuthContext } from "@/app/contexts/auth/context";
import { getRoleCode } from "@/app/navigation";
import { CoBrandLogo } from "@/components/shared/CoBrandLogo";
import { BossHeaderNav } from "@/components/template/BossHeaderNav";

// ----------------------------------------------------------------------

export function Header() {
  const { cardSkin } = useThemeContext();
  const { user } = useAuthContext();
  const roleCode = getRoleCode(user?.role);
  const isBoss = roleCode === "boss" || roleCode === "owner" || roleCode === "director";

  return (
    <header
      className={clsx(
        "app-header transition-content sticky top-0 z-20 flex h-[65px] items-center justify-between border-b border-gray-200 bg-white/80 px-(--margin-x) backdrop-blur-sm backdrop-saturate-150 dark:border-dark-600",
        cardSkin === "bordered" ? "dark:bg-dark-900/80" : "dark:bg-dark-700/80",
        isBoss && "!ml-0 !mr-0 w-full"
      )}
    >
      {isBoss ? (
        <div className="flex items-center gap-2 sm:gap-3">
          <CoBrandLogo variant="header" />
          <div className="h-5 w-px bg-slate-200 dark:bg-dark-600 mx-1 hidden sm:block" />
          <BossHeaderNav />
        </div>
      ) : (
        <div className="contents xl:hidden">
          <SidebarToggleBtn />
        </div>
      )}

      <div className="ml-auto flex items-center gap-2 sm:gap-3">
        {isBoss && (
          <span className="hidden xl:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800">
            👑 Director Overview
          </span>
        )}
        <CompanyHeaderSelector />
        <Profile />
      </div>
    </header>
  );
} 