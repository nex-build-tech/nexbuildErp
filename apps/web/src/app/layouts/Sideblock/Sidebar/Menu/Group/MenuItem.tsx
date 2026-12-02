// Import Dependencies
import clsx from "clsx";
import { NavLink, useLocation, useRouteLoaderData } from "react-router";

// Local Imports
import { Badge } from "@/components/ui";
import { useBreakpointsContext } from "@/app/contexts/breakpoint/context";
import { useSidebarContext } from "@/app/contexts/sidebar/context";
import { type NavigationTree } from "@/@types/navigation";
import { navigationIcons } from "@/app/navigation/icons";
import { getMenuTitle } from "@/utils/getMenuTitle";

// ----------------------------------------------------------------------

export function MenuItem({
  data,
  groupId,
  isGroupActive,
}: {
  data: NavigationTree;
  groupId?: string;
  isGroupActive?: boolean;
}) {
  const { icon, path, id, transKey, title } = data;
  const location = useLocation();
  const navGroupId = (location.state as { navGroupId?: string } | null)?.navGroupId;
  const { lgAndDown } = useBreakpointsContext();
  const { close } = useSidebarContext();

  const Icon = (icon && navigationIcons[icon]) ? navigationIcons[icon] : (navigationIcons["masters.items"] || navigationIcons["masters"]);
  const targetPath = path ?? (id ? `/${id}` : "#");

  const label = getMenuTitle(transKey, title, id);

  const info = useRouteLoaderData("root")?.[id]?.info;

  const handleMenuItemClick = () => {
    if (groupId) {
      try {
        sessionStorage.setItem("builderp_active_nav_group", groupId);
      } catch {}
    }
    if (lgAndDown) close();
  };

  const isMenuActive = (isActive: boolean) => {
    if (!isActive) return false;
    if (isGroupActive !== undefined) return isGroupActive;
    return !navGroupId || !groupId || navGroupId === groupId;
  };

  return (
    <div className="relative flex px-3">
      <NavLink
        to={targetPath}
        state={groupId ? { navGroupId: groupId } : undefined}
        onClick={handleMenuItemClick}
        className={({ isActive }) =>
          clsx(
            "group min-w-0 flex-1 rounded-md px-3 py-2 font-medium outline-hidden transition-colors ease-in-out",
            isMenuActive(isActive)
              ? "text-primary-600 dark:text-primary-400"
              : "text-gray-800 hover:bg-gray-100 hover:text-gray-950 focus:bg-gray-100 focus:text-gray-950 dark:text-dark-200 dark:hover:bg-dark-300/10 dark:hover:text-dark-50 dark:focus:bg-dark-300/10",
          )
        }
      >
        {({ isActive }) => {
          const active = isMenuActive(isActive);
          return (
            <>
              <div
                data-menu-active={active}
                className="flex min-w-0 items-center justify-between gap-2 text-xs-plus tracking-wide"
              >
                <div className="flex min-w-0 items-center gap-3">
                  {Icon && (
                    <Icon
                      className={clsx(
                        "size-5 shrink-0 stroke-[1.5]",
                        !active && "opacity-80 group-hover:opacity-100",
                      )}
                    />
                  )}
                  <span className="truncate">{label}</span>
                </div>
                {info && info.val && (
                  <Badge
                    color={info.color}
                    variant="soft"
                    className="h-4.5 min-w-[1rem] shrink-0 p-[5px] text-tiny-plus"
                  >
                    {info.val}
                  </Badge>
                )}
              </div>
              {active && (
                <div className="absolute bottom-1 top-1 w-1 bg-primary-600 dark:bg-primary-400 ltr:left-0 ltr:rounded-r-full rtl:right-0 rtl:rounded-l-lg" />
              )}
            </>
          );
        }}
      </NavLink>
    </div>
  );
}
