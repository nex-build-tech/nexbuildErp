import { useCallback, useEffect, useState } from "react";
import { Page } from "@/components/shared/Page";
import { Card, Button, Badge, Select } from "@/components/ui";
import { useAuthContext } from "@/app/contexts/auth/context";
import axios from "@/utils/axios";
import {
  ArrowDownTrayIcon,
  CalendarDaysIcon,
  BuildingOffice2Icon,
  LockClosedIcon,
  LockOpenIcon,
  ArrowPathIcon,
  ExclamationTriangleIcon,
  CheckIcon,
  XMarkIcon,
  ClockIcon,
  MapPinIcon,
  PencilSquareIcon,
  UserGroupIcon,
} from "@heroicons/react/24/outline";
import {
  FormModal,
  FormSection,
  FormActions,
  FormInput,
  FormTextarea,
} from "../../realty/_shared/FormModal";

const ISO_WEEKDAY_LABELS = [
  { value: 1, label: "Mon" },
  { value: 2, label: "Tue" },
  { value: 3, label: "Wed" },
  { value: 4, label: "Thu" },
  { value: 5, label: "Fri" },
  { value: 6, label: "Sat" },
  { value: 7, label: "Sun" },
];

function getIsoWeekday(monthKey: string, day: number): number {
  const [y, m] = monthKey.split("-").map(Number);
  const dt = new Date(Date.UTC(y || 2026, (m || 1) - 1, day));
  const jsDay = dt.getUTCDay();
  return jsDay === 0 ? 7 : jsDay;
}

function getWeekdayShort(monthKey: string, day: number): string {
  const iso = getIsoWeekday(monthKey, day);
  return ISO_WEEKDAY_LABELS.find((w) => w.value === iso)?.label || "";
}

function formatRecurringWoBadge(days?: number[]): string {
  if (!days || days.length === 0) return "None";
  return days
    .slice()
    .sort((a, b) => a - b)
    .map((d) => ISO_WEEKDAY_LABELS.find((w) => w.value === d)?.label || String(d))
    .join(", ");
}

interface WeekOffOverrideItem {
  date: string;
  overrideType: "wo" | "working";
  note?: string | null;
}

interface MusterRow {
  userId: number;
  empCode: string;
  name: string;
  role: string;
  site: string;
  dailyWageRate: number;
  overtimeHourlyRate: number;
  weeklyOffDays?: number[];
  weekOffOverrides?: WeekOffOverrideItem[];
  p: number;
  hd: number;
  a: number;
  l: number;
  wo: number;
  h: number;
  overtimeHrs: number;
  payableDays: number;
  lateCount: number;
  totalWorkHrs: number;
  attendance: string[];
}

interface SiteOption {
  id: number;
  code: string;
  name: string;
}

interface RegularizationRecord {
  id: number;
  uuid: string;
  userId: number;
  staffName: string;
  username: string;
  siteId: number;
  siteName: string;
  attendanceDate: string;
  requestedInTime?: string | null;
  requestedOutTime?: string | null;
  reason: string;
  status: "pending" | "approved" | "rejected";
  reviewerNote?: string | null;
  createdAt: string;
}

interface OverrideRecord {
  id: number;
  uuid: string;
  userId: number;
  staffName: string;
  siteId: number;
  siteName: string;
  punchType: string;
  distanceMeters: string | number;
  reason: string;
  status: "pending" | "approved" | "rejected" | "used";
  validUntil?: string | null;
  reviewerNote?: string | null;
  createdAt: string;
}

export default function TrushiftMusterRollPage() {
  const { user } = useAuthContext();
  const userRoleCode = (
    typeof user?.role === "string" ? user.role : user?.role?.code || ""
  ).toLowerCase();
  const canManageWeekOffs =
    ["super_admin", "admin", "boss"].includes(userRoleCode) ||
    Boolean(user?.permissions?.includes("trushift.staff.manage"));
  const canLockOrUnlock =
    ["super_admin", "admin", "boss"].includes(userRoleCode) ||
    Boolean(user?.permissions?.includes("trushift.muster.lock"));

  const defaultMonth = new Date().toISOString().slice(0, 7);
  const [activeTab, setActiveTab] = useState<"register" | "approvals">("register");
  const [selectedMonth, setSelectedMonth] = useState(defaultMonth);
  const [selectedSiteId, setSelectedSiteId] = useState("all");

  const [sites, setSites] = useState<SiteOption[]>([]);
  const [daysInMonth, setDaysInMonth] = useState(30);
  const [isLocked, setIsLocked] = useState(false);
  const [lockInfo, setLockInfo] = useState<{
    id?: number;
    siteId?: number;
    notes?: string | null;
    lockedAt?: string;
  } | null>(null);
  const [rows, setRows] = useState<MusterRow[]>([]);
  const [regularizations, setRegularizations] = useState<RegularizationRecord[]>([]);
  const [overrides, setOverrides] = useState<OverrideRecord[]>([]);

  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Admin Week Off Management State
  const [quickWoMode, setQuickWoMode] = useState(false);
  const [savingCellKey, setSavingCellKey] = useState<string | null>(null);
  const [woModalOpen, setWoModalOpen] = useState(false);
  const [woTab, setWoTab] = useState<"dates" | "recurring">("dates");
  const [woSelectedUserIds, setWoSelectedUserIds] = useState<number[]>([]);
  const [woSelectedDates, setWoSelectedDates] = useState<string[]>([]);
  const [woDateMode, setWoDateMode] = useState<"wo" | "working" | "clear">("wo");
  const [woDateNote, setWoDateNote] = useState("");
  const [woRecurringDays, setWoRecurringDays] = useState<number[]>([]);
  const [savingWoModal, setSavingWoModal] = useState(false);

  // Lock Modal
  const [lockOpen, setLockOpen] = useState(false);
  const [lockNotes, setLockNotes] = useState("");
  const [locking, setLocking] = useState(false);

  // Approval Decision Modal
  const [decisionTarget, setDecisionTarget] = useState<{
    kind: "regularization" | "override";
    id: number;
    staffName: string;
    subtitle: string;
    decision: "approved" | "rejected";
  } | null>(null);
  const [reviewerNote, setReviewerNote] = useState("");
  const [submittingDecision, setSubmittingDecision] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const musterParams: Record<string, string | number> = { month: selectedMonth };
      if (selectedSiteId !== "all") musterParams.siteId = Number(selectedSiteId);

      const [sitesRes, musterRes, regRes, ovRes] = await Promise.all([
        axios.get("/masters/sites").catch(() => ({ data: [] })),
        axios.get("/trushift/muster-roll", { params: musterParams }),
        axios.get("/trushift/regularizations").catch(() => ({ data: [] })),
        axios.get("/trushift/override-requests").catch(() => ({ data: [] })),
      ]);

      const sData = sitesRes.data?.data ?? sitesRes.data;
      setSites(Array.isArray(sData) ? sData : []);

      const mData = musterRes.data?.data ?? musterRes.data;
      setDaysInMonth(Number(mData?.daysInMonth) || 30);
      setIsLocked(Boolean(mData?.isLocked));
      setLockInfo(mData?.lockInfo || null);
      setRows(Array.isArray(mData?.rows) ? mData.rows : []);

      const rData = regRes.data?.data ?? regRes.data;
      setRegularizations(Array.isArray(rData) ? rData : []);

      const oData = ovRes.data?.data ?? ovRes.data;
      setOverrides(Array.isArray(oData) ? oData : []);
    } catch (err: any) {
      setError(err?.message || err?.response?.data?.error?.message || err?.response?.data?.message || "Failed to load muster roll register.");
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [selectedMonth, selectedSiteId]);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const params: Record<string, string | number> = { month: selectedMonth };
      if (selectedSiteId !== "all") params.siteId = Number(selectedSiteId);
      const res = await axios.get("/trushift/muster-roll/export", {
        params,
        responseType: "blob",
      });
      const url = URL.createObjectURL(res.data);
      const link = document.createElement("a");
      link.href = url;
      link.download = `trushift-muster-roll-${selectedMonth}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      alert(err?.message || err?.response?.data?.error?.message || err?.response?.data?.message || "Failed to export muster roll CSV.");
    } finally {
      setExporting(false);
    }
  };

  const handleConfirmToggleLock = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocking(true);
    try {
      const targetSiteId = isLocked
        ? lockInfo?.siteId ?? (selectedSiteId !== "all" ? Number(selectedSiteId) : 0)
        : selectedSiteId !== "all"
          ? Number(selectedSiteId)
          : undefined;
      const endpoint = isLocked ? "/trushift/muster-roll/unlock" : "/trushift/muster-roll/lock";
      await axios.post(endpoint, {
        monthKey: selectedMonth,
        ...(targetSiteId !== undefined ? { siteId: targetSiteId } : {}),
        ...(lockNotes.trim() ? { notes: lockNotes.trim() } : {}),
      });
      setLockOpen(false);
      setLockNotes("");
      await fetchData();
    } catch (err: any) {
      alert(
        err?.message ||
          err?.response?.data?.error?.message ||
          err?.response?.data?.message ||
          `Failed to ${isLocked ? "unlock" : "lock"} muster roll period.`,
      );
    } finally {
      setLocking(false);
    }
  };

  const handleConfirmDecision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!decisionTarget) return;
    setSubmittingDecision(true);
    try {
      const endpoint =
        decisionTarget.kind === "regularization"
          ? `/trushift/regularizations/${decisionTarget.id}/decision`
          : `/trushift/override-requests/${decisionTarget.id}/decision`;
      await axios.patch(endpoint, {
        status: decisionTarget.decision,
        ...(reviewerNote.trim() ? { reviewerNote: reviewerNote.trim() } : {}),
      });
      setDecisionTarget(null);
      setReviewerNote("");
      await fetchData();
    } catch (err: any) {
      alert(err?.message || err?.response?.data?.error?.message || err?.response?.data?.message || "Failed to submit approval decision.");
    } finally {
      setSubmittingDecision(false);
    }
  };

  const handleOpenWoModal = (prefillRow?: MusterRow, prefillDate?: string) => {
    if (!canManageWeekOffs) return;
    if (prefillRow) {
      setWoSelectedUserIds([prefillRow.userId]);
      setWoRecurringDays(Array.isArray(prefillRow.weeklyOffDays) ? prefillRow.weeklyOffDays : []);
    } else {
      setWoSelectedUserIds(rows.length === 1 ? [rows[0].userId] : []);
      setWoRecurringDays([]);
    }
    setWoTab("dates");
    setWoSelectedDates(prefillDate ? [prefillDate] : []);
    setWoDateMode("wo");
    setWoDateNote("");
    setWoModalOpen(true);
  };

  const handleQuickCellClick = async (row: MusterRow, day: number, val: string) => {
    if (!canManageWeekOffs || !quickWoMode || isLocked || savingCellKey) return;
    const isEligible = val === "WO" || val === "-" || val === "A";
    if (!isEligible) return;

    const dateKey = `${selectedMonth}-${String(day).padStart(2, "0")}`;
    const cellKey = `${row.userId}:${dateKey}`;
    setSavingCellKey(cellKey);
    try {
      await axios.put("/trushift/week-offs", {
        userId: row.userId,
        dates: [dateKey],
        mode: val === "WO" ? "working" : "wo",
      });
      await fetchData();
    } catch (err: any) {
      alert(
        err?.response?.data?.error?.message ||
          err?.response?.data?.message ||
          err?.message ||
          "Failed to update Week Off for date.",
      );
    } finally {
      setSavingCellKey(null);
    }
  };

  const handleSaveWoModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageWeekOffs) return;
    if (woSelectedUserIds.length === 0) {
      alert("Select at least one staff member.");
      return;
    }
    if (woTab === "dates") {
      if (isLocked) {
        alert("This muster period is locked for payroll.");
        return;
      }
      if (woSelectedDates.length === 0) {
        alert("Select at least one date on the calendar.");
        return;
      }
    }

    setSavingWoModal(true);
    try {
      if (woTab === "dates") {
        await axios.put("/trushift/week-offs", {
          userIds: woSelectedUserIds,
          dates: woSelectedDates,
          mode: woDateMode,
          ...(woDateNote.trim() ? { note: woDateNote.trim() } : {}),
        });
      } else {
        await axios.put("/trushift/staff/week-offs/bulk", {
          userIds: woSelectedUserIds,
          weeklyOffDays: woRecurringDays,
        });
      }
      setWoModalOpen(false);
      await fetchData();
    } catch (err: any) {
      alert(
        err?.response?.data?.error?.message ||
          err?.response?.data?.message ||
          err?.message ||
          "Failed to update staff Week Off assignment.",
      );
    } finally {
      setSavingWoModal(false);
    }
  };

  const getCellColor = (val: string) => {
    switch (val) {
      case "P":
        return "bg-emerald-50 text-emerald-700 font-bold dark:bg-emerald-950/40 dark:text-emerald-400";
      case "LT":
        return "bg-amber-50 text-amber-700 font-bold dark:bg-amber-950/40 dark:text-amber-300";
      case "A":
        return "bg-rose-50 text-rose-700 font-bold dark:bg-rose-950/40 dark:text-rose-400";
      case "HD":
        return "bg-orange-50 text-orange-700 font-bold dark:bg-orange-950/40 dark:text-orange-300";
      case "L":
        return "bg-blue-50 text-blue-700 font-bold dark:bg-blue-950/40 dark:text-blue-400";
      case "H":
        return "bg-purple-50 text-purple-700 font-bold dark:bg-purple-950/40 dark:text-purple-300";
      case "WO":
        return "bg-gray-100 text-gray-500 font-medium dark:bg-gray-800 dark:text-gray-400";
      default:
        return "bg-white dark:bg-gray-900 text-gray-400";
    }
  };

  const dayHeaders = Array.from({ length: daysInMonth }, (_, i) => i + 1);
  const pendingApprovalsCount =
    regularizations.filter((r) => r.status === "pending").length +
    overrides.filter((o) => o.status === "pending").length;

  return (
    <Page title="Trushift - Monthly Muster Roll">
      <div className="space-y-6 p-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-gray-200 dark:border-gray-800 pb-5">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-100 flex items-center gap-2">
              Monthly Muster Roll &amp; Approvals
              <Badge
                className={
                  isLocked
                    ? "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300"
                    : "bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-400"
                }
              >
                {isLocked ? "Period Locked for Payroll" : "Form IV Register"}
              </Badge>
            </h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Statutory daily attendance matrix, regularization &amp; geofence override approvals, and payroll lock
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {canManageWeekOffs && (
              <Button
                variant="outlined"
                disabled={rows.length === 0}
                onClick={() => handleOpenWoModal()}
                className="flex items-center gap-1.5 text-xs border-indigo-300 text-indigo-700 hover:bg-indigo-50 dark:border-indigo-700 dark:text-indigo-300"
              >
                <PencilSquareIcon className="w-4 h-4" />
                Assign Week Offs
              </Button>
            )}
            <Button
              variant="outlined"
              onClick={() => void fetchData()}
              className="flex items-center gap-1.5 text-xs"
            >
              <ArrowPathIcon className="w-4 h-4" />
              Refresh
            </Button>
            {canLockOrUnlock && (
              <Button
                variant="outlined"
                onClick={() => {
                  setLockNotes("");
                  setLockOpen(true);
                }}
                className={`flex items-center gap-1.5 text-xs ${
                  isLocked
                    ? "border-amber-300 text-amber-700 hover:bg-amber-50 dark:border-amber-700 dark:text-amber-300"
                    : ""
                }`}
              >
                {isLocked ? (
                  <>
                    <LockOpenIcon className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                    Unlock Period
                  </>
                ) : (
                  <>
                    <LockClosedIcon className="w-4 h-4 text-gray-500" />
                    Lock Period
                  </>
                )}
              </Button>
            )}
            <Button
              disabled={exporting || rows.length === 0}
              onClick={() => void handleExportCsv()}
              className="bg-indigo-600 hover:bg-indigo-700 text-white flex items-center gap-1.5 text-xs"
            >
              <ArrowDownTrayIcon className="w-4 h-4" />
              {exporting ? "Exporting..." : "Export CSV"}
            </Button>
          </div>
        </div>

        {/* Sub-Tabs */}
        <div className="flex items-center gap-2 border-b border-gray-200 dark:border-gray-800 pb-2">
          <button
            type="button"
            onClick={() => setActiveTab("register")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
              activeTab === "register"
                ? "bg-indigo-600 text-white shadow-xs"
                : "text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800"
            }`}
          >
            Muster Roll Register ({rows.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("approvals")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 ${
              activeTab === "approvals"
                ? "bg-indigo-600 text-white shadow-xs"
                : "text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800"
            }`}
          >
            <span>Regularizations &amp; Geofence Overrides</span>
            {pendingApprovalsCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-amber-500 text-white text-[10px] font-bold">
                {pendingApprovalsCount}
              </span>
            )}
          </button>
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

        {activeTab === "register" ? (
          <>
            {/* Filters and Month Picker */}
            <Card className="p-4 border border-gray-200 dark:border-gray-800 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-2">
                    <CalendarDaysIcon className="w-5 h-5 text-indigo-600" />
                    <input
                      type="month"
                      value={selectedMonth}
                      onChange={(e) => setSelectedMonth(e.target.value)}
                      className="rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 py-1.5 px-3 text-xs font-semibold text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    <BuildingOffice2Icon className="w-5 h-5 text-gray-400" />
                    <Select
                      value={selectedSiteId}
                      onChange={(e) => setSelectedSiteId(e.target.value)}
                      className="rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 py-1.5 px-3 text-xs text-gray-700 dark:text-gray-300"
                    >
                      <option value="all">All Sites</option>
                      {sites.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.code})
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>

                {/* Attendance Code Legend & Quick WO Edit Toggle */}
                <div className="flex flex-wrap items-center justify-end gap-2">
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">P: Present</span>
                    <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-bold">LT: Late</span>
                    <span className="px-2 py-0.5 rounded bg-orange-100 text-orange-800 font-bold">HD: Half Day</span>
                    <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 font-bold">A: Absent</span>
                    <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-800 font-bold">L: Leave</span>
                    <span className="px-2 py-0.5 rounded bg-purple-100 text-purple-800 font-bold">H: Holiday</span>
                    <span className="px-2 py-0.5 rounded bg-gray-200 text-gray-700 font-medium">WO: Week Off</span>
                  </div>
                  {canManageWeekOffs && !isLocked && (
                    <button
                      type="button"
                      onClick={() => setQuickWoMode((prev) => !prev)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition flex items-center gap-1.5 ${
                        quickWoMode
                          ? "bg-indigo-600 text-white border-indigo-600 shadow-xs"
                          : "bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 border-gray-300 dark:border-gray-700 hover:bg-gray-50"
                      }`}
                      title="Toggle click-to-set Week Off directly on attendance cells"
                    >
                      <PencilSquareIcon className="w-3.5 h-3.5" />
                      {quickWoMode ? "Quick Edit WO: ON" : "Quick Edit WO"}
                    </button>
                  )}
                </div>
              </div>
              {quickWoMode && canManageWeekOffs && !isLocked && (
                <div className="mt-3 pt-2.5 border-t border-gray-100 dark:border-gray-800 text-[11px] text-indigo-700 dark:text-indigo-300 flex items-center justify-between gap-2">
                  <span>
                    Quick Week Off Mode active: click any <strong>-</strong>, <strong>A</strong>, or <strong>WO</strong> cell below to toggle Admin-assigned Week Off for that user &amp; date.
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuickWoMode(false)}
                    className="font-semibold underline hover:no-underline shrink-0"
                  >
                    Done
                  </button>
                </div>
              )}
            </Card>

            {/* Muster Roll Table */}
            <Card className="border border-gray-200 dark:border-gray-800 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-center text-xs">
                  <thead className="bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 font-semibold border-b border-gray-200 dark:border-gray-700">
                    <tr>
                      <th className="py-3 px-3 text-left sticky left-0 bg-gray-100 dark:bg-gray-800 z-10 min-w-[160px]">
                        Staff Name &amp; Role
                      </th>
                      <th className="py-3 px-2 text-left min-w-[110px]">Site</th>
                      {dayHeaders.map((day) => {
                        const weekdayShort = getWeekdayShort(selectedMonth, day);
                        const isSundayCol = weekdayShort === "Sun";
                        return (
                          <th
                            key={day}
                            className={`py-1.5 px-1 w-7 min-w-[30px] text-[11px] leading-tight ${
                              isSundayCol ? "text-rose-600 dark:text-rose-400" : ""
                            }`}
                          >
                            <div>{day}</div>
                            <div className="text-[9px] font-normal opacity-75">{weekdayShort}</div>
                          </th>
                        );
                      })}
                      <th className="py-3 px-2 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300">
                        P
                      </th>
                      <th className="py-3 px-2 bg-orange-50 dark:bg-orange-950/40 text-orange-800 dark:text-orange-300">
                        HD
                      </th>
                      <th className="py-3 px-2 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300">
                        A
                      </th>
                      <th className="py-3 px-2 bg-blue-50 dark:bg-blue-950/40 text-blue-800 dark:text-blue-300">
                        L
                      </th>
                      <th className="py-3 px-2 bg-purple-50 dark:bg-purple-950/40 text-purple-800 dark:text-purple-300">
                        H
                      </th>
                      <th className="py-3 px-2 bg-gray-50 dark:bg-gray-800/80">WO</th>
                      <th className="py-3 px-2 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-800 dark:text-indigo-300 font-bold">
                        Payable
                      </th>
                      <th className="py-3 px-2 bg-purple-50 dark:bg-purple-950/40 text-purple-800 dark:text-purple-300">
                        OT Hrs
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 dark:divide-gray-800">
                    {loading ? (
                      <tr>
                        <td colSpan={daysInMonth + 10} className="py-10 text-center text-gray-400">
                          Computing monthly attendance register...
                        </td>
                      </tr>
                    ) : rows.length === 0 ? (
                      <tr>
                        <td colSpan={daysInMonth + 10} className="py-10 text-center text-gray-400">
                          No staff records found for {selectedMonth}.
                        </td>
                      </tr>
                    ) : (
                      rows.map((row) => {
                        const customOverrideCount = row.weekOffOverrides?.length || 0;
                        const overrideByDate = new Map(
                          (row.weekOffOverrides || []).map((o) => [o.date, o]),
                        );
                        return (
                        <tr key={row.userId} className="hover:bg-gray-50/50 dark:hover:bg-gray-800/30">
                          <td className="py-2 px-3 text-left font-semibold text-gray-900 dark:text-gray-100 sticky left-0 bg-white dark:bg-gray-900 z-10 border-r border-gray-100 dark:border-gray-800">
                            <div>{row.name}</div>
                            <div className="text-[10px] text-gray-500 font-normal">
                              {row.empCode} • {row.role}
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] font-normal">
                              <span
                                className={`px-1.5 py-0.2 rounded font-semibold ${
                                  (row.weeklyOffDays?.length || 0) > 0
                                    ? "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300"
                                    : "bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400"
                                }`}
                              >
                                WO: {formatRecurringWoBadge(row.weeklyOffDays)}
                              </span>
                              {customOverrideCount > 0 && (
                                <span className="text-indigo-600 dark:text-indigo-400 font-medium">
                                  +{customOverrideCount} date{customOverrideCount > 1 ? "s" : ""}
                                </span>
                              )}
                              {canManageWeekOffs && (
                                <button
                                  type="button"
                                  onClick={() => handleOpenWoModal(row)}
                                  className="text-indigo-600 hover:underline font-medium"
                                >
                                  Set WO
                                </button>
                              )}
                            </div>
                          </td>
                          <td className="py-2 px-2 text-left text-[11px] text-gray-600 dark:text-gray-400">
                            {row.site}
                          </td>
                          {row.attendance.map((val, idx) => {
                            const dayNum = idx + 1;
                            const dateKey = `${selectedMonth}-${String(dayNum).padStart(2, "0")}`;
                            const cellOverride = overrideByDate.get(dateKey);
                            const cellKey = `${row.userId}:${dateKey}`;
                            const isBusy = savingCellKey === cellKey;
                            const canQuickToggle =
                              canManageWeekOffs &&
                              quickWoMode &&
                              !isLocked &&
                              (val === "WO" || val === "-" || val === "A");
                            const titleText = cellOverride
                              ? `Admin ${cellOverride.overrideType === "wo" ? "Week Off" : "Working Override"}${cellOverride.note ? `: ${cellOverride.note}` : ""}`
                              : canQuickToggle
                                ? `Click to mark ${val === "WO" ? "Working Day" : "Week Off (WO)"}`
                                : undefined;

                            return (
                              <td
                                key={idx}
                                title={titleText}
                                onClick={() =>
                                  canQuickToggle ? void handleQuickCellClick(row, dayNum, val) : undefined
                                }
                                className={`relative py-1 px-0.5 border-r border-gray-100 dark:border-gray-800 text-[10px] ${getCellColor(
                                  val,
                                )} ${
                                  canQuickToggle
                                    ? "cursor-pointer hover:ring-2 hover:ring-inset hover:ring-indigo-500 transition"
                                    : ""
                                } ${isBusy ? "opacity-40" : ""}`}
                              >
                                {isBusy ? "…" : val}
                                {cellOverride && (
                                  <span
                                    className={`absolute top-0.5 right-0.5 w-1 h-1 rounded-full ${
                                      cellOverride.overrideType === "wo"
                                        ? "bg-indigo-600"
                                        : "bg-amber-500"
                                    }`}
                                  />
                                )}
                              </td>
                            );
                          })}
                          <td className="py-2 px-2 font-bold text-emerald-600 bg-emerald-50/50">{row.p}</td>
                          <td className="py-2 px-2 font-bold text-orange-600 bg-orange-50/50">{row.hd}</td>
                          <td className="py-2 px-2 font-bold text-rose-600 bg-rose-50/50">{row.a}</td>
                          <td className="py-2 px-2 font-bold text-blue-600 bg-blue-50/50">{row.l}</td>
                          <td className="py-2 px-2 font-bold text-purple-600 bg-purple-50/50">{row.h}</td>
                          <td className="py-2 px-2 text-gray-600 bg-gray-50/50">{row.wo}</td>
                          <td className="py-2 px-2 font-bold text-indigo-700 bg-indigo-50/50">{row.payableDays}</td>
                          <td className="py-2 px-2 font-semibold text-purple-700 bg-purple-50/50">{row.overtimeHrs}h</td>
                        </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          </>
        ) : (
          <div className="space-y-6">
            {/* Attendance Regularizations */}
            <Card className="border border-gray-200 dark:border-gray-800 shadow-sm overflow-hidden">
              <div className="p-4 border-b border-gray-100 dark:border-gray-800 flex items-center gap-2">
                <ClockIcon className="w-5 h-5 text-indigo-600" />
                <h2 className="text-sm font-bold text-gray-900 dark:text-gray-100">
                  Attendance Regularization Requests ({regularizations.length})
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-gray-600 dark:text-gray-400">
                  <thead className="bg-gray-50 dark:bg-gray-800 text-gray-700 dark:text-gray-300 font-semibold uppercase tracking-wider">
                    <tr>
                      <th className="py-3 px-4">Staff Member</th>
                      <th className="py-3 px-4">Site</th>
                      <th className="py-3 px-4">Date &amp; Timings</th>
                      <th className="py-3 px-4">Reason</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                    {regularizations.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-gray-400">
                          No attendance regularization requests found.
                        </td>
                      </tr>
                    ) : (
                      regularizations.map((r) => (
                        <tr key={r.id}>
                          <td className="py-3 px-4 font-semibold text-gray-900 dark:text-gray-100">
                            {r.staffName}
                          </td>
                          <td className="py-3 px-4">{r.siteName}</td>
                          <td className="py-3 px-4 font-mono">
                            <div>{r.attendanceDate}</div>
                            <div className="text-[11px] text-indigo-600">
                              IN {r.requestedInTime || "—"} • OUT {r.requestedOutTime || "—"}
                            </div>
                          </td>
                          <td className="py-3 px-4 max-w-xs truncate" title={r.reason}>
                            {r.reason}
                          </td>
                          <td className="py-3 px-4">
                            <Badge
                              className={
                                r.status === "approved"
                                  ? "bg-emerald-100 text-emerald-800"
                                  : r.status === "rejected"
                                  ? "bg-rose-100 text-rose-800"
                                  : "bg-amber-100 text-amber-800"
                              }
                            >
                              {r.status}
                            </Badge>
                          </td>
                          <td className="py-3 px-4 text-right space-x-1">
                            {r.status === "pending" ? (
                              <>
                                <Button
                                  variant="outlined"
                                  onClick={() => {
                                    setReviewerNote("");
                                    setDecisionTarget({
                                      kind: "regularization",
                                      id: r.id,
                                      staffName: r.staffName,
                                      subtitle: `${r.siteName} on ${r.attendanceDate} (IN ${r.requestedInTime || "-"} / OUT ${r.requestedOutTime || "-"})`,
                                      decision: "approved",
                                    });
                                  }}
                                  className="text-[11px] py-1 px-2 text-emerald-700 border-emerald-300 inline-flex items-center gap-1"
                                >
                                  <CheckIcon className="w-3.5 h-3.5" /> Approve
                                </Button>
                                <Button
                                  variant="outlined"
                                  onClick={() => {
                                    setReviewerNote("");
                                    setDecisionTarget({
                                      kind: "regularization",
                                      id: r.id,
                                      staffName: r.staffName,
                                      subtitle: `${r.siteName} on ${r.attendanceDate}`,
                                      decision: "rejected",
                                    });
                                  }}
                                  className="text-[11px] py-1 px-2 text-rose-700 border-rose-300 inline-flex items-center gap-1"
                                >
                                  <XMarkIcon className="w-3.5 h-3.5" /> Reject
                                </Button>
                              </>
                            ) : (
                              <span className="text-[11px] text-gray-400">
                                {r.reviewerNote || "Reviewed"}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </Card>

            {/* Outside-Geofence Override Requests */}
            <Card className="border border-gray-200 dark:border-gray-800 shadow-sm overflow-hidden">
              <div className="p-4 border-b border-gray-100 dark:border-gray-800 flex items-center gap-2">
                <MapPinIcon className="w-5 h-5 text-amber-600" />
                <h2 className="text-sm font-bold text-gray-900 dark:text-gray-100">
                  Outside-Geofence Override Requests ({overrides.length})
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-gray-600 dark:text-gray-400">
                  <thead className="bg-gray-50 dark:bg-gray-800 text-gray-700 dark:text-gray-300 font-semibold uppercase tracking-wider">
                    <tr>
                      <th className="py-3 px-4">Staff Member</th>
                      <th className="py-3 px-4">Site &amp; Punch</th>
                      <th className="py-3 px-4">Distance Outside</th>
                      <th className="py-3 px-4">Reason</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                    {overrides.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-gray-400">
                          No outside-geofence override requests found.
                        </td>
                      </tr>
                    ) : (
                      overrides.map((o) => (
                        <tr key={o.id}>
                          <td className="py-3 px-4 font-semibold text-gray-900 dark:text-gray-100">
                            {o.staffName}
                          </td>
                          <td className="py-3 px-4">
                            <div>{o.siteName}</div>
                            <div className="text-[11px] font-mono text-gray-500">
                              {o.punchType === "check_out" ? "Check-out" : "Check-in"}
                            </div>
                          </td>
                          <td className="py-3 px-4 font-mono text-amber-700 font-semibold">
                            {Math.round(Number(o.distanceMeters || 0))}m away
                          </td>
                          <td className="py-3 px-4 max-w-xs truncate" title={o.reason}>
                            {o.reason}
                          </td>
                          <td className="py-3 px-4">
                            <Badge
                              className={
                                o.status === "approved" || o.status === "used"
                                  ? "bg-emerald-100 text-emerald-800"
                                  : o.status === "rejected"
                                  ? "bg-rose-100 text-rose-800"
                                  : "bg-amber-100 text-amber-800"
                              }
                            >
                              {o.status}
                            </Badge>
                          </td>
                          <td className="py-3 px-4 text-right space-x-1">
                            {o.status === "pending" ? (
                              <>
                                <Button
                                  variant="outlined"
                                  onClick={() => {
                                    setReviewerNote("");
                                    setDecisionTarget({
                                      kind: "override",
                                      id: o.id,
                                      staffName: o.staffName,
                                      subtitle: `${o.siteName} (${Math.round(
                                        Number(o.distanceMeters || 0),
                                      )}m outside radius • Grants 2h single-use window)`,
                                      decision: "approved",
                                    });
                                  }}
                                  className="text-[11px] py-1 px-2 text-emerald-700 border-emerald-300 inline-flex items-center gap-1"
                                >
                                  <CheckIcon className="w-3.5 h-3.5" /> Approve (2h)
                                </Button>
                                <Button
                                  variant="outlined"
                                  onClick={() => {
                                    setReviewerNote("");
                                    setDecisionTarget({
                                      kind: "override",
                                      id: o.id,
                                      staffName: o.staffName,
                                      subtitle: `${o.siteName} (${Math.round(
                                        Number(o.distanceMeters || 0),
                                      )}m outside radius)`,
                                      decision: "rejected",
                                    });
                                  }}
                                  className="text-[11px] py-1 px-2 text-rose-700 border-rose-300 inline-flex items-center gap-1"
                                >
                                  <XMarkIcon className="w-3.5 h-3.5" /> Reject
                                </Button>
                              </>
                            ) : (
                              <span className="text-[11px] text-gray-400">
                                {o.reviewerNote || o.status}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
        )}

        {lockOpen && (
          <FormModal
            title={`${isLocked ? "Unlock" : "Lock"} Muster Roll: ${selectedMonth}`}
            subtitle={
              isLocked
                ? "Reopens this attendance period for Week Off, leave, and regularization updates"
                : "Freezes attendance punches, leaves, and regularizations for payroll processing"
            }
            icon={
              isLocked ? (
                <LockOpenIcon className="w-5 h-5 text-amber-600" />
              ) : (
                <LockClosedIcon className="w-5 h-5 text-amber-600" />
              )
            }
            onClose={() => setLockOpen(false)}
            maxWidth="sm"
          >
            <form onSubmit={handleConfirmToggleLock} className="space-y-4">
              {isLocked ? (
                <p className="text-xs text-gray-600 dark:text-gray-300">
                  Unlocking <strong>{selectedMonth}</strong>{" "}
                  {lockInfo?.siteId === 0 && selectedSiteId !== "all"
                    ? "(currently locked across All Sites) "
                    : ""}
                  will allow Admin Week Off updates, leave approvals, and regularizations for this period again.
                </p>
              ) : (
                <p className="text-xs text-gray-600 dark:text-gray-300">
                  Locking <strong>{selectedMonth}</strong> will prevent employees and managers from submitting or approving retroactive leaves, regularizations, or Week Off edits for this period.
                </p>
              )}
              <FormTextarea
                label={isLocked ? "Unlock Reason (Optional)" : "Lock Notes (Optional)"}
                rows={2}
                placeholder={
                  isLocked
                    ? "e.g. Reopened to adjust Week Off schedule"
                    : "e.g. Verified and handed off to Payroll"
                }
                value={lockNotes}
                onChange={(e) => setLockNotes(e.target.value)}
              />
              <FormActions>
                <Button
                  type="button"
                  variant="outlined"
                  color="neutral"
                  onClick={() => setLockOpen(false)}
                  disabled={locking}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="filled" color="primary" disabled={locking}>
                  {locking
                    ? isLocked
                      ? "Unlocking..."
                      : "Locking..."
                    : isLocked
                      ? "Confirm Unlock"
                      : "Confirm Lock"}
                </Button>
              </FormActions>
            </form>
          </FormModal>
        )}

        {decisionTarget && (
          <FormModal
            title={`${decisionTarget.decision === "approved" ? "Approve" : "Reject"} ${
              decisionTarget.kind === "regularization" ? "Regularization" : "Geofence Override"
            }`}
            subtitle={`${decisionTarget.staffName} • ${decisionTarget.subtitle}`}
            icon={<CheckIcon className="w-5 h-5" />}
            onClose={() => setDecisionTarget(null)}
            maxWidth="sm"
          >
            <form onSubmit={handleConfirmDecision} className="space-y-4">
              <FormTextarea
                label="Reviewer Note (Optional)"
                rows={3}
                placeholder="Add remarks for employee notification..."
                value={reviewerNote}
                onChange={(e) => setReviewerNote(e.target.value)}
              />
              <FormActions>
                <Button
                  type="button"
                  variant="outlined"
                  color="neutral"
                  onClick={() => setDecisionTarget(null)}
                  disabled={submittingDecision}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="filled"
                  color={decisionTarget.decision === "approved" ? "primary" : "error"}
                  disabled={submittingDecision}
                >
                  {submittingDecision
                    ? "Submitting..."
                    : decisionTarget.decision === "approved"
                    ? "Confirm Approve"
                    : "Confirm Reject"}
                </Button>
              </FormActions>
            </form>
          </FormModal>
        )}

        {woModalOpen && canManageWeekOffs && (
          <FormModal
            title="Admin Week Off (WO) Manager"
            subtitle="Only Admin decides which employee has Week Off and on which day(s) or calendar dates"
            icon={<UserGroupIcon className="w-5 h-5 text-indigo-600" />}
            onClose={() => setWoModalOpen(false)}
            maxWidth="lg"
          >
            <form onSubmit={handleSaveWoModal} className="space-y-4">
              {/* Sub-mode switcher */}
              <div className="flex items-center gap-2 border-b border-gray-200 dark:border-gray-700 pb-2">
                <button
                  type="button"
                  onClick={() => setWoTab("dates")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    woTab === "dates"
                      ? "bg-indigo-600 text-white"
                      : "text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800"
                  }`}
                >
                  Specific Dates ({selectedMonth})
                </button>
                <button
                  type="button"
                  onClick={() => setWoTab("recurring")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    woTab === "recurring"
                      ? "bg-indigo-600 text-white"
                      : "text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800"
                  }`}
                >
                  Recurring Weekly Day(s)
                </button>
              </div>

              <FormSection label="Select Staff Members">
                <div className="flex items-center justify-between text-[11px] mb-1.5">
                  <span className="text-gray-500">
                    {woSelectedUserIds.length} of {rows.length} selected
                  </span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setWoSelectedUserIds(rows.map((r) => r.userId))}
                      className="text-indigo-600 font-semibold hover:underline"
                    >
                      Select All
                    </button>
                    <button
                      type="button"
                      onClick={() => setWoSelectedUserIds([])}
                      className="text-gray-500 hover:underline"
                    >
                      Clear
                    </button>
                  </div>
                </div>
                <div className="max-h-40 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {rows.map((r) => {
                    const checked = woSelectedUserIds.includes(r.userId);
                    return (
                      <label
                        key={r.userId}
                        className={`flex items-center justify-between gap-2 p-2 rounded-lg border text-xs cursor-pointer ${
                          checked
                            ? "bg-indigo-50/70 dark:bg-indigo-950/40 border-indigo-300 dark:border-indigo-700"
                            : "bg-white dark:bg-dark-800 border-gray-200 dark:border-dark-600"
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setWoSelectedUserIds((prev) =>
                                checked ? prev.filter((id) => id !== r.userId) : [...prev, r.userId],
                              )
                            }
                            className="rounded border-gray-300 text-indigo-600 shrink-0"
                          />
                          <div className="truncate">
                            <div className="font-semibold truncate">{r.name}</div>
                            <div className="text-[10px] text-gray-500 truncate">
                              WO: {formatRecurringWoBadge(r.weeklyOffDays)}
                            </div>
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </FormSection>

              {woTab === "dates" ? (
                <FormSection label={`Pick Dates in ${selectedMonth}`}>
                  {isLocked && (
                    <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 text-xs text-amber-800 dark:text-amber-300">
                      Period {selectedMonth} is locked for payroll. Date-level Week Off edits are disabled.
                    </div>
                  )}

                  <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-gray-500">
                    {ISO_WEEKDAY_LABELS.map((w) => (
                      <div key={w.value} className="py-1">
                        {w.label}
                      </div>
                    ))}
                    {Array.from(
                      { length: Math.max(0, getIsoWeekday(selectedMonth, 1) - 1) },
                      (_, i) => (
                        <div key={`pad-${i}`} />
                      ),
                    )}
                    {dayHeaders.map((day) => {
                      const dateKey = `${selectedMonth}-${String(day).padStart(2, "0")}`;
                      const selected = woSelectedDates.includes(dateKey);
                      const isSun = getIsoWeekday(selectedMonth, day) === 7;
                      return (
                        <button
                          key={dateKey}
                          type="button"
                          disabled={isLocked}
                          onClick={() =>
                            setWoSelectedDates((prev) =>
                              selected
                                ? prev.filter((d) => d !== dateKey)
                                : [...prev, dateKey].sort(),
                            )
                          }
                          className={`py-1.5 rounded-lg text-xs font-semibold border transition ${
                            selected
                              ? "bg-indigo-600 text-white border-indigo-600"
                              : isSun
                                ? "bg-rose-50/70 dark:bg-rose-950/20 text-rose-700 dark:text-rose-300 border-gray-200 dark:border-dark-600 hover:bg-rose-100"
                                : "bg-white dark:bg-dark-800 text-gray-700 dark:text-gray-200 border-gray-200 dark:border-dark-600 hover:bg-gray-50"
                          }`}
                        >
                          {day}
                        </button>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2">
                    {[
                      { value: "wo" as const, label: "Mark as Week Off (WO)" },
                      { value: "working" as const, label: "Mark as Working Day" },
                      { value: "clear" as const, label: "Clear Date Override" },
                    ].map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setWoDateMode(opt.value)}
                        className={`p-2 rounded-lg border text-xs font-semibold text-center ${
                          woDateMode === opt.value
                            ? "bg-indigo-50 dark:bg-indigo-950/40 border-indigo-400 text-indigo-800 dark:text-indigo-200"
                            : "border-gray-200 dark:border-dark-600 text-gray-600 dark:text-gray-300"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <FormInput
                    label="Admin Note (Optional)"
                    placeholder="e.g. Rotational Week Off / Compensatory off"
                    value={woDateNote}
                    onChange={(e) => setWoDateNote(e.target.value)}
                  />
                </FormSection>
              ) : (
                <FormSection label="Recurring Weekly Schedule">
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-gray-600 dark:text-gray-300">
                      Select fixed weekday(s) that auto-mark <strong>WO</strong> for selected staff:
                    </span>
                    <button
                      type="button"
                      onClick={() => setWoRecurringDays([])}
                      className="text-indigo-600 font-semibold hover:underline"
                    >
                      None (Admin sets by date)
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {ISO_WEEKDAY_LABELS.map((w) => {
                      const active = woRecurringDays.includes(w.value);
                      return (
                        <button
                          key={w.value}
                          type="button"
                          onClick={() =>
                            setWoRecurringDays((prev) =>
                              active
                                ? prev.filter((d) => d !== w.value)
                                : [...prev, w.value].sort((a, b) => a - b),
                            )
                          }
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                            active
                              ? "bg-indigo-600 text-white border-indigo-600"
                              : "bg-white dark:bg-dark-800 text-gray-700 dark:text-gray-300 border-gray-300 dark:border-dark-600"
                          }`}
                        >
                          {w.label}
                        </button>
                      );
                    })}
                  </div>
                </FormSection>
              )}

              <FormActions>
                <Button
                  type="button"
                  variant="outlined"
                  color="neutral"
                  onClick={() => setWoModalOpen(false)}
                  disabled={savingWoModal}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="filled"
                  color="primary"
                  disabled={savingWoModal || (woTab === "dates" && isLocked)}
                >
                  {savingWoModal
                    ? "Applying..."
                    : woTab === "dates"
                      ? `Apply to ${woSelectedDates.length} Date(s)`
                      : "Save Recurring Schedule"}
                </Button>
              </FormActions>
            </form>
          </FormModal>
        )}
      </div>
    </Page>
  );
}
