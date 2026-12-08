import { dashboards } from "./segments/dashboards";
import { masters } from "./segments/masters";
import { procurement } from "./segments/procurement";
import { inventory } from "./segments/inventory";
import { contractors } from "./segments/contractors";
import { siteOperations } from "./segments/site-operations";
import { superAdmin } from "./segments/super-admin";
import { settings } from "./segments/settings";
import { realtySales } from "./segments/realty-sales";
import { realtyPostSales } from "./segments/realty-post-sales";
import { realtySetup } from "./segments/realty-setup";
import { realtyComingSoon } from "./segments/realty-coming-soon";
import { cpPortal } from "./segments/cp-portal";
import { trushiftAttendance, trushiftSelfService } from "./segments/trushift";
import { NavigationTree } from "@/@types/navigation";

export {
  dashboards,
  masters,
  procurement,
  inventory,
  contractors,
  siteOperations,
  superAdmin,
  settings,
  realtySales,
  realtyPostSales,
  realtySetup,
  realtyComingSoon,
  cpPortal,
  trushiftAttendance,
  trushiftSelfService,
};

/**
 * Executive Overview for Boss / Directors
 * Crisp, read-only analytics, cashflow, and inventory overview without operational data entry clutter.
 */
export const bossOverview: NavigationTree = {
  id: "bossOverview",
  type: "root",
  title: "EXECUTIVE OVERVIEW",
  icon: "bossOverview",
  childs: [
    {
      id: "bossOverview.sales",
      path: "/realty/dashboard",
      type: "item",
      title: "Pre-Sales & Pipeline Overview",
      icon: "realtySales.dashboard",
    },
    {
      id: "bossOverview.postSales",
      path: "/realty/post-sales",
      type: "item",
      title: "Post-Sales & Cashflow Overview",
      icon: "realtyPostSales.dashboard",
    },
    {
      id: "bossOverview.inventory",
      path: "/realty/inventory",
      type: "item",
      title: "Live Inventory & Elevation Grid",
      icon: "realtySales.inventory",
    },
    {
      id: "bossOverview.reports",
      path: "/realty/reports",
      type: "item",
      title: "Financial & MIS Reports",
      icon: "realtyPostSales.reports",
    },
  ],
};

export const navigation: NavigationTree[] = [
  dashboards,
  masters,
  procurement,
  inventory,
  contractors,
  siteOperations,
  realtySales,
  realtyPostSales,
  realtySetup,
  trushiftAttendance,
  realtyComingSoon,
];

/**
 * Extracts normalized lowercase role code from user object or string
 */
export function getRoleCode(role?: string | { code?: string } | null): string {
  if (!role) return "";
  if (typeof role === "object") return (role.code || "").toLowerCase();
  return String(role).toLowerCase();
}

/**
 * Checks if the given role is a sales or pre-sales role
 */
export function isSalesRole(role?: string | { code?: string } | null): boolean {
  const code = getRoleCode(role);
  return (
    code === "sales_head" ||
    code === "sales_exec" ||
    code === "presales" ||
    code === "sales" ||
    code.includes("sales") ||
    code.includes("presale")
  );
}

/**
 * Helper to check whether Channel Partner Portal is enabled for the tenant
 * (Currently hidden from menu for all roles)
 */
export function isCpPortalEnabled(
  _tenantModules?: Array<{ moduleCode: string; enabled: boolean }> | string[] | null
): boolean {
  return false;
}

/**
 * Helper to check whether Attendance (Trushift) is enabled for the tenant
 */
export function isAttendanceEnabled(
  tenantModules?: Array<{ moduleCode: string; enabled: boolean }> | string[] | null
): boolean {
  if (!tenantModules) return false;
  if (Array.isArray(tenantModules)) {
    const match = tenantModules.find((m: any) => {
      const code = (typeof m === "string" ? m : m?.moduleCode || "").toUpperCase();
      return code === "ATTENDANCE" || code === "TRUSHIFT" || code === "HR_ATTENDANCE";
    });
    if (!match) return false;
    return typeof match === "string" ? true : Boolean(match.enabled);
  }
  return false;
}

/**
 * Returns role-tailored navigation segments.
 * For sales roles, returns strictly sales-related modules.
 * Trushift Attendance is configurable: shown for Admin when ATTENDANCE module is enabled.
 * Channel Partner Portal is hidden from all roles.
 */
export function getNavigationForRole(
  role?: string | { code?: string } | null,
  _tenantModules?: Array<{ moduleCode: string; enabled: boolean }> | string[] | null
): NavigationTree[] {
  const code = getRoleCode(role);
  const attendanceOn = isAttendanceEnabled(_tenantModules);
  const selfAttendance = attendanceOn ? [trushiftSelfService] : [];

  // 1. Platform Super Admin (Full SaaS + Realty Setup + Sales Masters)
  if (code === "super_admin") {
    const superAdminRealtySetup: NavigationTree = {
      ...realtySetup,
      childs: [
        ...(realtySetup.childs || []),
        {
          id: "realtySetup.masters",
          path: "/realty/setup/masters",
          type: "item" as const,
          title: "Sales Dropdown Masters",
          transKey: "nav.realtySetup.masters",
          icon: "realtySetup.masters",
        },
      ],
    };

    return [
      superAdmin,
      trushiftAttendance,
      realtySales,
      realtyPostSales,
      superAdminRealtySetup,
    ];
  }

  // 2. Boss / Director / Owner: "Boss. Only overview.. will not do anything.. quick overview.."
  if (code === "boss" || code === "owner" || code === "director") {
    return [bossOverview];
  }

  // 3. Tenant Admin: pre-sales, post-sales, and TruShift attendance.
  if (code === "admin" || code === "administrator") {
    return [
      realtySales,
      realtyPostSales,
      ...(attendanceOn ? [trushiftAttendance] : []),
    ];
  }

  // 3b. Projects Head: only TruShift attendance (all details).
  if (code === "projects_head" || code === "project_head") {
    return [trushiftAttendance];
  }

  // 4. Sales Head: "for sales head..show pre sales, post sales.."
  if (code === "sales_head") {
    return [
      realtySales,
      realtyPostSales,
      ...selfAttendance,
    ];
  }

  // 5. Sales Executive & Pre-Sales: "sales execetive will have access.. pre and post sales.."
  if (
    code === "sales_exec" ||
    code === "sales_executive" ||
    code === "presales" ||
    code === "sales" ||
    isSalesRole(code)
  ) {
    return [
      realtySales,
      realtyPostSales,
      ...selfAttendance,
    ];
  }

  // 6. Channel Partner Portal (hidden from menu)
  if (code === "channel_partner" || code.includes("partner")) {
    return [];
  }

  // 7. CRM / Collections Specialist
  if (code.includes("crm") || code.includes("collection")) {
    return [realtyPostSales, ...selfAttendance];
  }

  // 8. Site Operations & Construction
  if (code === "site_engineer" || code === "site" || code === "sitemgr") {
    return [siteOperations, inventory, contractors, ...selfAttendance];
  }

  // 9. Procurement & Stores
  if (code === "procurement_mgr" || code === "purchase" || code === "store") {
    return [procurement, inventory, masters, ...selfAttendance];
  }

  // 10. Contractors & Billing
  if (code === "contractor_lead" || code === "contractor") {
    return [contractors, siteOperations, ...selfAttendance];
  }

  // 11. General Employee / Field Staff (Attendance & Self-Service only)
  if (code === "employee" || code === "staff") {
    return [...selfAttendance];
  }

  // Default: Fallback to Pre-Sales and Post-Sales + Self Attendance
  return [
    realtySales,
    realtyPostSales,
    ...selfAttendance,
  ];
}
