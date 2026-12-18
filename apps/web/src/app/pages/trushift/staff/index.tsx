import { useCallback, useEffect, useState } from "react";
import { Page } from "@/components/shared/Page";
import { Card, Button, Badge, Select } from "@/components/ui";
import axios from "@/utils/axios";
import {
  MagnifyingGlassIcon,
  UserPlusIcon,
  BuildingOffice2Icon,
  CheckCircleIcon,
  PencilSquareIcon,
  ArrowPathIcon,
  ArrowDownTrayIcon,
  ExclamationTriangleIcon,
  ShieldExclamationIcon,
  Cog6ToothIcon,
  TrashIcon,
  XMarkIcon,
} from "@heroicons/react/24/outline";
import {
  FormModal,
  FormSection,
  FormActions,
  FormInput,
  FormSelect,
} from "../../realty/_shared/FormModal";
import { TablePagination, usePagination } from "../../realty/_shared/TablePagination";

interface AssignedSiteItem {
  userId: number;
  siteId: number;
  siteCode: string;
  siteName: string;
  companyName?: string | null;
}

interface StaffRecord {
  id: number;
  uuid: string;
  username: string;
  fullName: string;
  email: string;
  phone?: string | null;
  status: string;
  profileCompleted: boolean;
  roleCode: string;
  roleName: string;
  assignedSites: AssignedSiteItem[];
  shiftId: number;
  shiftLabel: string;
  attendanceMode?: "shift_wise" | "free" | null;
  effectiveAttendanceMode?: "shift_wise" | "free";
  geofenceEnforced: boolean;
  weeklyOffDays?: number[];
  dailyWageRate: number;
  overtimeHourlyRate: number;
}

const WEEKDAY_OPTIONS = [
  { value: 1, label: "Mon" },
  { value: 2, label: "Tue" },
  { value: 3, label: "Wed" },
  { value: 4, label: "Thu" },
  { value: 5, label: "Fri" },
  { value: 6, label: "Sat" },
  { value: 7, label: "Sun" },
];

function formatWeeklyOffSummary(days?: number[]): string {
  if (!days || days.length === 0) return "None (Admin date-wise)";
  return days
    .slice()
    .sort((a, b) => a - b)
    .map((d) => WEEKDAY_OPTIONS.find((w) => w.value === d)?.label || String(d))
    .join(", ");
}

function toggleWeekdayInList(list: number[], day: number): number[] {
  return list.includes(day)
    ? list.filter((d) => d !== day)
    : [...list, day].sort((a, b) => a - b);
}

interface SiteOption {
  id: number;
  code: string;
  name: string;
  companyName?: string | null;
}

interface ShiftOption {
  id: number;
  code: string;
  name: string;
  startTime: string;
  endTime: string;
}

interface RoleOption {
  id: number;
  code: string;
  name: string;
}

interface AccountDeletionRequestRecord {
  id: number;
  uuid: string;
  userId: number;
  reason?: string | null;
  status: "pending" | "approved" | "rejected";
  createdAt: string;
  userName: string;
  username: string;
  userEmail: string;
  userPhone?: string | null;
  userStatus: string;
  roleName?: string | null;
}

export default function TrushiftStaffPage() {
  const [staffList, setStaffList] = useState<StaffRecord[]>([]);
  const [deletionRequests, setDeletionRequests] = useState<AccountDeletionRequestRecord[]>([]);
  const [processingDeletionId, setProcessingDeletionId] = useState<number | null>(null);
  const [sites, setSites] = useState<SiteOption[]>([]);
  const [shifts, setShifts] = useState<ShiftOption[]>([]);
  const [roles, setRoles] = useState<RoleOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [selectedSiteId, setSelectedSiteId] = useState("all");
  const pagination = usePagination(staffList, 20);
  const { setCurrentPage } = pagination;

  // Policy Modal State
  const [editingStaff, setEditingStaff] = useState<StaffRecord | null>(null);
  const [savingPolicy, setSavingPolicy] = useState(false);
  const [policyForm, setPolicyForm] = useState({
    fullName: "",
    email: "",
    phone: "",
    roleId: "",
    status: "active",
    siteIds: [] as number[],
    shiftId: "",
    attendanceMode: "inherit" as "inherit" | "shift_wise" | "free",
    geofenceEnforced: true,
    weeklyOffDays: [] as number[],
    dailyWageRate: 0,
    overtimeHourlyRate: 0,
  });

  // Onboard Staff Modal State
  const [onboardOpen, setOnboardOpen] = useState(false);
  const [savingOnboard, setSavingOnboard] = useState(false);
  const [onboardError, setOnboardError] = useState<string | null>(null);
  const [onboardForm, setOnboardForm] = useState({
    username: "",
    fullName: "",
    email: "",
    phone: "",
    roleId: "",
    password: "",
    siteIds: [] as number[],
    shiftId: "",
    weeklyOffDays: [] as number[],
    dailyWageRate: 0,
    overtimeHourlyRate: 0,
  });

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params: Record<string, string | number> = {};
      if (selectedSiteId !== "all") params.siteId = Number(selectedSiteId);
      if (search.trim()) params.search = search.trim();

      const [staffRes, sitesRes, shiftsRes, rolesRes, delReqRes] = await Promise.all([
        axios.get("/trushift/staff", { params }),
        axios.get("/masters/sites").catch(() => ({ data: [] })),
        axios.get("/trushift/shifts").catch(() => ({ data: [] })),
        axios.get("/users/roles").catch(() => ({ data: [] })),
        axios.get("/trushift/account-deletion-requests", { params: { status: "pending" } }).catch(() => ({ data: [] })),
      ]);

      const stData = staffRes.data?.data ?? staffRes.data;
      setStaffList(Array.isArray(stData) ? stData : []);

      const siData = sitesRes.data?.data ?? sitesRes.data;
      setSites(Array.isArray(siData) ? siData : []);

      const shData = shiftsRes.data?.data ?? shiftsRes.data;
      setShifts(Array.isArray(shData) ? shData : []);

      const roData = rolesRes.data?.data ?? rolesRes.data;
      setRoles(Array.isArray(roData) ? roData : []);

      const delData = delReqRes.data?.data ?? delReqRes.data;
      setDeletionRequests(Array.isArray(delData) ? delData : []);
    } catch (err: any) {
      setError(err?.message || err?.response?.data?.error?.message || err?.response?.data?.message || "Failed to load staff directory.");
      setStaffList([]);
    } finally {
      setLoading(false);
    }
  }, [selectedSiteId, search]);

  useEffect(() => {
    setCurrentPage(1);
  }, [search, selectedSiteId, setCurrentPage]);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  const handleOpenPolicyModal = (staff: StaffRecord) => {
    setEditingStaff(staff);
    const matchedRole = roles.find(
      (r) => r.code.toLowerCase() === (staff.roleCode || "").toLowerCase(),
    );
    setPolicyForm({
      fullName: staff.fullName || "",
      email: staff.email || "",
      phone: staff.phone || "",
      roleId: matchedRole?.id ? String(matchedRole.id) : "",
      status: staff.status || "active",
      siteIds: staff.assignedSites.map((s) => s.siteId),
      shiftId: staff.shiftId ? String(staff.shiftId) : "",
      attendanceMode:
        staff.attendanceMode === "free" || staff.attendanceMode === "shift_wise"
          ? staff.attendanceMode
          : "inherit",
      geofenceEnforced: Boolean(staff.geofenceEnforced),
      weeklyOffDays: Array.isArray(staff.weeklyOffDays) ? staff.weeklyOffDays : [],
      dailyWageRate: Number(staff.dailyWageRate || 0),
      overtimeHourlyRate: Number(staff.overtimeHourlyRate || 0),
    });
  };

  const handleSavePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStaff) return;
    setSavingPolicy(true);
    try {
      await axios.put(`/trushift/staff/${editingStaff.id}/policy`, {
        fullName: policyForm.fullName.trim() || undefined,
        email: policyForm.email.trim() || undefined,
        phone: policyForm.phone.trim(),
        ...(policyForm.roleId ? { roleId: Number(policyForm.roleId) } : {}),
        status: policyForm.status,
        siteIds: policyForm.siteIds,
        ...(policyForm.shiftId ? { shiftId: Number(policyForm.shiftId) } : {}),
        attendanceMode: policyForm.attendanceMode,
        geofenceEnforced: Boolean(policyForm.geofenceEnforced),
        weeklyOffDays: policyForm.weeklyOffDays,
        dailyWageRate: Number(policyForm.dailyWageRate) || 0,
        overtimeHourlyRate: Number(policyForm.overtimeHourlyRate) || 0,
      });
      setEditingStaff(null);
      await fetchData();
    } catch (err: any) {
      alert(err?.message || err?.response?.data?.error?.message || err?.response?.data?.message || "Failed to update staff attendance policy.");
    } finally {
      setSavingPolicy(false);
    }
  };

  const handleExportCsv = () => {
    const headers = [
      "Sr No",
      "Full Name",
      "Username",
      "Email",
      "Phone",
      "Role",
      "Assigned Sites",
      "Shift",
      "Weekly Off",
      "Geofence",
      "Daily Wage",
      "OT Rate",
      "Status",
    ];
    const escapeCell = (val: unknown) => {
      const s = String(val ?? "");
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const rows = staffList.map((s, idx) => [
      idx + 1,
      s.fullName,
      s.username,
      s.email,
      s.phone || "",
      s.roleName,
      s.assignedSites.map((site) => `${site.siteName} (${site.siteCode})`).join("; "),
      s.shiftLabel,
      formatWeeklyOffSummary(s.weeklyOffDays),
      s.geofenceEnforced ? "Enforced" : "Bypassed",
      s.dailyWageRate,
      s.overtimeHourlyRate,
      s.status,
    ]);
    const csv = [headers, ...rows].map((r) => r.map(escapeCell).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `trushift-staff-directory-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleOpenOnboard = () => {
    setOnboardError(null);
    const defaultRole = roles.find((r) => r.code.toLowerCase() === "employee") || roles[0];
    setOnboardForm({
      username: "",
      fullName: "",
      email: "",
      phone: "",
      roleId: defaultRole?.id ? String(defaultRole.id) : "",
      password: "",
      siteIds: [],
      shiftId: shifts[0]?.id ? String(shifts[0].id) : "",
      weeklyOffDays: [],
      dailyWageRate: 0,
      overtimeHourlyRate: 0,
    });
    setOnboardOpen(true);
  };

  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setOnboardError(null);
    if (!onboardForm.username.trim() || !onboardForm.fullName.trim() || !onboardForm.email.trim() || !onboardForm.roleId) {
      setOnboardError("Username, full name, email, and role are required.");
      return;
    }

    setSavingOnboard(true);
    try {
      const userRes = await axios.post("/users", {
        username: onboardForm.username.trim(),
        fullName: onboardForm.fullName.trim(),
        email: onboardForm.email.trim(),
        ...(onboardForm.phone.trim() ? { phone: onboardForm.phone.trim() } : {}),
        roleId: Number(onboardForm.roleId),
        ...(onboardForm.password.trim() ? { password: onboardForm.password.trim() } : {}),
        status: "active",
        siteIds: onboardForm.siteIds,
      });
      const created = userRes.data?.data ?? userRes.data;
      if (
        created?.id &&
        (onboardForm.shiftId ||
          onboardForm.dailyWageRate > 0 ||
          onboardForm.overtimeHourlyRate > 0 ||
          onboardForm.weeklyOffDays.length > 0)
      ) {
        await axios.put(`/trushift/staff/${created.id}/policy`, {
          siteIds: onboardForm.siteIds,
          ...(onboardForm.shiftId ? { shiftId: Number(onboardForm.shiftId) } : {}),
          geofenceEnforced: true,
          weeklyOffDays: onboardForm.weeklyOffDays,
          dailyWageRate: Number(onboardForm.dailyWageRate) || 0,
          overtimeHourlyRate: Number(onboardForm.overtimeHourlyRate) || 0,
        });
      }
      setOnboardOpen(false);
      await fetchData();
    } catch (err: any) {
      const msg = err?.message || err?.response?.data?.error?.message || err?.response?.data?.message || "Failed to onboard staff member.";
      setOnboardError(Array.isArray(msg) ? msg.join(", ") : msg);
    } finally {
      setSavingOnboard(false);
    }
  };

  const handleDeletionDecision = async (
    req: AccountDeletionRequestRecord,
    decision: "approved" | "rejected",
  ) => {
    const msg =
      decision === "approved"
        ? `Approve permanent account deletion for ${req.userName} (@${req.username})? Their user ID will be permanently deleted.`
        : `Reject deletion request and reactivate ${req.userName} (@${req.username})?`;
    if (!window.confirm(msg)) return;

    setProcessingDeletionId(req.id);
    try {
      await axios.patch(`/trushift/account-deletion-requests/${req.id}/decision`, {
        status: decision,
      });
      await fetchData();
    } catch (err: any) {
      alert(
        err?.message ||
          err?.response?.data?.error?.message ||
          err?.response?.data?.message ||
          "Failed to process account deletion request.",
      );
    } finally {
      setProcessingDeletionId(null);
    }
  };

  return (
    <Page title="Trushift - Staff & Policy Directory">
      <div className="space-y-6 p-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-gray-200 dark:border-gray-800 pb-5">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-100 flex items-center gap-2">
              Staff &amp; Policy Directory
              <Badge className="bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-400">
                {loading ? "Loading..." : `${staffList.length} Staff Members`}
              </Badge>
            </h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Assign project sites, work shifts, geofence enforcement, and wage/overtime rates per employee
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outlined"
              onClick={handleExportCsv}
              disabled={staffList.length === 0}
              className="flex items-center gap-1.5 text-xs"
            >
              <ArrowDownTrayIcon className="w-4 h-4" />
              Export CSV
            </Button>
            <Button
              variant="outlined"
              onClick={() => void fetchData()}
              className="flex items-center gap-1.5 text-xs"
            >
              <ArrowPathIcon className="w-4 h-4" />
              Refresh
            </Button>
            <Button
              onClick={handleOpenOnboard}
              className="bg-indigo-600 hover:bg-indigo-700 text-white flex items-center gap-1.5 text-xs"
            >
              <UserPlusIcon className="w-4 h-4" />
              Onboard New Staff
            </Button>
          </div>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between">
            <div className="flex items-center gap-2 font-medium">
              <ExclamationTriangleIcon className="w-4 h-4" />
              <span>{error}</span>
            </div>
            <Button variant="outlined" onClick={() => void fetchData()} className="text-xs">
              Retry
            </Button>
          </div>
        )}

        {/* Pending Account Deletion Requests */}
        {deletionRequests.length > 0 && (
          <Card className="p-4 border border-rose-200 dark:border-rose-900 bg-rose-50/40 dark:bg-rose-950/20 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <TrashIcon className="w-5 h-5 text-rose-600" />
                <h2 className="text-sm font-bold text-rose-950 dark:text-rose-200">
                  Account Deletion Requests ({deletionRequests.length})
                </h2>
              </div>
              <span className="text-[11px] text-rose-700 dark:text-rose-300 font-medium">
                Accounts are deactivated until you approve or reject
              </span>
            </div>

            <div className="divide-y divide-rose-200/70 dark:divide-rose-900/50">
              {deletionRequests.map((req) => (
                <div
                  key={req.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                >
                  <div className="space-y-0.5 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-gray-900 dark:text-gray-100">
                        {req.userName}
                      </span>
                      <span className="font-mono text-[11px] text-gray-500">
                        @{req.username}
                      </span>
                      <Badge className="bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                        {req.userStatus === "inactive" ? "Deactivated" : req.userStatus}
                      </Badge>
                    </div>
                    <div className="text-[11px] text-gray-600 dark:text-gray-400">
                      {req.userEmail} • {req.userPhone || "No phone"} •{" "}
                      {new Date(req.createdAt).toLocaleString()}
                    </div>
                    {req.reason && (
                      <div className="text-[11px] text-gray-700 dark:text-gray-300 italic">
                        Reason: {req.reason}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      variant="outlined"
                      disabled={processingDeletionId === req.id}
                      onClick={() => void handleDeletionDecision(req, "rejected")}
                      className="text-xs inline-flex items-center gap-1"
                    >
                      <XMarkIcon className="w-3.5 h-3.5" /> Reject &amp; Reactivate
                    </Button>
                    <Button
                      disabled={processingDeletionId === req.id}
                      onClick={() => void handleDeletionDecision(req, "approved")}
                      className="bg-rose-600 hover:bg-rose-700 text-white text-xs inline-flex items-center gap-1"
                    >
                      <TrashIcon className="w-3.5 h-3.5" /> Approve &amp; Delete ID
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        )}

        {/* Search & Filter Bar */}
        <Card className="p-4 border border-gray-200 dark:border-gray-800 shadow-sm flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-1 max-w-md">
            <div className="relative w-full">
              <MagnifyingGlassIcon className="w-4 h-4 absolute left-3 top-2.5 text-gray-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name, username, or email..."
                className="w-full pl-9 pr-4 py-1.5 text-xs rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <BuildingOffice2Icon className="w-5 h-5 text-gray-400" />
            <Select
              value={selectedSiteId}
              onChange={(e) => setSelectedSiteId(e.target.value)}
              className="rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 py-1.5 px-3 text-xs text-gray-700 dark:text-gray-300"
            >
              <option value="all">All Assigned Sites</option>
              {sites.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.code})
                </option>
              ))}
            </Select>
          </div>
        </Card>

        {/* Staff Table */}
        <Card className="border border-gray-200 dark:border-gray-800 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-gray-600 dark:text-gray-400">
              <thead className="bg-gray-50 dark:bg-gray-800 text-gray-700 dark:text-gray-300 font-semibold uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4">Staff Member</th>
                  <th className="py-3 px-4">Contact</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Assigned Sites</th>
                  <th className="py-3 px-4">Shift &amp; Wages</th>
                  <th className="py-3 px-4">GPS Policy</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Policy</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-gray-400">
                      Loading staff directory...
                    </td>
                  </tr>
                ) : staffList.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-gray-400">
                      No staff members match the current filter.
                    </td>
                  </tr>
                ) : (
                  pagination.paginatedItems.map((staff) => (
                    <tr key={staff.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-gray-900 dark:text-gray-100">
                          {staff.fullName}
                        </div>
                        <div className="text-[11px] text-gray-500 font-mono">
                          @{staff.username}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div>{staff.email}</div>
                        <div className="text-[11px] text-gray-500">{staff.phone || "—"}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-gray-800 dark:text-gray-200">
                          {staff.roleName}
                        </div>
                        <div className="text-[10px] font-mono text-gray-400">{staff.roleCode}</div>
                      </td>
                      <td className="py-3 px-4">
                        {staff.assignedSites.length === 0 ? (
                          <span className="text-[11px] text-amber-600 italic">No sites assigned</span>
                        ) : (
                          <div className="flex flex-wrap gap-1 max-w-[220px]">
                            {staff.assignedSites.map((s) => (
                              <span
                                key={s.siteId}
                                className="px-1.5 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 font-mono text-[10px] font-semibold"
                                title={s.companyName ? `${s.siteName} (${s.companyName})` : s.siteName}
                              >
                                {s.siteName}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-gray-800 dark:text-gray-200">
                          {staff.shiftLabel}
                        </div>
                        <div className="text-[11px] text-gray-500 font-mono">
                          Wage ₹{Number(staff.dailyWageRate || 0)}/day • OT ₹{Number(staff.overtimeHourlyRate || 0)}/hr
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-1">
                          <span
                            className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold ${staff.weeklyOffDays && staff.weeklyOffDays.length > 0
                                ? "bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
                                : "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400"
                              }`}
                          >
                            WO: {formatWeeklyOffSummary(staff.weeklyOffDays)}
                          </span>
                          {staff.effectiveAttendanceMode === "free" && (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-purple-50 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300">
                              Free (Hours-based)
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        {staff.geofenceEnforced ? (
                          <span className="inline-flex items-center gap-1 text-emerald-600 font-medium text-xs">
                            <CheckCircleIcon className="w-4 h-4" />
                            Strict Geofence
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-amber-600 font-medium text-xs">
                            <ShieldExclamationIcon className="w-4 h-4" />
                            Flexible GPS
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <Badge
                          className={
                            staff.status === "active"
                              ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-400"
                              : "bg-gray-200 text-gray-700"
                          }
                        >
                          {staff.status}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <Button
                          variant="flat"
                          onClick={() => handleOpenPolicyModal(staff)}
                          className="text-indigo-600 hover:text-indigo-800 text-xs inline-flex items-center gap-1"
                        >
                          <PencilSquareIcon className="w-4 h-4" /> Edit
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          {!loading && staffList.length > 0 && <TablePagination pagination={pagination} />}
        </Card>

        {/* Edit Staff Site & Policy Modal */}
        {editingStaff && (
          <FormModal
            title={`Attendance Policy & Sites: ${editingStaff.fullName}`}
            subtitle={`@${editingStaff.username} • ${editingStaff.roleName}`}
            icon={<Cog6ToothIcon className="w-5 h-5" />}
            onClose={() => setEditingStaff(null)}
            maxWidth="lg"
          >
            <form onSubmit={handleSavePolicy} className="space-y-4">
              <FormSection label="Staff Profile & Role">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <FormInput
                    label="Full Name"
                    value={policyForm.fullName}
                    onChange={(e) => setPolicyForm((prev) => ({ ...prev, fullName: e.target.value }))}
                    required
                  />
                  <FormInput
                    label="Phone"
                    value={policyForm.phone}
                    onChange={(e) => setPolicyForm((prev) => ({ ...prev, phone: e.target.value }))}
                  />
                  <FormInput
                    label="Email"
                    type="email"
                    value={policyForm.email}
                    onChange={(e) => setPolicyForm((prev) => ({ ...prev, email: e.target.value }))}
                    required
                  />
                  <FormSelect
                    label="Operational Role"
                    value={policyForm.roleId}
                    onChange={(e) => setPolicyForm((prev) => ({ ...prev, roleId: e.target.value }))}
                  >
                    <option value="">Select Role</option>
                    {roles
                      .filter(
                        (r) =>
                          !["super_admin", "boss", "owner", "admin", "administrator"].includes(
                            (r.code || "").toLowerCase().trim(),
                          ),
                      )
                      .map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))}
                  </FormSelect>
                  <FormSelect
                    label="Status"
                    value={policyForm.status}
                    onChange={(e) => setPolicyForm((prev) => ({ ...prev, status: e.target.value }))}
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </FormSelect>
                </div>
              </FormSection>

              <FormSection label="Assigned Project Sites">
                <div className="max-h-40 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {sites.map((site) => {
                    const checked = policyForm.siteIds.includes(site.id);
                    return (
                      <label
                        key={site.id}
                        className={`flex items-start gap-2 p-2.5 rounded-lg border text-xs cursor-pointer ${checked
                            ? "bg-indigo-50/70 dark:bg-indigo-950/40 border-indigo-300 dark:border-indigo-800 text-indigo-950 dark:text-indigo-100"
                            : "bg-white dark:bg-dark-800 border-gray-200 dark:border-dark-600"
                          }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setPolicyForm((prev) => ({
                              ...prev,
                              siteIds: checked
                                ? prev.siteIds.filter((id) => id !== site.id)
                                : [...prev.siteIds, site.id],
                            }))
                          }
                          className="mt-0.5 rounded border-gray-300 text-indigo-600"
                        />
                        <div>
                          <div className="font-semibold">{site.name}</div>
                          <div className="text-[10px] font-mono text-gray-400">{site.code}</div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </FormSection>

              <FormSection label="Shift, Geofence & Wage Rates">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <FormSelect
                    label="Assigned Work Shift"
                    value={policyForm.shiftId}
                    onChange={(e) => setPolicyForm((prev) => ({ ...prev, shiftId: e.target.value }))}
                  >
                    <option value="">Default Organization Shift</option>
                    {shifts.map((sh) => (
                      <option key={sh.id} value={sh.id}>
                        {sh.name} ({sh.startTime} - {sh.endTime})
                      </option>
                    ))}
                  </FormSelect>
                  <FormSelect
                    label="Attendance Evaluation Mode"
                    value={policyForm.attendanceMode}
                    onChange={(e) =>
                      setPolicyForm((prev) => ({
                        ...prev,
                        attendanceMode: e.target.value as "inherit" | "shift_wise" | "free",
                      }))
                    }
                  >
                    <option value="inherit">Inherit from Shift</option>
                    <option value="shift_wise">Shift-wise (Fixed Start Time &amp; Grace)</option>
                    <option value="free">Free / Hours-based (Completed Hours = Present)</option>
                  </FormSelect>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <FormInput
                    label="Daily Wage Rate (₹)"
                    type="number"
                    min={0}
                    step="0.01"
                    value={policyForm.dailyWageRate}
                    onChange={(e) =>
                      setPolicyForm((prev) => ({ ...prev, dailyWageRate: Number(e.target.value) }))
                    }
                  />
                  <FormInput
                    label="Overtime Hourly Rate (₹)"
                    type="number"
                    min={0}
                    step="0.01"
                    value={policyForm.overtimeHourlyRate}
                    onChange={(e) =>
                      setPolicyForm((prev) => ({
                        ...prev,
                        overtimeHourlyRate: Number(e.target.value),
                      }))
                    }
                  />
                </div>

                <div className="rounded-xl border border-gray-200 dark:border-dark-600 p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="text-xs font-semibold text-gray-800 dark:text-gray-100">
                      Recurring Week Off Days (Admin Controlled)
                    </div>
                    <button
                      type="button"
                      onClick={() => setPolicyForm((prev) => ({ ...prev, weeklyOffDays: [] }))}
                      className="text-[11px] font-medium text-indigo-600 hover:text-indigo-800"
                    >
                      Clear (No Auto WO)
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {WEEKDAY_OPTIONS.map((w) => {
                      const active = policyForm.weeklyOffDays.includes(w.value);
                      return (
                        <button
                          key={w.value}
                          type="button"
                          onClick={() =>
                            setPolicyForm((prev) => ({
                              ...prev,
                              weeklyOffDays: toggleWeekdayInList(prev.weeklyOffDays, w.value),
                            }))
                          }
                          className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition ${active
                              ? "bg-indigo-600 text-white border-indigo-600"
                              : "bg-white dark:bg-dark-800 text-gray-700 dark:text-gray-300 border-gray-300 dark:border-dark-600 hover:bg-gray-50"
                            }`}
                        >
                          {w.label}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[11px] text-gray-500">
                    Leave empty for no automatic Week Off. You can also set date-specific WOs on Monthly Muster Roll.
                  </p>
                </div>

                <label className="flex items-start gap-2.5 p-3 rounded-xl border border-gray-200 dark:border-dark-600 bg-gray-50/70 dark:bg-dark-800/60 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={policyForm.geofenceEnforced}
                    onChange={(e) =>
                      setPolicyForm((prev) => ({ ...prev, geofenceEnforced: e.target.checked }))
                    }
                    className="mt-0.5 rounded border-gray-300 text-indigo-600"
                  />
                  <div className="text-xs">
                    <div className="font-semibold text-gray-800 dark:text-gray-100">
                      Enforce Strict Site Geofence
                    </div>
                    <div className="text-[11px] text-gray-500">
                      Require staff to be physically inside site radius (or hold an approved override)
                    </div>
                  </div>
                </label>
              </FormSection>

              <FormActions>
                <Button
                  type="button"
                  variant="outlined"
                  color="neutral"
                  onClick={() => setEditingStaff(null)}
                  disabled={savingPolicy}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="filled" color="primary" disabled={savingPolicy}>
                  {savingPolicy ? "Saving..." : "Save Staff Policy"}
                </Button>
              </FormActions>
            </form>
          </FormModal>
        )}

        {/* Onboard New Staff Modal */}
        {onboardOpen && (
          <FormModal
            title="Onboard New Staff Member"
            subtitle="Create employee login credentials and map assigned project sites & shift"
            icon={<UserPlusIcon className="w-5 h-5" />}
            onClose={() => setOnboardOpen(false)}
            maxWidth="lg"
          >
            <form onSubmit={handleCreateStaff} className="space-y-4">
              {onboardError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 text-xs text-rose-700 dark:text-rose-300">
                  {onboardError}
                </div>
              )}

              <FormSection label="Account & Identity">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <FormInput
                    label="Full Name"
                    required
                    placeholder="e.g. Suresh Patil"
                    value={onboardForm.fullName}
                    onChange={(e) => setOnboardForm((p) => ({ ...p, fullName: e.target.value }))}
                  />
                  <FormInput
                    label="Username"
                    required
                    placeholder="e.g. suresh_site"
                    value={onboardForm.username}
                    onChange={(e) => setOnboardForm((p) => ({ ...p, username: e.target.value }))}
                  />
                  <FormInput
                    label="Email"
                    type="email"
                    required
                    placeholder="suresh@company.com"
                    value={onboardForm.email}
                    onChange={(e) => setOnboardForm((p) => ({ ...p, email: e.target.value }))}
                  />
                  <FormInput
                    label="Phone"
                    type="tel"
                    placeholder="+91 98200 12345"
                    value={onboardForm.phone}
                    onChange={(e) => setOnboardForm((p) => ({ ...p, phone: e.target.value }))}
                  />
                  <FormSelect
                    label="Operational Role"
                    required
                    value={onboardForm.roleId}
                    onChange={(e) => setOnboardForm((p) => ({ ...p, roleId: e.target.value }))}
                  >
                    <option value="">Select Role</option>
                    {roles.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} ({r.code})
                      </option>
                    ))}
                  </FormSelect>
                  <FormInput
                    label="Initial Password (optional)"
                    type="password"
                    placeholder="Default: username123"
                    value={onboardForm.password}
                    onChange={(e) => setOnboardForm((p) => ({ ...p, password: e.target.value }))}
                  />
                </div>
              </FormSection>

              <FormSection label="Sites, Shift & Wages">
                <div className="max-h-32 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {sites.map((site) => {
                    const checked = onboardForm.siteIds.includes(site.id);
                    return (
                      <label
                        key={site.id}
                        className="flex items-center gap-2 p-2 rounded-lg border border-gray-200 dark:border-dark-600 text-xs cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setOnboardForm((prev) => ({
                              ...prev,
                              siteIds: checked
                                ? prev.siteIds.filter((id) => id !== site.id)
                                : [...prev.siteIds, site.id],
                            }))
                          }
                          className="rounded border-gray-300 text-indigo-600"
                        />
                        <span className="truncate font-medium">
                          {site.name} ({site.code})
                        </span>
                      </label>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <FormSelect
                    label="Shift"
                    value={onboardForm.shiftId}
                    onChange={(e) => setOnboardForm((p) => ({ ...p, shiftId: e.target.value }))}
                  >
                    <option value="">Default Shift</option>
                    {shifts.map((sh) => (
                      <option key={sh.id} value={sh.id}>
                        {sh.name}
                      </option>
                    ))}
                  </FormSelect>
                  <FormInput
                    label="Daily Wage (₹)"
                    type="number"
                    min={0}
                    value={onboardForm.dailyWageRate}
                    onChange={(e) =>
                      setOnboardForm((p) => ({ ...p, dailyWageRate: Number(e.target.value) }))
                    }
                  />
                  <FormInput
                    label="OT Rate (₹/hr)"
                    type="number"
                    min={0}
                    value={onboardForm.overtimeHourlyRate}
                    onChange={(e) =>
                      setOnboardForm((p) => ({ ...p, overtimeHourlyRate: Number(e.target.value) }))
                    }
                  />
                </div>

                <div className="rounded-xl border border-gray-200 dark:border-dark-600 p-2.5 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-gray-700 dark:text-gray-200">
                      Recurring Week Off (Optional — Admin Decided)
                    </span>
                    <button
                      type="button"
                      onClick={() => setOnboardForm((p) => ({ ...p, weeklyOffDays: [] }))}
                      className="text-[11px] text-indigo-600 hover:underline"
                    >
                      None
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {WEEKDAY_OPTIONS.map((w) => {
                      const active = onboardForm.weeklyOffDays.includes(w.value);
                      return (
                        <button
                          key={w.value}
                          type="button"
                          onClick={() =>
                            setOnboardForm((p) => ({
                              ...p,
                              weeklyOffDays: toggleWeekdayInList(p.weeklyOffDays, w.value),
                            }))
                          }
                          className={`px-2 py-0.5 rounded text-[11px] font-semibold border ${active
                              ? "bg-indigo-600 text-white border-indigo-600"
                              : "bg-white dark:bg-dark-800 text-gray-600 dark:text-gray-300 border-gray-300 dark:border-dark-600"
                            }`}
                        >
                          {w.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </FormSection>

              <FormActions>
                <Button
                  type="button"
                  variant="outlined"
                  color="neutral"
                  onClick={() => setOnboardOpen(false)}
                  disabled={savingOnboard}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="filled" color="primary" disabled={savingOnboard}>
                  {savingOnboard ? "Onboarding..." : "Create Staff Account"}
                </Button>
              </FormActions>
            </form>
          </FormModal>
        )}
      </div>
    </Page>
  );
}
