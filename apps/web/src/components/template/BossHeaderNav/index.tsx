import { Link, useLocation } from "react-router";
import clsx from "clsx";
import {
  ChartBarSquareIcon,
  CurrencyRupeeIcon,
  Squares2X2Icon,
  DocumentChartBarIcon,
} from "@heroicons/react/24/outline";

export const BOSS_NAV_LINKS = [
  {
    title: "Sales",
    path: "/realty/dashboard",
    icon: ChartBarSquareIcon,
    isActive: (pathname: string) => pathname === "/realty/dashboard" || pathname === "/realty/leads" || pathname === "/realty/followups" || pathname === "/realty/site-visits",
  },
  {
    title: "Collections",
    path: "/realty/post-sales",
    icon: CurrencyRupeeIcon,
    isActive: (pathname: string) => pathname.startsWith("/realty/post-sales") || pathname.startsWith("/realty/demands") || pathname.startsWith("/realty/ledger"),
  },
  {
    title: "Inventory",
    path: "/realty/inventory",
    icon: Squares2X2Icon,
    isActive: (pathname: string) => pathname.startsWith("/realty/inventory"),
  },
  {
    title: "Reports",
    path: "/realty/reports",
    icon: DocumentChartBarIcon,
    isActive: (pathname: string) => pathname.startsWith("/realty/reports"),
  },
];

export function BossHeaderNav() {
  const location = useLocation();

  return (
    <nav className="flex items-center gap-1 sm:gap-2">
      {BOSS_NAV_LINKS.map((item) => {
        const active = item.isActive(location.pathname);
        const Icon = item.icon;

        return (
          <Link
            key={item.path}
            to={item.path}
            className={clsx(
              "flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold transition-all select-none",
              active
                ? "bg-primary-600 text-white shadow-sm shadow-primary-500/25"
                : "text-slate-600 dark:text-dark-200 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-dark-700/60"
            )}
          >
            <Icon className="size-4 shrink-0" />
            <span>{item.title}</span>
          </Link>
        );
      })}
    </nav>
  );
}
