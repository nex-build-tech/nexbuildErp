import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { Page } from "@/components/shared/Page";
import { Card, Button, Badge, Select } from "@/components/ui";
import axios from "@/utils/axios";
import { useAuthContext } from "@/app/contexts/auth/context";
import { getRoleCode } from "@/app/navigation";
import {
  AttendanceCheckInModal,
  type AssignedSiteOption,
} from "@/components/trushift/AttendanceCheckInModal";
import {
  ClockIcon,
  MapPinIcon,
  UserGroupIcon,
  CheckCircleIcon,
  XCircleIcon,
  ArrowPathIcon,
  BuildingOffice2Icon,
  ArrowRightIcon,
  DevicePhoneMobileIcon,
  CameraIcon,
  ExclamationTriangleIcon,
  BellAlertIcon,
} from "@heroicons/react/24/outline";

interface DashboardResponse {
  dateKey: string;
  kpis: {
    totalStaff: number;
    presentToday: number;
    geofenceVerifiedPct: number;
    lateArrivals: number;
    absentOrLeave: number;
    pendingApprovals: number;
  };
  siteBreakdown: Array<{
    siteId: number;
    siteCode: string;
    site: string;
    company: string;
    total: number;
    present: number;
    late: number;
    absent: number;
    onLeave: number;
    rate: number;
  }>;
  recentPunches: Array<{
    uuid: string;
    userId: number;
    staffName: string;
    roleName: string | null;
    siteId: number;
    siteName: string;
    siteCode: string;
    punchType: string;
    distanceMeters: string | number;
    geofenceRadiusMeters: number;
    geofenceVerified: boolean;
    photoUrl: string;
    livenessVerified?: boolean;
    punchedAt: string;
  }>;
}

export default function TrushiftDashboardPage() {
  const { user } = useAuthContext();
  const roleCode = getRoleCode(user?.role);
  const isAdminRole =
    roleCode === "super_admin" ||
    roleCode === "admin" ||
    roleCode === "administrator" ||
    roleCode === "boss" ||
    roleCode === "owner" ||
    roleCode === "director" ||
    roleCode === "projects_head" ||
    roleCode === "project_head";

  const [checkInOpen, setCheckInOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string>(
    new Date().toISOString().slice(0, 10),
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [dashboard, setDashboard] = useState<DashboardResponse | null>(null);
  const [assignedSites, setAssignedSites] = useState<AssignedSiteOption[]>([]);
  const [myPunches, setMyPunches] = useState<any[]>([]);
  const [myShift, setMyShift] = useState<any>(null);

  // Self-service tabs: Attendance History, Regularization, Leaves
  const [selfTab, setSelfTab] = useState<"history" | "regularize" | "leaves">("history");
  const [myRegularizations, setMyRegularizations] = useState<any[]>([]);
  const [myLeaves, setMyLeaves] = useState<any[]>([]);
  const [leaveBalances, setLeaveBalances] = useState<any[]>([]);
  const [leaveTypes, setLeaveTypes] = useState<any[]>([]);

  // Regularization Modal
  const [regModalOpen, setRegModalOpen] = useState(false);
  const [regSubmitting, setRegSubmitting] = useState(false);
  const [regError, setRegError] = useState<string | null>(null);
  const [regForm, setRegForm] = useState({
    siteId: "",
    attendanceDate: new Date().toISOString().slice(0, 10),
    requestedInTime: "09:30",
    requestedOutTime: "18:30",
    reason: "",
  });

  // Apply Leave Modal
  const [leaveModalOpen, setLeaveModalOpen] = useState(false);
  const [leaveSubmitting, setLeaveSubmitting] = useState(false);
  const [leaveError, setLeaveError] = useState<string | null>(null);
  const [leaveForm, setLeaveForm] = useState({
    leaveTypeId: "",
    fromDate: new Date().toISOString().slice(0, 10),
    toDate: new Date().toISOString().slice(0, 10),
    halfDayPart: "",
    reason: "",
  });

  const fetchDashboardAttendance = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (isAdminRole) {
        const [dashRes, sitesRes] = await Promise.all([
          axios.get("/trushift/dashboard", { params: { date: selectedDate } }),
          axios.get("/trushift/assigned-sites").catch(() => null),
        ]);
        const dashData = dashRes?.data?.data ?? dashRes?.data;
        setDashboard(dashData || null);
        const siteData = sitesRes?.data?.data ?? sitesRes?.data;
        setAssignedSites(Array.isArray(siteData?.sites) ? siteData.sites : []);
      } else {
        const [sitesRes, logsRes, summaryRes, regRes, leavesRes, balRes, ltRes] = await Promise.all([
          axios.get("/trushift/assigned-sites"),
          axios.get("/trushift/logs", { params: { limit: 100 } }),
          axios.get("/trushift/my-summary").catch(() => null),
          axios.get("/trushift/regularizations").catch(() => null),
          axios.get("/trushift/leaves").catch(() => null),
          axios.get("/trushift/leave-balances").catch(() => null),
          axios.get("/trushift/leave-types").catch(() => null),
        ]);
        const siteData = sitesRes?.data?.data ?? sitesRes?.data;
        const sitesArr = Array.isArray(siteData?.sites) ? siteData.sites : [];
        setAssignedSites(sitesArr);
        if (sitesArr.length > 0) {
          setRegForm((prev) => ({ ...prev, siteId: prev.siteId || String(sitesArr[0].id) }));
        }
        const logsData = logsRes?.data?.data ?? logsRes?.data;
        setMyPunches(Array.isArray(logsData?.logs) ? logsData.logs : []);
        const summaryData = summaryRes?.data?.data ?? summaryRes?.data;
        setMyShift(summaryData?.shift || null);

        const regData = regRes?.data?.data ?? regRes?.data;
        setMyRegularizations(Array.isArray(regData?.requests) ? regData.requests : Array.isArray(regData) ? regData : []);

        const leavesData = leavesRes?.data?.data ?? leavesRes?.data;
        setMyLeaves(Array.isArray(leavesData?.requests) ? leavesData.requests : Array.isArray(leavesData) ? leavesData : []);

        const balData = balRes?.data?.data ?? balRes?.data;
        setLeaveBalances(Array.isArray(balData?.balances) ? balData.balances : Array.isArray(balData) ? balData : []);

        const ltData = ltRes?.data?.data ?? ltRes?.data;
        const ltArr = Array.isArray(ltData?.leaveTypes) ? ltData.leaveTypes : Array.isArray(ltData) ? ltData : [];
        setLeaveTypes(ltArr);
        if (ltArr.length > 0) {
          setLeaveForm((prev) => ({ ...prev, leaveTypeId: prev.leaveTypeId || String(ltArr[0].id) }));
        }
      }
    } catch (err: any) {
      setError(
        err?.message || err?.response?.data?.error?.message || err?.response?.data?.message || "Failed to load attendance telemetry.",
      );
    } finally {
      setLoading(false);
    }
  }, [isAdminRole, selectedDate]);

  useEffect(() => {
    void fetchDashboardAttendance();
  }, [fetchDashboardAttendance]);

  const formatTime = (iso: string) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
  };

  const handleSubmitRegularization = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regForm.siteId || !regForm.attendanceDate || !regForm.reason.trim()) {
      setRegError("Site, date, and reason are required.");
      return;
    }
    setRegSubmitting(true);
    setRegError(null);
    try {
      await axios.post("/trushift/regularizations", {
        siteId: Number(regForm.siteId),
        attendanceDate: regForm.attendanceDate,
        requestedInTime: regForm.requestedInTime || undefined,
        requestedOutTime: regForm.requestedOutTime || undefined,
        reason: regForm.reason.trim(),
      });
      setRegModalOpen(false);
      setRegForm((prev) => ({ ...prev, reason: "" }));
      setSelfTab("regularize");
      await fetchDashboardAttendance();
    } catch (err: any) {
      const apiMsg =
        err?.response?.data?.error?.message ??
        err?.response?.data?.message ??
        (err instanceof Error ? err.message : undefined);
      setRegError(Array.isArray(apiMsg) ? apiMsg.join(", ") : apiMsg || "Failed to submit regularization.");
    } finally {
      setRegSubmitting(false);
    }
  };

  const handleSubmitLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!leaveForm.leaveTypeId || !leaveForm.fromDate || !leaveForm.toDate || !leaveForm.reason.trim()) {
      setLeaveError("Leave type, dates, and reason are required.");
      return;
    }
    setLeaveSubmitting(true);
    setLeaveError(null);
    try {
      await axios.post("/trushift/leaves", {
        leaveTypeId: Number(leaveForm.leaveTypeId),
        fromDate: leaveForm.fromDate,
        toDate: leaveForm.toDate,
        halfDayPart: leaveForm.halfDayPart || undefined,
        reason: leaveForm.reason.trim(),
      });
      setLeaveModalOpen(false);
      setLeaveForm((prev) => ({ ...prev, halfDayPart: "", reason: "" }));
      setSelfTab("leaves");
      await fetchDashboardAttendance();
    } catch (err: any) {
      const apiMsg =
        err?.response?.data?.error?.message ??
        err?.response?.data?.message ??
        (err instanceof Error ? err.message : undefined);
      setLeaveError(Array.isArray(apiMsg) ? apiMsg.join(", ") : apiMsg || "Failed to submit leave request.");
    } finally {
      setLeaveSubmitting(false);
    }
  };

  if (!isAdminRole) {
    return (
      <Page title="Trushift - My Attendance, Regularization & Leaves">
        <div className="space-y-6 p-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-gray-200 dark:border-gray-800 pb-5">
            <div>
              <div className="flex items-center gap-3">
                <span className="p-2 rounded-lg bg-indigo-600 text-white font-bold text-lg shadow-sm">
                  TS
                </span>
                <div>
                  <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-100 flex items-center gap-2">
                    My Attendance &amp; Requests
                    <Badge className="bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-300">
                      Self Service
                    </Badge>
                  </h1>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    View your attendance history, submit regularization requests, and apply for leave
                  </p>
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outlined"
                onClick={() => void fetchDashboardAttendance()}
                className="flex items-center gap-1.5 text-xs"
              >
                <ArrowPathIcon className="w-4 h-4" />
                Refresh
              </Button>
              <Button
                variant="outlined"
                onClick={() => {
                  setRegError(null);
                  setRegModalOpen(true);
                }}
                className="flex items-center gap-1.5 text-xs border-amber-300 text-amber-700 hover:bg-amber-50 dark:border-amber-700 dark:text-amber-300"
              >
                <ClockIcon className="w-4 h-4" />
                Regularize Attendance
              </Button>
              <Button
                onClick={() => {
                  setLeaveError(null);
                  setLeaveModalOpen(true);
                }}
                className="bg-indigo-600 hover:bg-indigo-700 text-white flex items-center gap-1.5 text-xs"
              >
                Apply Leave
              </Button>
            </div>
          </div>

          {error && (
            <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
              <ExclamationTriangleIcon className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Self-service Tabs */}
          <div className="flex items-center gap-2 border-b border-gray-200 dark:border-gray-800">
            {[
              { id: "history", label: `Attendance History (${myPunches.length})` },
              { id: "regularize", label: `Regularization Requests (${myRegularizations.length})` },
              { id: "leaves", label: `Leave Applications (${myLeaves.length})` },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSelfTab(t.id as any)}
                className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition ${
                  selfTab === t.id
                    ? "border-indigo-600 text-indigo-600 dark:text-indigo-400 dark:border-indigo-400"
                    : "border-transparent text-gray-500 hover:text-gray-800 dark:text-gray-400"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {selfTab === "history" && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <Card className="p-5 border border-gray-200 dark:border-gray-800 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-gray-900 dark:text-gray-100">
                    Assigned Shift &amp; Sites
                  </h2>
                  <Badge className="bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-300 text-[10px]">
                    {myShift ? `${myShift.startTime} - ${myShift.endTime}` : "Standard Shift"}
                  </Badge>
                </div>
                {myShift && (
                  <div className="p-3 rounded-lg bg-indigo-50/60 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/50 text-xs space-y-1">
                    <div className="font-semibold text-indigo-900 dark:text-indigo-200">
                      {myShift.name} ({myShift.code})
                    </div>
                    <div className="text-gray-600 dark:text-gray-400">
                      Grace: {myShift.gracePeriodMins} mins • Min Full Day: {myShift.minWorkHoursFullDay}h
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  {loading ? (
                    <div className="text-xs text-gray-400 py-4">Loading assigned sites...</div>
                  ) : assignedSites.length === 0 ? (
                    <div className="text-xs text-amber-700 dark:text-amber-300 p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30">
                      No construction sites mapped to your account yet. Ask your administrator to assign a site.
                    </div>
                  ) : (
                    assignedSites.map((s) => (
                      <div
                        key={s.id}
                        className="p-3 rounded-lg border border-gray-100 dark:border-gray-800 flex items-start justify-between gap-2 text-xs"
                      >
                        <div>
                          <div className="font-semibold text-gray-900 dark:text-gray-100">
                            {s.name}
                          </div>
                          <div className="text-[11px] font-mono text-gray-500">
                            {s.code} • Radius {s.geofenceRadius}m
                          </div>
                        </div>
                        <Badge className="bg-emerald-100 text-emerald-800 text-[10px]">
                          {s.hasCoordinates ? "Active GPS" : "GPS Pending"}
                        </Badge>
                      </div>
                    ))
                  )}
                </div>
              </Card>

              <Card className="lg:col-span-2 p-5 border border-gray-200 dark:border-gray-800 shadow-sm">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100">
                    My Attendance History
                  </h2>
                  <span className="text-xs text-gray-400">Showing latest {myPunches.length} records</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs text-gray-600 dark:text-gray-400">
                    <thead className="bg-gray-50 dark:bg-gray-800 text-gray-700 dark:text-gray-300 uppercase">
                      <tr>
                        <th className="py-2.5 px-3">Date &amp; Time</th>
                        <th className="py-2.5 px-3">Site</th>
                        <th className="py-2.5 px-3">Type</th>
                        <th className="py-2.5 px-3">Distance</th>
                        <th className="py-2.5 px-3">Status</th>
                        <th className="py-2.5 px-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                      {myPunches.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-8 text-center text-gray-400">
                            No attendance history recorded yet.
                          </td>
                        </tr>
                      ) : (
                        myPunches.map((p) => (
                          <tr key={p.uuid || p.id}>
                            <td className="py-2.5 px-3 font-mono text-gray-900 dark:text-gray-100">
                              {new Date(p.punchedAt).toLocaleString("en-IN", {
                                day: "2-digit",
                                month: "short",
                                year: "numeric",
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </td>
                            <td className="py-2.5 px-3 font-medium">{p.siteName}</td>
                            <td className="py-2.5 px-3">
                              <Badge className="bg-blue-50 text-blue-700">
                                {p.punchType === "check_out" ? "Check-out" : "Check-in"}
                              </Badge>
                            </td>
                            <td className="py-2.5 px-3 font-mono">
                              {Math.round(Number(p.distanceMeters || 0))}m / {p.geofenceRadiusMeters}m
                            </td>
                            <td className="py-2.5 px-3">
                              <Badge
                                className={
                                  p.geofenceVerified
                                    ? "bg-emerald-100 text-emerald-800"
                                    : "bg-amber-100 text-amber-800"
                                }
                              >
                                {p.geofenceVerified ? "Verified" : "Override / Review"}
                              </Badge>
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              <button
                                type="button"
                                onClick={() => {
                                  const dt = p.punchedAt ? new Date(p.punchedAt).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10);
                                  setRegForm((prev) => ({
                                    ...prev,
                                    siteId: p.siteId ? String(p.siteId) : prev.siteId,
                                    attendanceDate: dt,
                                  }));
                                  setRegError(null);
                                  setRegModalOpen(true);
                                }}
                                className="text-indigo-600 hover:underline font-semibold"
                              >
                                Regularize
                              </button>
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

          {selfTab === "regularize" && (
            <Card className="p-5 border border-gray-200 dark:border-gray-800 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100">
                    My Regularization Requests
                  </h2>
                  <p className="text-xs text-gray-500">Request missed punch or timing corrections</p>
                </div>
                <Button
                  onClick={() => {
                    setRegError(null);
                    setRegModalOpen(true);
                  }}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs"
                >
                  + New Regularization
                </Button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-gray-600 dark:text-gray-400">
                  <thead className="bg-gray-50 dark:bg-gray-800 text-gray-700 dark:text-gray-300 uppercase">
                    <tr>
                      <th className="py-2.5 px-3">Date</th>
                      <th className="py-2.5 px-3">Site</th>
                      <th className="py-2.5 px-3">Requested In / Out</th>
                      <th className="py-2.5 px-3">Reason</th>
                      <th className="py-2.5 px-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                    {myRegularizations.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-gray-400">
                          No regularization requests submitted yet.
                        </td>
                      </tr>
                    ) : (
                      myRegularizations.map((r: any) => (
                        <tr key={r.id}>
                          <td className="py-2.5 px-3 font-mono font-semibold text-gray-900 dark:text-gray-100">
                            {r.attendanceDate}
                          </td>
                          <td className="py-2.5 px-3">{r.siteName || "-"}</td>
                          <td className="py-2.5 px-3 font-mono">
                            {r.requestedInTime || "--:--"} → {r.requestedOutTime || "--:--"}
                          </td>
                          <td className="py-2.5 px-3">{r.reason}</td>
                          <td className="py-2.5 px-3">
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
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {selfTab === "leaves" && (
            <div className="space-y-4">
              {leaveBalances.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  {leaveBalances.map((b: any, idx: number) => (
                    <Card key={b.leaveTypeId || idx} className="p-4 border border-gray-200 dark:border-gray-800">
                      <div className="text-xs font-semibold text-gray-500">{b.leaveTypeName || b.code}</div>
                      <div className="mt-1 text-xl font-bold text-gray-900 dark:text-gray-100 font-mono">
                        {b.availableDays ?? b.remaining ?? 0}{" "}
                        <span className="text-xs font-normal text-gray-400">days left</span>
                      </div>
                    </Card>
                  ))}
                </div>
              )}

              <Card className="p-5 border border-gray-200 dark:border-gray-800 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100">
                      My Leave Applications
                    </h2>
                    <p className="text-xs text-gray-500">Apply for leave and track approval status</p>
                  </div>
                  <Button
                    onClick={() => {
                      setLeaveError(null);
                      setLeaveModalOpen(true);
                    }}
                    className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs"
                  >
                    + Apply Leave
                  </Button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs text-gray-600 dark:text-gray-400">
                    <thead className="bg-gray-50 dark:bg-gray-800 text-gray-700 dark:text-gray-300 uppercase">
                      <tr>
                        <th className="py-2.5 px-3">Leave Type</th>
                        <th className="py-2.5 px-3">From → To</th>
                        <th className="py-2.5 px-3">Days</th>
                        <th className="py-2.5 px-3">Reason</th>
                        <th className="py-2.5 px-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                      {myLeaves.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-8 text-center text-gray-400">
                            No leave applications submitted yet.
                          </td>
                        </tr>
                      ) : (
                        myLeaves.map((l: any) => (
                          <tr key={l.id}>
                            <td className="py-2.5 px-3 font-semibold text-gray-900 dark:text-gray-100">
                              {l.leaveTypeName || l.leaveTypeCode || "Leave"}
                            </td>
                            <td className="py-2.5 px-3 font-mono">
                              {l.fromDate} → {l.toDate}
                            </td>
                            <td className="py-2.5 px-3 font-mono">{l.totalDays ?? l.daysCount ?? 1}</td>
                            <td className="py-2.5 px-3">{l.reason}</td>
                            <td className="py-2.5 px-3">
                              <Badge
                                className={
                                  l.status === "approved"
                                    ? "bg-emerald-100 text-emerald-800"
                                    : l.status === "rejected"
                                      ? "bg-rose-100 text-rose-800"
                                      : "bg-amber-100 text-amber-800"
                                }
                              >
                                {l.status}
                              </Badge>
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

          {/* Regularization Request Modal (Fixed crisp background & text contrast) */}
          {regModalOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
              <div className="w-full max-w-md rounded-2xl bg-white dark:bg-dark-800 text-gray-900 dark:text-gray-100 border border-gray-200 dark:border-gray-700 shadow-2xl p-6 space-y-4">
                <div className="flex items-center justify-between border-b border-gray-200 dark:border-gray-700 pb-3">
                  <h3 className="text-base font-bold">Request Attendance Regularization</h3>
                  <button
                    type="button"
                    onClick={() => setRegModalOpen(false)}
                    className="text-gray-400 hover:text-gray-600"
                  >
                    <XCircleIcon className="w-5 h-5" />
                  </button>
                </div>

                {regError && (
                  <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 text-xs text-rose-700 dark:text-rose-300">
                    {regError}
                  </div>
                )}

                <form onSubmit={handleSubmitRegularization} className="space-y-3 text-xs">
                  <div>
                    <label className="block font-semibold text-gray-700 dark:text-gray-300 mb-1">
                      Site *
                    </label>
                    <Select
                      required
                      value={regForm.siteId}
                      onChange={(e) => setRegForm({ ...regForm, siteId: e.target.value })}
                      className="w-full rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-dark-900 px-3 py-2 text-xs text-gray-900 dark:text-gray-100"
                    >
                      <option value="">Select Assigned Site</option>
                      {assignedSites.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.code})
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div>
                    <label className="block font-semibold text-gray-700 dark:text-gray-300 mb-1">
                      Attendance Date *
                    </label>
                    <input
                      type="date"
                      required
                      value={regForm.attendanceDate}
                      onChange={(e) => setRegForm({ ...regForm, attendanceDate: e.target.value })}
                      className="w-full rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-dark-900 px-3 py-2 text-xs text-gray-900 dark:text-gray-100"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-gray-700 dark:text-gray-300 mb-1">
                        Requested In Time
                      </label>
                      <input
                        type="time"
                        value={regForm.requestedInTime}
                        onChange={(e) => setRegForm({ ...regForm, requestedInTime: e.target.value })}
                        className="w-full rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-dark-900 px-3 py-2 text-xs text-gray-900 dark:text-gray-100"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-gray-700 dark:text-gray-300 mb-1">
                        Requested Out Time
                      </label>
                      <input
                        type="time"
                        value={regForm.requestedOutTime}
                        onChange={(e) => setRegForm({ ...regForm, requestedOutTime: e.target.value })}
                        className="w-full rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-dark-900 px-3 py-2 text-xs text-gray-900 dark:text-gray-100"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-semibold text-gray-700 dark:text-gray-300 mb-1">
                      Reason *
                    </label>
                    <textarea
                      required
                      rows={3}
                      maxLength={150}
                      placeholder="e.g. Missed check-in while visiting client site"
                      value={regForm.reason}
                      onChange={(e) => setRegForm({ ...regForm, reason: e.target.value })}
                      className="w-full rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-dark-900 px-3 py-2 text-xs text-gray-900 dark:text-gray-100"
                    />
                  </div>

                  <div className="flex justify-end gap-2 pt-2 border-t border-gray-200 dark:border-gray-700">
                    <Button variant="outlined" type="button" onClick={() => setRegModalOpen(false)}>
                      Cancel
                    </Button>
                    <Button color="primary" type="submit" disabled={regSubmitting}>
                      {regSubmitting ? "Submitting..." : "Submit Regularization"}
                    </Button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* Apply Leave Modal (Fixed crisp background & text contrast) */}
          {leaveModalOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
              <div className="w-full max-w-md rounded-2xl bg-white dark:bg-dark-800 text-gray-900 dark:text-gray-100 border border-gray-200 dark:border-gray-700 shadow-2xl p-6 space-y-4">
                <div className="flex items-center justify-between border-b border-gray-200 dark:border-gray-700 pb-3">
                  <h3 className="text-base font-bold">Apply for Leave</h3>
                  <button
                    type="button"
                    onClick={() => setLeaveModalOpen(false)}
                    className="text-gray-400 hover:text-gray-600"
                  >
                    <XCircleIcon className="w-5 h-5" />
                  </button>
                </div>

                {leaveError && (
                  <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 text-xs text-rose-700 dark:text-rose-300">
                    {leaveError}
                  </div>
                )}

                <form onSubmit={handleSubmitLeave} className="space-y-3 text-xs">
                  <div>
                    <label className="block font-semibold text-gray-700 dark:text-gray-300 mb-1">
                      Leave Type *
                    </label>
                    <Select
                      required
                      value={leaveForm.leaveTypeId}
                      onChange={(e) => setLeaveForm({ ...leaveForm, leaveTypeId: e.target.value })}
                      className="w-full rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-dark-900 px-3 py-2 text-xs text-gray-900 dark:text-gray-100"
                    >
                      <option value="">Select Leave Type</option>
                      {leaveTypes.map((lt: any) => (
                        <option key={lt.id} value={lt.id}>
                          {lt.name} ({lt.code})
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-gray-700 dark:text-gray-300 mb-1">
                        From Date *
                      </label>
                      <input
                        type="date"
                        required
                        value={leaveForm.fromDate}
                        onChange={(e) => setLeaveForm({ ...leaveForm, fromDate: e.target.value })}
                        className="w-full rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-dark-900 px-3 py-2 text-xs text-gray-900 dark:text-gray-100"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-gray-700 dark:text-gray-300 mb-1">
                        To Date *
                      </label>
                      <input
                        type="date"
                        required
                        value={leaveForm.toDate}
                        onChange={(e) => setLeaveForm({ ...leaveForm, toDate: e.target.value })}
                        className="w-full rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-dark-900 px-3 py-2 text-xs text-gray-900 dark:text-gray-100"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-semibold text-gray-700 dark:text-gray-300 mb-1">
                      Day Type
                    </label>
                    <Select
                      value={leaveForm.halfDayPart}
                      onChange={(e) => setLeaveForm({ ...leaveForm, halfDayPart: e.target.value })}
                      className="w-full rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-dark-900 px-3 py-2 text-xs text-gray-900 dark:text-gray-100"
                    >
                      <option value="">Full Day(s)</option>
                      <option value="first_half">First Half (Half Day)</option>
                      <option value="second_half">Second Half (Half Day)</option>
                    </Select>
                  </div>

                  <div>
                    <label className="block font-semibold text-gray-700 dark:text-gray-300 mb-1">
                      Reason *
                    </label>
                    <textarea
                      required
                      rows={3}
                      maxLength={500}
                      placeholder="Enter reason for leave..."
                      value={leaveForm.reason}
                      onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })}
                      className="w-full rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-dark-900 px-3 py-2 text-xs text-gray-900 dark:text-gray-100"
                    />
                  </div>

                  <div className="flex justify-end gap-2 pt-2 border-t border-gray-200 dark:border-gray-700">
                    <Button variant="outlined" type="button" onClick={() => setLeaveModalOpen(false)}>
                      Cancel
                    </Button>
                    <Button color="primary" type="submit" disabled={leaveSubmitting}>
                      {leaveSubmitting ? "Submitting..." : "Submit Leave"}
                    </Button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      </Page>
    );
  }

  const kpiData = dashboard?.kpis;
  const totalStaff = kpiData?.totalStaff ?? 0;
  const presentToday = kpiData?.presentToday ?? 0;
  const turnoutPct = totalStaff > 0 ? Math.round((presentToday / totalStaff) * 1000) / 10 : 0;

  const kpis = [
    {
      title: "Total Registered Staff",
      value: loading ? "—" : String(totalStaff),
      subtitle: `Across ${dashboard?.siteBreakdown?.length ?? 0} Active Sites`,
      icon: UserGroupIcon,
      color: "text-blue-600 bg-blue-50 dark:bg-blue-900/30",
    },
    {
      title: "Present Today",
      value: loading ? "—" : String(presentToday),
      subtitle: `${turnoutPct}% Turnout Rate`,
      icon: CheckCircleIcon,
      color: "text-emerald-600 bg-emerald-50 dark:bg-emerald-900/30",
    },
    {
      title: "Geofence Verified",
      value: loading ? "—" : `${kpiData?.geofenceVerifiedPct ?? 0}%`,
      subtitle: "GPS + selfie validated",
      icon: MapPinIcon,
      color: "text-purple-600 bg-purple-50 dark:bg-purple-900/30",
    },
    {
      title: "Late Arrivals",
      value: loading ? "—" : String(kpiData?.lateArrivals ?? 0),
      subtitle: "Shift grace period exceeded",
      icon: ClockIcon,
      color: "text-amber-600 bg-amber-50 dark:bg-amber-900/30",
    },
    {
      title: "Absent / Pending",
      value: loading ? "—" : String(kpiData?.absentOrLeave ?? 0),
      subtitle: `${kpiData?.pendingApprovals ?? 0} Pending Approvals`,
      icon: XCircleIcon,
      color: "text-rose-600 bg-rose-50 dark:bg-rose-900/30",
    },
  ];

  const siteAttendance = dashboard?.siteBreakdown || [];
  const recentPunches = dashboard?.recentPunches || [];

  return (
    <Page title="Trushift - Attendance Command Center">
      <div className="space-y-6 p-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-gray-200 dark:border-gray-800 pb-5">
          <div>
            <div className="flex items-center gap-3">
              <span className="p-2 rounded-lg bg-indigo-600 text-white font-bold text-lg shadow-sm">
                TS
              </span>
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-100 flex items-center gap-2">
                  Trushift Attendance
                  <Badge className="bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-400">
                    Live Geofenced
                  </Badge>
                </h1>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Real-time workforce monitoring, GPS geofenced check-ins, and muster roll analytics
                </p>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 py-1.5 px-2.5 text-xs text-gray-800 dark:text-gray-200"
            />
            <Button
              variant="outlined"
              onClick={() => void fetchDashboardAttendance()}
              className="flex items-center gap-1.5 text-xs"
            >
              <ArrowPathIcon className="w-4 h-4" />
              Refresh
            </Button>
            {assignedSites.length > 0 && (
              <Button
                onClick={() => setCheckInOpen(true)}
                className="bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1.5 text-xs"
              >
                <CameraIcon className="w-4 h-4" />
                Mark GPS Attendance
              </Button>
            )}
            <Link to="/trushift/muster-roll">
              <Button className="bg-indigo-600 hover:bg-indigo-700 text-white flex items-center gap-1.5 text-xs">
                Muster Roll Register
                <ArrowRightIcon className="w-3.5 h-3.5" />
              </Button>
            </Link>
          </div>
        </div>

        <AttendanceCheckInModal
          open={checkInOpen}
          onClose={() => setCheckInOpen(false)}
          onSuccess={() => void fetchDashboardAttendance()}
        />

        {error && (
          <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 font-medium">
              <ExclamationTriangleIcon className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
            <Button variant="outlined" onClick={() => void fetchDashboardAttendance()} className="text-xs">
              Retry
            </Button>
          </div>
        )}

        {(kpiData?.pendingApprovals ?? 0) > 0 && (
          <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-amber-900 dark:text-amber-200 font-medium">
              <BellAlertIcon className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                You have <strong>{kpiData?.pendingApprovals}</strong> pending approval request(s) (leave, regularization, or outside-geofence override).
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Link to="/trushift/muster-roll" className="font-semibold text-indigo-600 hover:underline">
                Review Regularizations &amp; Overrides →
              </Link>
              <Link to="/trushift/masters/leaves" className="font-semibold text-indigo-600 hover:underline">
                Review Leaves →
              </Link>
            </div>
          </div>
        )}

        {/* KPIs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {kpis.map((kpi, idx) => {
            const Icon = kpi.icon;
            return (
              <Card key={idx} className="p-4 border border-gray-200 dark:border-gray-800 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-gray-500 dark:text-gray-400">
                    {kpi.title}
                  </span>
                  <div className={`p-2 rounded-lg ${kpi.color}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                </div>
                <div className="mt-2 text-2xl font-bold text-gray-900 dark:text-gray-100">
                  {kpi.value}
                </div>
                <div className="text-xs text-gray-500 mt-1">{kpi.subtitle}</div>
              </Card>
            );
          })}
        </div>

        {/* Middle Section: Site-wise Distribution & Quick Links */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="lg:col-span-2 p-5 border border-gray-200 dark:border-gray-800 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <BuildingOffice2Icon className="w-5 h-5 text-indigo-600" />
                <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100">
                  Site-wise Attendance Breakdown
                </h2>
              </div>
              <span className="text-xs text-gray-500 font-mono">
                {dashboard?.dateKey || selectedDate}
              </span>
            </div>

            {loading ? (
              <div className="py-10 text-center text-xs text-gray-400">
                Loading site attendance...
              </div>
            ) : siteAttendance.length === 0 ? (
              <div className="py-10 text-center text-xs text-gray-400 space-y-2">
                <p>No active project sites found for this date.</p>
                <Link to="/masters/sites" className="text-indigo-600 font-semibold hover:underline">
                  Configure Project Sites →
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-gray-100 dark:divide-gray-800">
                {siteAttendance.map((site) => (
                  <div
                    key={site.siteId}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm text-gray-900 dark:text-gray-100">
                          {site.site}
                        </span>
                        <span className="text-xs px-2 py-0.5 rounded bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 font-mono">
                          {site.siteCode}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-gray-500">
                        <span>{site.company || "Direct Project"}</span>
                        <span>•</span>
                        <span>Late: {site.late}</span>
                        <span>•</span>
                        <span>Leave: {site.onLeave}</span>
                        <span>•</span>
                        <span>Absent: {site.absent}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-4">
                      <div className="w-36">
                        <div className="flex justify-between text-xs font-medium mb-1">
                          <span className="text-gray-700 dark:text-gray-300">
                            {site.present} / {site.total}
                          </span>
                          <span className="text-indigo-600 font-bold">{site.rate}%</span>
                        </div>
                        <div className="w-full bg-gray-200 dark:bg-gray-700 h-2 rounded-full overflow-hidden">
                          <div
                            className="bg-indigo-600 h-2 rounded-full"
                            style={{ width: `${Math.min(100, Math.max(0, site.rate))}%` }}
                          />
                        </div>
                      </div>
                      <Link to={`/trushift/logs?siteId=${site.siteId}`}>
                        <Button variant="flat" className="text-xs text-indigo-600 hover:text-indigo-800">
                          Logs
                        </Button>
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Quick Access Navigation Panel */}
          <Card className="p-5 border border-gray-200 dark:border-gray-800 shadow-sm flex flex-col justify-between">
            <div>
              <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100 mb-3">
                Attendance Modules
              </h2>
              <p className="text-xs text-gray-500 mb-4">
                Configure Trushift shifts, site geofences, approvals, and monthly payroll registers.
              </p>

              <div className="space-y-2.5">
                {[
                  {
                    title: "Monthly Muster Roll & Approvals",
                    desc: "Attendance register, regularizations & overrides",
                    link: "/trushift/muster-roll",
                  },
                  {
                    title: "Geotagged Check-in Logs",
                    desc: "Live GPS coordinates, telemetry & selfie audit",
                    link: "/trushift/logs",
                  },
                  {
                    title: "Staff & Policy Directory",
                    desc: "Employee site mapping, shifts & wage rates",
                    link: "/trushift/staff",
                  },
                  {
                    title: "Shift Timings & Rules",
                    desc: "Grace period, half-day, in/out slots",
                    link: "/trushift/masters/shifts",
                  },
                  {
                    title: "Site Geofence Settings",
                    desc: "Radius, accuracy threshold & offline policy",
                    link: "/trushift/masters/geofence",
                  },
                  {
                    title: "Wage & Overtime Analytics",
                    desc: "Work hours, late deductions & net payable",
                    link: "/trushift/analytics",
                  },
                ].map((item, idx) => (
                  <Link
                    key={idx}
                    to={item.link}
                    className="block p-3 rounded-lg border border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors"
                  >
                    <div className="flex items-center justify-between">
                      <div className="font-semibold text-xs text-gray-800 dark:text-gray-200">
                        {item.title}
                      </div>
                      <ArrowRightIcon className="w-3.5 h-3.5 text-gray-400" />
                    </div>
                    <div className="text-[11px] text-gray-500 mt-0.5">{item.desc}</div>
                  </Link>
                ))}
              </div>
            </div>
          </Card>
        </div>

        {/* Recent Real-Time Geotagged Punches Feed */}
        <Card className="p-5 border border-gray-200 dark:border-gray-800 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <DevicePhoneMobileIcon className="w-5 h-5 text-emerald-600" />
              <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100">
                Recent Geotagged Punches Feed ({selectedDate})
              </h2>
            </div>
            <Link to="/trushift/logs" className="text-xs font-medium text-indigo-600 hover:underline">
              View All GPS Logs &amp; Selfies →
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-gray-600 dark:text-gray-400">
              <thead className="bg-gray-50 dark:bg-gray-800 text-gray-700 dark:text-gray-300 uppercase">
                <tr>
                  <th className="py-2.5 px-3">Staff Member</th>
                  <th className="py-2.5 px-3">Assigned Site</th>
                  <th className="py-2.5 px-3">Time &amp; Type</th>
                  <th className="py-2.5 px-3">Selfie / Liveness</th>
                  <th className="py-2.5 px-3">Distance Check</th>
                  <th className="py-2.5 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-gray-400">
                      Loading recent punches...
                    </td>
                  </tr>
                ) : recentPunches.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-gray-400">
                      No punches recorded for {dashboard?.dateKey || selectedDate}.
                    </td>
                  </tr>
                ) : (
                  recentPunches.map((punch) => {
                    const dist = Math.round(Number(punch.distanceMeters || 0));
                    const radius = Number(punch.geofenceRadiusMeters || 200);
                    return (
                      <tr key={punch.uuid} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                        <td className="py-3 px-3">
                          <div className="font-semibold text-gray-900 dark:text-gray-100">
                            {punch.staffName}
                          </div>
                          <div className="text-[11px] text-gray-500">
                            {punch.roleName || "Staff"}
                          </div>
                        </td>
                        <td className="py-3 px-3 font-medium">
                          <div>{punch.siteName}</div>
                          <div className="text-[10px] font-mono text-gray-400">{punch.siteCode}</div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-medium text-gray-900 dark:text-gray-100">
                            {formatTime(punch.punchedAt)}
                          </div>
                          <span className="text-[11px] px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 font-medium">
                            {punch.punchType === "check_out" ? "Check-out" : "Check-in"}
                          </span>
                        </td>
                        <td className="py-3 px-3">
                          <Badge
                            className={
                              punch.livenessVerified
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-gray-100 text-gray-600"
                            }
                          >
                            {punch.livenessVerified ? "ML Kit Verified" : "Camera Stamp"}
                          </Badge>
                        </td>
                        <td className="py-3 px-3 font-mono text-xs">
                          {dist}m / {radius}m
                        </td>
                        <td className="py-3 px-3">
                          {punch.geofenceVerified ? (
                            <span className="inline-flex items-center gap-1 text-emerald-600 font-semibold">
                              <CheckCircleIcon className="w-4 h-4" />
                              Inside Geofence
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-amber-600 font-semibold">
                              <XCircleIcon className="w-4 h-4" />
                              Outside / Override
                            </span>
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
      </div>
    </Page>
  );
}
