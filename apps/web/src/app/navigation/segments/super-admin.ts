import { baseNavigationObj } from "../baseNavigation";
import { NavigationTree } from "@/@types/navigation";

export const superAdmin: NavigationTree = {
  ...baseNavigationObj["superAdmin"],
  type: "root",
  childs: [
    {
      id: "superAdmin.tenants",
      path: "/super-admin/tenants",
      type: "item",
      title: "Tenants & Subscription Tiers",
      transKey: "nav.superAdmin.tenants",
      icon: "superAdmin.tenants",
    },
    {
      id: "superAdmin.users",
      path: "/super-admin/users",
      type: "item",
      title: "All Users & Login Quotas",
      transKey: "nav.superAdmin.users",
      icon: "superAdmin.tenants",
    },
    {
      id: "superAdmin.demoRequests",
      path: "/super-admin/demo-requests",
      type: "item",
      title: "Demo Requests",
      icon: "superAdmin.tenants",
    },
    {
      id: "superAdmin.roles",
      path: "/masters/roles",
      type: "item",
      title: "Roles & Permissions",
      transKey: "nav.superAdmin.roles",
      icon: "settings",
    },
    {
      id: "superAdmin.reports",
      path: "/dashboards/reports",
      type: "item",
      title: "Platform Analytics",
      transKey: "nav.superAdmin.reports",
      icon: "superAdmin.reports",
    },
    {
      id: "superAdmin.security",
      path: "/settings/security",
      type: "item",
      title: "Global Security & 2FA",
      transKey: "nav.superAdmin.security",
      icon: "superAdmin.security",
    },
    {
      id: "superAdmin.salesMasters",
      path: "/realty/setup/masters",
      type: "item",
      title: "Sales Masters",
      transKey: "nav.superAdmin.salesMasters",
      icon: "superAdmin.salesMasters",
    },
    {
      id: "superAdmin.documentation",
      path: "/super-admin/documentation",
      type: "item",
      title: "ERP Documentation",
      transKey: "nav.superAdmin.documentation",
      icon: "superAdmin.reports",
    },
  ],
};
