// Import Dependencies
import { useLocation } from "react-router";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import SimpleBar from "simplebar-react";

// Local Imports
import { useDidUpdate } from "@/hooks";
import {
  getNavigationForRole,
} from "@/app/navigation";
import { Accordion } from "@/components/ui";
import { isRouteActive } from "@/utils/isRouteActive";
import { useAuthContext } from "@/app/contexts/auth/context";
import { Group } from "./Group";

import { NavigationTree } from "@/@types/navigation";

function groupMatchesPath(group: NavigationTree, pathname: string): boolean {
  if (group.path && isRouteActive(group.path, pathname)) return true;
  return (
    group.childs?.some((item) => {
      if (item.path && isRouteActive(item.path, pathname)) return true;
      return (
        item.childs?.some(
          (sub) => sub.path && isRouteActive(sub.path, pathname),
        ) ?? false
      );
    }) ?? false
  );
}

// ----------------------------------------------------------------------

export function Menu() {
  const { pathname, state } = useLocation();
  const ref = useRef<HTMLDivElement | null>(null);
  const { user, tenant } = useAuthContext();

  // Role-tailored navigation (Sales roles receive only sales modules, Partner Portal only if configured)
  const filteredNav = useMemo(() => {
    return getNavigationForRole(user?.role, tenant?.modules);
  }, [user?.role, tenant?.modules]);

  const activeGroupId = useMemo(() => {
    const stateGroupId = (state as { navGroupId?: string } | null)?.navGroupId;
    let storedGroupId: string | null = null;
    try {
      storedGroupId = sessionStorage.getItem("builderp_active_nav_group");
    } catch {}
    const preferredId = stateGroupId || storedGroupId;
    if (preferredId) {
      const preferred = filteredNav.find((g) => g.id === preferredId);
      if (preferred && groupMatchesPath(preferred, pathname)) {
        return preferred.id;
      }
    }
    return filteredNav.find((g) => groupMatchesPath(g, pathname))?.id ?? null;
  }, [filteredNav, pathname, state]);

  const activeGroup = filteredNav.find((item) => {
    if (item.path) return isRouteActive(item.path, pathname);
  });

  const activeCollapsible = activeGroup?.childs?.find((item) => {
    if (item.path) return isRouteActive(item.path, pathname);
  });

  const [expanded, setExpanded] = useState<string | null>(
    activeCollapsible?.path || null,
  );

  useDidUpdate(() => {
    if (activeCollapsible?.path !== expanded)
      setExpanded(activeCollapsible?.path || null);
  }, [activeCollapsible?.path]);

  useLayoutEffect(() => {
    const activeItem = ref.current?.querySelector("[data-menu-active=true]");
    activeItem?.scrollIntoView({ block: "center" });
  }, []);

  return (
    <SimpleBar
      scrollableNodeProps={{ ref }}
      className="h-full overflow-x-hidden pb-6"
    >
      <Accordion value={expanded} onChange={setExpanded} className="space-y-1">
        {filteredNav.map((nav) => (
          <Group key={nav.id} data={nav} isActiveGroup={nav.id === activeGroupId} />
        ))}
      </Accordion>
    </SimpleBar>
  );
}
