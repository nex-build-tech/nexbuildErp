import { useState, useEffect, useMemo, useCallback } from "react";
import { Page } from "@/components/shared/Page";
import { Card, Button, Select } from "@/components/ui";
import axios from "@/utils/axios";
import { useAuthContext } from "@/app/contexts/auth/context";
import { getRoleCode } from "@/app/navigation";
import {
  UserGroupIcon,
  PlusIcon,
  PencilSquareIcon,
  TrashIcon,
  MagnifyingGlassIcon,
  ShieldCheckIcon,
  CheckCircleIcon,
  XCircleIcon,
  EnvelopeIcon,
  PhoneIcon,
  UserCircleIcon,
  FunnelIcon,
  ArrowDownTrayIcon,
} from "@heroicons/react/24/outline";
import {
  FormModal,
  FormSection,
  FormActions,
  FormInput,
  FormSelect,
} from "../../realty/_shared/FormModal";

export interface UserItem {
  id: number;
  uuid: string;
  username: string;
  fullName: string;
  email: string;
  phone: string | null;
  status: "active" | "inactive" | "locked";
  avatarUrl: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  role: {
    id: number;
    code: string;
    name: string;
    isSystem: boolean;
  };
  tenant: {
    id: number;
    name: string;
    slug: string;
    primaryColor?: string | null;
  } | null;
  assignedSites?: Array<{
    id?: number;
    siteId?: number;
    code?: string;
    siteCode?: string;
    name?: string;
    siteName?: string;
    companyName?: string | null;
  }>;
  profileCompleted?: boolean;
  canManage: boolean;
}

export interface SiteOption {
  id: number;
  code: string;
  name: string;
  companyName?: string | null;
}

export interface RoleOption {
  id: number;
  name: string;
  code: string;
  description?: string;
}

export interface TenantOption {
  id: number;
  name: string;
  slug: string;
  status: string;
  primaryColor?: string | null;
}

export interface TenantQuota {
  tenantId: number | null;
  tenantName: string;
  tenantSlug?: string;
  plan: string;
  maxUsers: number;
  activeUsers: number;
  inactiveUsers: number;
  lockedUsers: number;
  totalUsers: number;
  remainingSeats: number;
  isLimitReached: boolean;
}

export default function UsersManagementPage() {
  const { user: currentUser, tenant: currentTenant } = useAuthContext();
  const currentRoleCode = getRoleCode(currentUser?.role);
  const isSuperAdmin = currentRoleCode === "super_admin";
  const isAdmin = currentRoleCode === "admin" || currentRoleCode === "boss" || isSuperAdmin;

  // Data state
  const [usersList, setUsersList] = useState<UserItem[]>([]);
  const [assignableRoles, setAssignableRoles] = useState<RoleOption[]>([]);
  const [sitesList, setSitesList] = useState<SiteOption[]>([]);
  const [tenantsList, setTenantsList] = useState<TenantOption[]>([]);
  const [quota, setQuota] = useState<TenantQuota | null>(null);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState("");
  const [selectedTenantId, setSelectedTenantId] = useState<string>("all");
  const [selectedRoleId, setSelectedRoleId] = useState<string>("all");
  const [selectedStatus, setSelectedStatus] = useState<string>("all");

  // Toast
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserItem | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Delete State
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [userToDelete, setUserToDelete] = useState<UserItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Form State
  const [formData, setFormData] = useState({
    username: "",
    fullName: "",
    email: "",
    phone: "",
    roleId: "",
    tenantId: "",
    password: "",
    status: "active" as "active" | "inactive",
    siteIds: [] as number[],
  });

  const showToast = useCallback((type: "success" | "error", text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  }, []);

  // Fetch Users
  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string | number> = {};
      if (isSuperAdmin && selectedTenantId !== "all") {
        params["tenantId"] = selectedTenantId;
      }
      if (selectedRoleId !== "all") {
        params["roleId"] = selectedRoleId;
      }
      if (selectedStatus !== "all") {
        params["status"] = selectedStatus;
      }
      if (search.trim()) {
        params["search"] = search.trim();
      }

      const res = await axios.get("/users", { params });
      const data = res.data?.data || res.data || [];
      setUsersList(Array.isArray(data) ? data : []);
    } catch (err: any) {
      console.error("Failed to load users:", err);
      showToast("error", err?.response?.data?.message || "Failed to load users.");
    } finally {
      setLoading(false);
    }
  }, [isSuperAdmin, selectedTenantId, selectedRoleId, selectedStatus, search, showToast]);

  // Fetch Metadata (Roles, Sites & Tenants)
  const fetchMetadata = useCallback(async () => {
    try {
      const [rolesRes, sitesRes] = await Promise.all([
        axios.get("/users/roles"),
        axios.get("/masters/sites").catch(() => ({ data: [] })),
      ]);
      const rData = rolesRes.data?.data || rolesRes.data || [];
      const rawRoles: RoleOption[] = Array.isArray(rData) ? rData : [];
      const allowedOrder: Array<{ aliases: string[]; label: string }> = [
        { aliases: ["super_admin"], label: "Super Admin" },
        { aliases: ["boss", "owner"], label: "Boss / Owner" },
        { aliases: ["admin"], label: "Admin" },
        { aliases: ["projects_head", "project_head"], label: "Projects Head" },
        { aliases: ["sales_head"], label: "Sales Head" },
        { aliases: ["sales_exec", "sales_executive"], label: "Sales Executive" },
        { aliases: ["site_engineer", "sitemgr"], label: "Site Engineer" },
        { aliases: ["staff_on_site", "site_staff", "employee"], label: "Staff on Site" },
      ];
      const dedupedRoles: RoleOption[] = [];
      for (const slot of allowedOrder) {
        const match =
          rawRoles.find((r) => slot.aliases.includes((r.code || "").toLowerCase().trim())) ||
          rawRoles.find((r) => (r.name || "").toLowerCase().trim() === slot.label.toLowerCase());
        if (match && !dedupedRoles.some((d) => d.id === match.id)) {
          dedupedRoles.push({ ...match, name: slot.label });
        }
      }
      setAssignableRoles(dedupedRoles);

      const sData = sitesRes.data?.data || sitesRes.data || [];
      setSitesList(Array.isArray(sData) ? sData : []);

      if (isSuperAdmin) {
        const tenantsRes = await axios.get("/users/tenants");
        const tData = tenantsRes.data?.data || tenantsRes.data || [];
        setTenantsList(Array.isArray(tData) ? tData : []);
      }
    } catch (err) {
      console.error("Failed to load user metadata:", err);
    }
  }, [isSuperAdmin]);

  // Fetch Tenant Quota & Plan Info
  const fetchQuota = useCallback(async (tId?: string) => {
    try {
      const params: Record<string, string | number> = {};
      if (tId && tId !== "all") {
        params["tenantId"] = tId;
      }
      const res = await axios.get("/users/quota", { params });
      setQuota(res.data?.data || res.data);
    } catch (err) {
      console.error("Failed to load tenant seat quota:", err);
    }
  }, []);

  useEffect(() => {
    if (isAdmin) {
      fetchMetadata();
      fetchUsers();
      fetchQuota(selectedTenantId);
    }
  }, [isAdmin, fetchMetadata, fetchUsers, fetchQuota, selectedTenantId]);

  const handleExportUsers = () => {
    if (usersList.length === 0) {
      showToast("error", "No users to export.");
      return;
    }
    const headers = [
      "ID",
      "Full Name",
      "Username",
      "Email",
      "Phone",
      "Role",
      "Role Code",
      "Organization",
      "Assigned Sites",
      "Status",
      "Last Login",
      "Created At",
    ];
    const escapeCsv = (val: unknown) => {
      const s = String(val ?? "");
      return `"${s.replace(/"/g, '""')}"`;
    };
    const rows = usersList.map((u) => [
      u.id,
      u.fullName,
      u.username,
      u.email,
      u.phone || "",
      u.role?.name || "",
      u.role?.code || "",
      u.tenant?.name || "",
      (u.assignedSites || []).map((s) => `${s.name ?? s.siteName ?? ""} (${s.code ?? s.siteCode ?? ""})`).join("; "),
      u.status,
      u.lastLoginAt ? new Date(u.lastLoginAt).toISOString() : "",
      u.createdAt ? new Date(u.createdAt).toISOString() : "",
    ]);
    const csvContent = [headers.map(escapeCsv).join(","), ...rows.map((r) => r.map(escapeCsv).join(","))].join("\r\n");
    const blob = new Blob(["\uFEFF" + csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `users-export-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast("success", `Exported ${usersList.length} user(s) to CSV.`);
  };

  // Open Add Modal
  const handleOpenAdd = () => {
    if (quota?.isLimitReached) {
      showToast(
        "error",
        `Active login seat limit reached (${quota.activeUsers}/${quota.maxUsers} seats). Please upgrade your tenant tier in Super Admin or deactivate inactive users.`
      );
      return;
    }
    setEditingUser(null);
    setFormError(null);
    setFormData({
      username: "",
      fullName: "",
      email: "",
      phone: "",
      roleId: assignableRoles[0]?.id ? String(assignableRoles[0].id) : "",
      tenantId: tenantsList[0]?.id ? String(tenantsList[0].id) : "",
      password: "",
      status: "active",
      siteIds: [],
    });
    setModalOpen(true);
  };

  // Open Edit Modal
  const handleOpenEdit = (user: UserItem) => {
    setEditingUser(user);
    setFormError(null);
    setFormData({
      username: user.username,
      fullName: user.fullName,
      email: user.email,
      phone: user.phone || "",
      roleId: String(user.role.id),
      tenantId: user.tenant ? String(user.tenant.id) : "",
      password: "",
      status: user.status === "inactive" ? "inactive" : "active",
      siteIds: Array.from(
        new Set(
          (user.assignedSites || [])
            .map((s) => Number(s.id ?? s.siteId))
            .filter((id) => Number.isInteger(id) && id > 0),
        ),
      ),
    });
    setModalOpen(true);
  };

  // Submit Add / Edit
  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!formData.fullName.trim() || !formData.email.trim() || !formData.roleId) {
      setFormError("Please fill in all required fields (Name, Email, Role).");
      return;
    }

    if (!editingUser && !formData.username.trim()) {
      setFormError("Username is required for new users.");
      return;
    }

    setSaving(true);
    try {
      const cleanSiteIds = Array.from(
        new Set(
          (formData.siteIds || [])
            .map(Number)
            .filter((id) => Number.isInteger(id) && id > 0),
        ),
      );

      if (editingUser) {
        // Update user
        const payload: Record<string, any> = {
          fullName: formData.fullName.trim(),
          email: formData.email.trim(),
          roleId: Number(formData.roleId),
          status: formData.status,
          siteIds: cleanSiteIds,
        };
        if (formData.phone.trim()) {
          payload.phone = formData.phone.trim();
        }
        if (formData.password.trim()) {
          payload.password = formData.password.trim();
        }

        await axios.patch(`/users/${editingUser.id}`, payload);
        showToast("success", `User ${editingUser.username} updated successfully.`);
      } else {
        // Create user
        const payload: Record<string, any> = {
          username: formData.username.trim(),
          fullName: formData.fullName.trim(),
          email: formData.email.trim(),
          roleId: Number(formData.roleId),
          status: formData.status,
          siteIds: cleanSiteIds,
        };
        if (formData.phone.trim()) {
          payload.phone = formData.phone.trim();
        }
        if (formData.password.trim()) {
          payload.password = formData.password.trim();
        }
        if (isSuperAdmin && formData.tenantId) {
          payload.tenantId = Number(formData.tenantId);
        }

        await axios.post("/users", payload);
        showToast("success", `User ${formData.username} created successfully.`);
      }

      setModalOpen(false);
      fetchUsers();
      fetchQuota(selectedTenantId);
    } catch (err: any) {
      const msg = err?.response?.data?.message || err?.message || "Failed to save user.";
      setFormError(Array.isArray(msg) ? msg.join(", ") : msg);
    } finally {
      setSaving(false);
    }
  };

  // Open Delete Confirm
  const handleOpenDelete = (user: UserItem) => {
    setUserToDelete(user);
    setDeleteConfirmOpen(true);
  };

  // Execute Delete
  const handleConfirmDelete = async () => {
    if (!userToDelete) return;
    setDeleting(true);
    try {
      await axios.delete(`/users/${userToDelete.id}`);
      showToast("success", `User ${userToDelete.username} deleted.`);
      setDeleteConfirmOpen(false);
      setUserToDelete(null);
      fetchUsers();
      fetchQuota(selectedTenantId);
    } catch (err: any) {
      const msg = err?.response?.data?.message || "Failed to delete user.";
      showToast("error", Array.isArray(msg) ? msg.join(", ") : msg);
    } finally {
      setDeleting(false);
    }
  };

  // Summary counts
  const stats = useMemo(() => {
    const total = usersList.length;
    const active = usersList.filter((u) => u.status === "active").length;
    const inactive = total - active;
    return { total, active, inactive };
  }, [usersList]);

  if (!isAdmin) {
    return (
      <Page title="Users & Access Directory">
        <div className="flex flex-col items-center justify-center min-h-[60vh] text-center p-6">
          <div className="size-16 rounded-2xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 flex items-center justify-center mb-4">
            <ShieldCheckIcon className="size-8" />
          </div>
          <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100">
            Access Restricted
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-2 max-w-md">
            Only Platform Super Administrators and Tenant Administrators have permission to manage team members.
          </p>
        </div>
      </Page>
    );
  }

  return (
    <Page
      title={isSuperAdmin ? "SaaS Platform Users Directory" : "Tenant Team & Users"}
    >
      <div className="space-y-6">
        {/* Toast alert */}
        {toast && (
          <div
            className={`fixed top-4 right-4 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-xl text-sm font-medium border ${
              toast.type === "success"
                ? "bg-emerald-50 dark:bg-emerald-950/80 border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-200"
                : "bg-red-50 dark:bg-red-950/80 border-red-300 dark:border-red-700 text-red-800 dark:text-red-200"
            }`}
          >
            {toast.type === "success" ? (
              <CheckCircleIcon className="size-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <XCircleIcon className="size-5 shrink-0 text-red-600 dark:text-red-400" />
            )}
            <span>{toast.text}</span>
          </div>
        )}

        {/* ── Header Row ── */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <div className="size-10 rounded-xl bg-primary-100 dark:bg-primary-950/50 text-primary-600 dark:text-primary-400 flex items-center justify-center">
                <UserGroupIcon className="size-6" />
              </div>
              <div>
                <h1 className="text-xl font-black text-slate-900 dark:text-white tracking-tight">
                  {isSuperAdmin ? "SaaS Platform Users Directory" : "Team & User Accounts"}
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {isSuperAdmin
                    ? "Manage all user accounts across organizations with tenant-specific controls"
                    : `Manage operational staff and lower roles in ${currentTenant?.name || "your organization"}`}
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Button
              variant="outlined"
              onClick={handleExportUsers}
              className="flex items-center gap-2 shadow-xs font-semibold text-xs"
            >
              <ArrowDownTrayIcon className="size-4" />
              <span>Export Users</span>
            </Button>
            <Button
              variant="filled"
              color="primary"
              onClick={handleOpenAdd}
              className="flex items-center gap-2 shadow-sm font-semibold text-xs"
            >
              <PlusIcon className="size-4" />
              <span>{isSuperAdmin ? "Add New User" : "Add Team Member"}</span>
            </Button>
          </div>
        </div>

        {/* ── Admin Scoped Notice (Only for Admin, not Super Admin) ── */}
        {!isSuperAdmin && (
          <div className="rounded-xl border border-blue-200 dark:border-blue-900/40 bg-blue-50/70 dark:bg-blue-950/20 p-3.5 flex items-start gap-3">
            <ShieldCheckIcon className="size-5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
            <div className="text-xs text-blue-900 dark:text-blue-200">
              <span className="font-bold">Team &amp; Field Staff Administration: </span>
              Create accounts across Site Operations, Engineering, Sales, Pre-Sales, CRM, Store, Purchase, Accounts, and custom tenant roles, and map users to project sites for TruShift GPS attendance.
              Super Admin, Administrator, and Boss accounts remain protected.
            </div>
          </div>
        )}

        {/* ── Quota Reached Warning Banner ── */}
        {quota?.isLimitReached && (
          <div className="rounded-2xl border border-rose-300 dark:border-rose-900/50 bg-rose-50/80 dark:bg-rose-950/30 p-4 flex items-start gap-3 shadow-xs animate-fade-in">
            <XCircleIcon className="size-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
            <div className="text-xs text-rose-900 dark:text-rose-200 flex-1">
              <p className="font-bold text-sm">
                Maximum User Login Limit Reached ({quota.activeUsers} of {quota.maxUsers} seats used)
              </p>
              <p className="mt-0.5 text-rose-700 dark:text-rose-300">
                Organization <strong>{quota.tenantName}</strong> is on the <strong>{quota.plan.toUpperCase()}</strong> tier and has allocated all {quota.maxUsers} active user logins.
                To allow additional users to log in, please upgrade the tenant tier in Super Admin or deactivate inactive staff accounts.
              </p>
            </div>
          </div>
        )}

        {/* ── Stats Summary Bar ── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="p-4 border border-slate-200/80 dark:border-dark-700 bg-white dark:bg-dark-800">
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">Total Visible Users</div>
            <div className="text-2xl font-black text-slate-900 dark:text-white mt-1">{stats.total}</div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              {isSuperAdmin ? "Across all tenants" : "Operational staff"}
            </div>
          </Card>

          <Card className="p-4 border border-slate-200/80 dark:border-dark-700 bg-white dark:bg-dark-800">
            <div className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">Active Accounts</div>
            <div className="text-2xl font-black text-emerald-700 dark:text-emerald-300 mt-1">{stats.active}</div>
            <div className="text-[11px] text-slate-400 mt-0.5">Enabled for ERP access</div>
          </Card>

          <Card className="p-4 border border-slate-200/80 dark:border-dark-700 bg-white dark:bg-dark-800">
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">Inactive / Suspended</div>
            <div className="text-2xl font-black text-slate-700 dark:text-slate-300 mt-1">{stats.inactive}</div>
            <div className="text-[11px] text-slate-400 mt-0.5">Revoked access</div>
          </Card>

          {/* Tenant Tier & Seat Quota Card */}
          <Card className="p-4 border border-slate-200/80 dark:border-dark-700 bg-white dark:bg-dark-800 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-primary-600 dark:text-primary-400">
                  {quota?.tenantName || currentTenant?.name || "Organization"}
                </span>
                <span className="px-1.5 py-0.5 rounded text-[10px] font-bold uppercase bg-primary-50 text-primary-700 border border-primary-200 dark:bg-primary-950/60 dark:text-primary-300">
                  {quota?.plan || "ENTERPRISE"} Tier
                </span>
              </div>
              <div className="flex items-baseline gap-1.5 mt-1">
                <span className="text-2xl font-black text-slate-900 dark:text-white">
                  {quota?.activeUsers ?? stats.active}
                </span>
                <span className="text-xs text-slate-400 font-semibold">
                  / {quota?.maxUsers ?? 25} Seats Allowed
                </span>
              </div>
            </div>
            <div className="mt-2 space-y-1">
              <div className="w-full bg-slate-100 dark:bg-dark-700 h-2 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    (quota?.activeUsers ?? 0) >= (quota?.maxUsers ?? 25)
                      ? "bg-rose-500"
                      : ((quota?.activeUsers ?? 0) / (quota?.maxUsers ?? 25)) > 0.8
                      ? "bg-amber-500"
                      : "bg-emerald-500"
                  }`}
                  style={{
                    width: `${Math.min(100, Math.round(((quota?.activeUsers ?? 0) / (quota?.maxUsers ?? 25)) * 100))}%`
                  }}
                />
              </div>
              <div className="flex items-center justify-between text-[10px] text-slate-400 font-medium">
                <span className={quota?.isLimitReached ? "text-rose-500 font-bold" : ""}>
                  {quota?.isLimitReached ? "Seat Limit Full" : `${quota?.remainingSeats ?? 0} seats available`}
                </span>
                <span>{Math.min(100, Math.round(((quota?.activeUsers ?? 0) / (quota?.maxUsers ?? 25)) * 100))}% Used</span>
              </div>
            </div>
          </Card>
        </div>

        {/* ── Filter Bar ── */}
        <Card className="p-4 border border-slate-200/80 dark:border-dark-700 bg-white dark:bg-dark-800 space-y-3">
          <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
            {/* Search Input */}
            <div className="relative flex-1">
              <MagnifyingGlassIcon className="size-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder="Search by name, username, email, or role..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-4 py-2 text-xs rounded-xl border border-slate-200 dark:border-dark-600 bg-slate-50 dark:bg-dark-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
              />
            </div>

            {/* Tenant Filter (Super Admin only) */}
            {isSuperAdmin && (
              <div className="w-full sm:w-56 shrink-0">
                <Select
                  value={selectedTenantId}
                  onChange={(e) => setSelectedTenantId(e.target.value)}
                  className="w-full py-2 px-3 text-xs rounded-xl border border-slate-200 dark:border-dark-600 bg-slate-50 dark:bg-dark-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                >
                  <option value="all">🏢 All Organizations / Tenants</option>
                  {tenantsList.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.slug})
                    </option>
                  ))}
                </Select>
              </div>
            )}

            {/* Role Filter */}
            <div className="w-full sm:w-48 shrink-0">
              <Select
                value={selectedRoleId}
                onChange={(e) => setSelectedRoleId(e.target.value)}
                className="w-full py-2 px-3 text-xs rounded-xl border border-slate-200 dark:border-dark-600 bg-slate-50 dark:bg-dark-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500/20"
              >
                <option value="all">🎭 All Assigned Roles</option>
                {assignableRoles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </Select>
            </div>

            {/* Status Filter */}
            <div className="w-full sm:w-36 shrink-0">
              <Select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                className="w-full py-2 px-3 text-xs rounded-xl border border-slate-200 dark:border-dark-600 bg-slate-50 dark:bg-dark-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500/20"
              >
                <option value="all">⚡ All Statuses</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </Select>
            </div>

            <Button
              variant="outlined"
              color="neutral"
              onClick={fetchUsers}
              className="text-xs shrink-0 flex items-center justify-center gap-1.5 py-2 px-3"
            >
              <FunnelIcon className="size-3.5" />
              <span>Apply Filters</span>
            </Button>
          </div>
        </Card>

        {/* ── Users Table ── */}
        <Card className="border border-slate-200/80 dark:border-dark-700 bg-white dark:bg-dark-800 overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-dark-700 bg-slate-50/75 dark:bg-dark-900/60 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider text-[11px]">
                  <th className="py-3 px-4">User / Team Member</th>
                  {isSuperAdmin && <th className="py-3 px-4">Organization / Tenant</th>}
                  <th className="py-3 px-4">Assigned Role</th>
                  <th className="py-3 px-4">Assigned Sites</th>
                  <th className="py-3 px-4">Contact</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4">Created Date</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-dark-700 text-slate-700 dark:text-slate-200">
                {loading ? (
                  <tr>
                    <td colSpan={isSuperAdmin ? 8 : 7} className="py-12 text-center text-slate-400">
                      <div className="flex items-center justify-center gap-2">
                        <span className="size-5 border-2 border-primary-500 border-t-transparent rounded-full animate-spin" />
                        <span>Loading team directory...</span>
                      </div>
                    </td>
                  </tr>
                ) : usersList.length === 0 ? (
                  <tr>
                    <td colSpan={isSuperAdmin ? 8 : 7} className="py-12 text-center text-slate-400">
                      <UserCircleIcon className="size-10 mx-auto text-slate-300 dark:text-dark-600 mb-2" />
                      <p className="font-semibold text-slate-600 dark:text-slate-300">No users found</p>
                      <p className="text-[11px] text-slate-400 mt-1">Try clearing filters or adding a new team member.</p>
                    </td>
                  </tr>
                ) : (
                  usersList.map((u) => {
                    const initials = u.fullName
                      .split(" ")
                      .map((p) => p[0])
                      .slice(0, 2)
                      .join("")
                      .toUpperCase() || u.username.slice(0, 2).toUpperCase();

                    return (
                      <tr
                        key={u.id}
                        className="hover:bg-slate-50/50 dark:hover:bg-dark-750/50 transition-colors"
                      >
                        {/* User Identity */}
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            <div className="size-9 rounded-xl bg-primary-100 dark:bg-primary-950/70 text-primary-700 dark:text-primary-300 font-bold flex items-center justify-center text-xs shrink-0 border border-primary-200/50">
                              {initials}
                            </div>
                            <div className="min-w-0">
                              <div className="font-bold text-slate-900 dark:text-white truncate">
                                {u.fullName}
                              </div>
                              <div className="text-[11px] text-slate-400 font-mono flex items-center gap-1.5 mt-0.5">
                                <span>@{u.username}</span>
                                {currentUser?.username === u.username && (
                                  <span className="px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-200 text-[10px] font-bold">
                                    You
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Tenant Column (Super Admin only) */}
                        {isSuperAdmin && (
                          <td className="py-3 px-4">
                            {u.tenant ? (
                              <div className="flex items-center gap-1.5">
                                <span
                                  className="size-2 rounded-full shrink-0"
                                  style={{ backgroundColor: u.tenant.primaryColor || "#c5a04e" }}
                                />
                                <span className="font-semibold text-slate-800 dark:text-slate-200">
                                  {u.tenant.name}
                                </span>
                                <span className="text-[10px] text-slate-400 font-mono">
                                  ({u.tenant.slug})
                                </span>
                              </div>
                            ) : (
                              <span className="text-slate-400 italic">Global Platform</span>
                            )}
                          </td>
                        )}

                        {/* Role Column */}
                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold border ${
                              u.role.code === "super_admin"
                                ? "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800"
                                : u.role.code === "boss"
                                ? "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800"
                                : u.role.code === "admin"
                                ? "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800"
                                : "bg-slate-100 text-slate-700 border-slate-200 dark:bg-dark-700 dark:text-slate-300 dark:border-dark-600"
                            }`}
                          >
                            <span>{u.role.name}</span>
                          </span>
                        </td>

                        {/* Assigned Sites Column */}
                        <td className="py-3 px-4">
                          {u.assignedSites && u.assignedSites.length > 0 ? (
                            <div className="flex flex-wrap gap-1 max-w-[200px]">
                              {u.assignedSites.slice(0, 2).map((s, idx) => (
                                <span
                                  key={s.id ?? s.siteId ?? idx}
                                  title={s.name ?? s.siteName}
                                  className="px-1.5 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200/70 dark:border-indigo-900 font-mono text-[10px] font-semibold"
                                >
                                  {s.code ?? s.siteCode}
                                </span>
                              ))}
                              {u.assignedSites.length > 2 && (
                                <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-dark-700 text-slate-600 dark:text-slate-300 text-[10px] font-semibold">
                                  +{u.assignedSites.length - 2}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-[11px] text-slate-400 italic">No sites mapped</span>
                          )}
                        </td>

                        {/* Contact */}
                        <td className="py-3 px-4">
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                              <EnvelopeIcon className="size-3.5 text-slate-400 shrink-0" />
                              <a href={`mailto:${u.email}`} className="hover:underline">
                                {u.email}
                              </a>
                            </div>
                            {u.phone && (
                              <div className="flex items-center gap-1.5 text-slate-400 font-mono text-[11px]">
                                <PhoneIcon className="size-3 text-slate-400 shrink-0" />
                                <span>{u.phone}</span>
                              </div>
                            )}
                          </div>
                        </td>

                        {/* Status */}
                        <td className="py-3 px-4 text-center">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              u.status === "active"
                                ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                                : "bg-slate-200 text-slate-700 dark:bg-dark-700 dark:text-slate-400"
                            }`}
                          >
                            <span
                              className={`size-1.5 rounded-full ${
                                u.status === "active" ? "bg-emerald-500 animate-pulse" : "bg-slate-400"
                              }`}
                            />
                            <span className="capitalize">{u.status}</span>
                          </span>
                        </td>

                        {/* Created Date */}
                        <td className="py-3 px-4 text-slate-400 text-[11px]">
                          {new Date(u.createdAt).toLocaleDateString("en-IN", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          })}
                        </td>

                        {/* Actions */}
                        <td className="py-3 px-4 text-right">
                          {u.canManage ? (
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                title="Edit user"
                                onClick={() => handleOpenEdit(u)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-primary-600 hover:bg-slate-100 dark:hover:bg-dark-700 transition-colors"
                              >
                                <PencilSquareIcon className="size-4" />
                              </button>
                              {currentUser?.username !== u.username && (
                                <button
                                  type="button"
                                  title="Delete user"
                                  onClick={() => handleOpenDelete(u)}
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                                >
                                  <TrashIcon className="size-4" />
                                </button>
                              )}
                            </div>
                          ) : (
                            <span className="text-[11px] text-slate-400 italic">Protected</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </Card>

        {/* ── Add / Edit Modal ── */}
        {modalOpen && (
          <FormModal
            title={editingUser ? `Edit User: ${editingUser.fullName}` : isSuperAdmin ? "Add Platform User" : "Add Team Member"}
            subtitle={
              editingUser
                ? `Update details and role assignment for @${editingUser.username}`
                : isSuperAdmin
                ? "Create a user account for any tenant"
                : `Create an operational team member in ${currentTenant?.name || "your organization"}`
            }
            icon={<UserGroupIcon className="size-5" />}
            onClose={() => setModalOpen(false)}
            maxWidth="lg"
          >
            <form onSubmit={handleSubmitForm} className="space-y-4">
              {formError && (
                <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-600 dark:text-red-300 font-medium">
                  {formError}
                </div>
              )}

              {/* Organization Section (Super Admin only) */}
              {isSuperAdmin && !editingUser && (
                <FormSection label="Target Organization">
                  <FormSelect
                    label="Organization / Tenant"
                    required
                    value={formData.tenantId}
                    onChange={(e) => setFormData((prev) => ({ ...prev, tenantId: e.target.value }))}
                  >
                    <option value="">Select Tenant</option>
                    {tenantsList.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.slug})
                      </option>
                    ))}
                  </FormSelect>
                </FormSection>
              )}

              {/* Account Credentials */}
              <FormSection label="Identity & Contact">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <FormInput
                    label="Full Name"
                    required
                    placeholder="e.g. Anand Kulkarni"
                    value={formData.fullName}
                    onChange={(e) => setFormData((prev) => ({ ...prev, fullName: e.target.value }))}
                  />

                  <FormInput
                    label="Username"
                    required={!editingUser}
                    disabled={Boolean(editingUser)}
                    placeholder="e.g. anand_k"
                    value={formData.username}
                    onChange={(e) => setFormData((prev) => ({ ...prev, username: e.target.value }))}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <FormInput
                    label="Work Email"
                    type="email"
                    required
                    placeholder="anand@company.com"
                    value={formData.email}
                    onChange={(e) => setFormData((prev) => ({ ...prev, email: e.target.value }))}
                  />

                  <FormInput
                    label="Mobile Phone"
                    type="tel"
                    placeholder="+91 98200 12345"
                    value={formData.phone}
                    onChange={(e) => setFormData((prev) => ({ ...prev, phone: e.target.value }))}
                  />
                </div>
              </FormSection>

              {/* Role & Status */}
              <FormSection label="Role & Access Scope">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <FormSelect
                      label="Assigned Role"
                      required
                      value={formData.roleId}
                      onChange={(e) => setFormData((prev) => ({ ...prev, roleId: e.target.value }))}
                    >
                      <option value="">Select Operational Role</option>
                      {assignableRoles.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name} ({r.code})
                        </option>
                      ))}
                    </FormSelect>
                    <p className="text-[11px] text-slate-400 mt-1">
                      {isSuperAdmin
                        ? "Super Admin can assign any system or tenant role."
                        : "Admin can assign any operational or custom tenant role."}
                    </p>
                  </div>

                  <FormSelect
                    label="Account Status"
                    required
                    value={formData.status}
                    onChange={(e) => setFormData((prev) => ({ ...prev, status: e.target.value as "active" | "inactive" }))}
                  >
                    <option value="active">Active (Access Enabled)</option>
                    <option value="inactive">Inactive (Access Suspended)</option>
                  </FormSelect>
                </div>

                {/* Project Site Assignments for TruShift Attendance */}
                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Assigned Project Sites (TruShift GPS Check-in)
                    </label>
                    <span className="text-[11px] text-slate-400">
                      {formData.siteIds.length} selected
                    </span>
                  </div>
                  {sitesList.length === 0 ? (
                    <div className="p-2.5 rounded-xl border border-dashed border-slate-200 dark:border-dark-600 text-[11px] text-slate-400">
                      No active sites available in this workspace yet.
                    </div>
                  ) : (
                    <div className="max-h-36 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2 p-2.5 rounded-xl border border-slate-200 dark:border-dark-600 bg-slate-50/50 dark:bg-dark-900/40">
                      {sitesList.map((site) => {
                        const checked = formData.siteIds.includes(site.id);
                        return (
                          <label
                            key={site.id}
                            className={`flex items-start gap-2 p-2 rounded-lg border text-xs cursor-pointer transition ${
                              checked
                                ? "bg-primary-50/70 dark:bg-primary-950/40 border-primary-300 dark:border-primary-800 text-primary-900 dark:text-primary-100"
                                : "bg-white dark:bg-dark-800 border-slate-200 dark:border-dark-700 text-slate-700 dark:text-slate-300"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setFormData((prev) => ({
                                  ...prev,
                                  siteIds: checked
                                    ? prev.siteIds.filter((id) => id !== site.id)
                                    : [...prev.siteIds, site.id],
                                }))
                              }
                              className="mt-0.5 rounded border-slate-300 text-primary-600 focus:ring-primary-500"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="font-semibold truncate">{site.name}</div>
                              <div className="font-mono text-[10px] text-slate-400 truncate">
                                {site.code}{site.companyName ? ` • ${site.companyName}` : ""}
                              </div>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>

                <FormInput
                  label={editingUser ? "Reset Password (Leave blank to keep unchanged)" : "Password (Optional - defaults to username123)"}
                  type="password"
                  placeholder={editingUser ? "Enter new password" : "Default: username123"}
                  value={formData.password}
                  onChange={(e) => setFormData((prev) => ({ ...prev, password: e.target.value }))}
                />
              </FormSection>

              <FormActions>
                <Button
                  type="button"
                  variant="outlined"
                  color="neutral"
                  onClick={() => setModalOpen(false)}
                  disabled={saving}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="filled"
                  color="primary"
                  disabled={saving}
                >
                  {saving ? "Saving..." : editingUser ? "Save Changes" : "Create Account"}
                </Button>
              </FormActions>
            </form>
          </FormModal>
        )}

        {/* ── Delete Confirmation Dialog ── */}
        {deleteConfirmOpen && userToDelete && (
          <FormModal
            title="Confirm Deletion"
            subtitle={`Revoke access and delete user @${userToDelete.username}`}
            icon={<TrashIcon className="size-5 text-red-500" />}
            onClose={() => setDeleteConfirmOpen(false)}
            maxWidth="sm"
          >
            <div className="space-y-4">
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Are you sure you want to remove <strong>{userToDelete.fullName}</strong> (@{userToDelete.username})?
                This user will no longer be able to log in to the ERP platform.
              </p>

              <FormActions>
                <Button
                  type="button"
                  variant="outlined"
                  color="neutral"
                  onClick={() => setDeleteConfirmOpen(false)}
                  disabled={deleting}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="filled"
                  color="error"
                  onClick={handleConfirmDelete}
                  disabled={deleting}
                >
                  {deleting ? "Deleting..." : "Delete User"}
                </Button>
              </FormActions>
            </div>
          </FormModal>
        )}
      </div>
    </Page>
  );
}
