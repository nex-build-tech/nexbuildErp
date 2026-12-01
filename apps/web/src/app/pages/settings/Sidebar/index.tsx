// Import Dependencies
import { Portal } from "@headlessui/react";
import clsx from "clsx";

// Local Imports
import { MainPanel } from "@/app/layouts/MainLayout/Sidebar/MainPanel";
import { baseNavigation } from "@/app/navigation/baseNavigation";
import { SidebarPanel, SettingsSidebarContent } from "./SidebarPanel";
import { useThemeContext } from "@/app/contexts/theme/context";
import { useBreakpointsContext } from "@/app/contexts/breakpoint/context";
import { useSidebarContext } from "@/app/contexts/sidebar/context";
import { useDidUpdate } from "@/hooks";

// ----------------------------------------------------------------------

export function Sidebar() {
  const { themeLayout, cardSkin } = useThemeContext();
  const { name, lgAndDown } = useBreakpointsContext();
  const { isExpanded: isSidebarExpanded, close: closeSidebar } = useSidebarContext();

  useDidUpdate(() => {
    if (isSidebarExpanded) closeSidebar();
  }, [name]);

  // Sideblock layout: wrap settings content in a .sidebar-panel container
  // so the CSS transitions / widths from layouts.css apply correctly.
  if (themeLayout === "sideblock") {
    return (
      <div
        className={clsx(
          "sidebar-panel",
          cardSkin === "shadow"
            ? "shadow-soft dark:shadow-dark-900/60"
            : "border-gray-200 dark:border-dark-600/80 ltr:border-r rtl:border-l",
        )}
      >
        <div
          className={clsx(
            "flex h-full grow flex-col bg-white",
            cardSkin === "shadow" ? "dark:bg-dark-750" : "dark:bg-dark-900",
          )}
        >
          <SettingsSidebarContent />
        </div>

        {lgAndDown && isSidebarExpanded && (
          <Portal>
            <div
              onClick={closeSidebar}
              className="fixed inset-0 z-20 bg-gray-900/50 backdrop-blur-sm transition-opacity dark:bg-black/40"
            />
          </Portal>
        )}
      </div>
    );
  }

  // main-layout: dual-panel (icon rail + settings prime-panel drawer)
  return (
    <>
      <MainPanel nav={baseNavigation} activeSegmentPath="/settings" />
      <SidebarPanel />
    </>
  );
}
