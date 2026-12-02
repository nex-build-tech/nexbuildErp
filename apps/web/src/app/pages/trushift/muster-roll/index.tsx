import { useCallback, useEffect, useState } from "react";
import { Page } from "@/components/shared/Page";
import { Card, Button, Badge } from "@/components/ui";
import axios from "@/utils/axios";
import {
  ArrowDownTrayIcon,
  CalendarDaysIcon,
  BuildingOffice2Icon,
  LockClosedIcon,
  ArrowPathIcon,
  ExclamationTriangleIcon,
  CheckIcon,
  XMarkIcon,
  ClockIcon,
  MapPinIcon,
} from "@heroicons/react/24/outline";
import {
  FormModal,
  FormActions,
  FormTextarea,
} from "../../realty/_shared/FormModal";

interface MusterRow {
  userId: number;
  empCode: string;
  name: string;
  role: string;
  site: string;
  dailyWageRate: number;
  overtimeHourlyRate: number;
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
  const defaultMonth = new Date().toISOString().slice(0, 7);
  const [activeTab, setActiveTab] = useState<"register" | "approvals">("register");
  const [selectedMonth, setSelectedMonth] = useState(defaultMonth);
  const [selectedSiteId, setSelectedSiteId] = useState("all");

  const [sites, setSites] = useState<SiteOption[]>([]);
  const [daysInMonth, setDaysInMonth] = useState(30);
  const [isLocked, setIsLocked] = useState(false);
  const [rows, setRows] = useState<MusterRow[]>([]);
  const [regularizations, setRegularizations] = useState<RegularizationRecord[]>([]);
  const [overrides, setOverrides] = useState<OverrideRecord[]>([]);

  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  const handleConfirmLock = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocking(true);
    try {
      await axios.post("/trushift/muster-roll/lock", {
        monthKey: selectedMonth,
        ...(selectedSiteId !== "all" ? { siteId: Number(selectedSiteId) } : {}),
        ...(lockNotes.trim() ? { notes: lockNotes.trim() } : {}),
      });
      setLockOpen(false);
      setLockNotes("");
      await fetchData();
    } catch (err: any) {
      alert(err?.message || err?.response?.data?.error?.message || err?.response?.data?.message || "Failed to lock muster roll period.");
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
            <Button
              variant="outlined"
              onClick={() => void fetchData()}
              className="flex items-center gap-1.5 text-xs"
            >
              <ArrowPathIcon className="w-4 h-4" />
              Refresh
            </Button>
            <Button
              variant="outlined"
              disabled={isLocked}
              onClick={() => setLockOpen(true)}
              className="flex items-center gap-1.5 text-xs"
            >
              <LockClosedIcon className="w-4 h-4 text-gray-500" />
              {isLocked ? "Period Locked" : "Lock Period"}
            </Button>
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
                    <select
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
                    </select>
                  </div>
                </div>

                {/* Attendance Code Legend */}
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">P: Present</span>
                  <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-bold">LT: Late</span>
                  <span className="px-2 py-0.5 rounded bg-orange-100 text-orange-800 font-bold">HD: Half Day</span>
                  <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 font-bold">A: Absent</span>
                  <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-800 font-bold">L: Leave</span>
                  <span className="px-2 py-0.5 rounded bg-purple-100 text-purple-800 font-bold">H: Holiday</span>
                  <span className="px-2 py-0.5 rounded bg-gray-200 text-gray-700 font-medium">WO: Week Off</span>
                </div>
              </div>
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
                      {dayHeaders.map((day) => (
                        <th key={day} className="py-2 px-1 w-7 min-w-[28px] text-[11px]">
                          {day}
                        </th>
                      ))}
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
                      rows.map((row) => (
                        <tr key={row.userId} className="hover:bg-gray-50/50 dark:hover:bg-gray-800/30">
                          <td className="py-2 px-3 text-left font-semibold text-gray-900 dark:text-gray-100 sticky left-0 bg-white dark:bg-gray-900 z-10 border-r border-gray-100 dark:border-gray-800">
                            <div>{row.name}</div>
                            <div className="text-[10px] text-gray-500 font-normal">
                              {row.empCode} • {row.role}
                            </div>
                          </td>
                          <td className="py-2 px-2 text-left text-[11px] text-gray-600 dark:text-gray-400">
                            {row.site}
                          </td>
                          {row.attendance.map((val, idx) => (
                            <td
                              key={idx}
                              className={`py-1 px-0.5 border-r border-gray-100 dark:border-gray-800 text-[10px] ${getCellColor(
                                val,
                              )}`}
                            >
                              {val}
                            </td>
                          ))}
                          <td className="py-2 px-2 font-bold text-emerald-600 bg-emerald-50/50">{row.p}</td>
                          <td className="py-2 px-2 font-bold text-orange-600 bg-orange-50/50">{row.hd}</td>
                          <td className="py-2 px-2 font-bold text-rose-600 bg-rose-50/50">{row.a}</td>
                          <td className="py-2 px-2 font-bold text-blue-600 bg-blue-50/50">{row.l}</td>
                          <td className="py-2 px-2 font-bold text-purple-600 bg-purple-50/50">{row.h}</td>
                          <td className="py-2 px-2 text-gray-600 bg-gray-50/50">{row.wo}</td>
                          <td className="py-2 px-2 font-bold text-indigo-700 bg-indigo-50/50">{row.payableDays}</td>
                          <td className="py-2 px-2 font-semibold text-purple-700 bg-purple-50/50">{row.overtimeHrs}h</td>
                        </tr>
                      ))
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
            title={`Lock Muster Roll: ${selectedMonth}`}
            subtitle="Freezes attendance punches, leaves, and regularizations for payroll processing"
            icon={<LockClosedIcon className="w-5 h-5 text-amber-600" />}
            onClose={() => setLockOpen(false)}
            maxWidth="sm"
          >
            <form onSubmit={handleConfirmLock} className="space-y-4">
              <p className="text-xs text-gray-600 dark:text-gray-300">
                Locking <strong>{selectedMonth}</strong> will prevent employees and managers from submitting or approving retroactive leaves or regularizations for this period.
              </p>
              <FormTextarea
                label="Lock Notes (Optional)"
                rows={2}
                placeholder="e.g. Verified and handed off to Payroll"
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
                  {locking ? "Locking..." : "Confirm Lock"}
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
      </div>
    </Page>
  );
}
