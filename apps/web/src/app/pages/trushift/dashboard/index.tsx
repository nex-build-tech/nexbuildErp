import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { Page } from "@/components/shared/Page";
import { Card, Button, Badge } from "@/components/ui";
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
    roleCode === "director";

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
        const [sitesRes, logsRes, summaryRes] = await Promise.all([
          axios.get("/trushift/assigned-sites"),
          axios.get("/trushift/logs", { params: { limit: 25 } }),
          axios.get("/trushift/my-summary").catch(() => null),
        ]);
        const siteData = sitesRes?.data?.data ?? sitesRes?.data;
        setAssignedSites(Array.isArray(siteData?.sites) ? siteData.sites : []);
        const logsData = logsRes?.data?.data ?? logsRes?.data;
        setMyPunches(Array.isArray(logsData?.logs) ? logsData.logs : []);
        const summaryData = summaryRes?.data?.data ?? summaryRes?.data;
        setMyShift(summaryData?.shift || null);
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

  if (!isAdminRole) {
    return (
      <Page title="Trushift - Daily Check-in & Logs">
        <div className="space-y-6 p-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-gray-200 dark:border-gray-800 pb-5">
            <div>
              <div className="flex items-center gap-3">
                <span className="p-2 rounded-lg bg-indigo-600 text-white font-bold text-lg shadow-sm">
                  TS
                </span>
                <div>
                  <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-100 flex items-center gap-2">
                    My GPS Attendance
                    <Badge className="bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-400">
                      Self Service
                    </Badge>
                  </h1>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    Mark attendance at your assigned project site and track recent punches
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
                onClick={() => setCheckInOpen(true)}
                className="bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1.5 text-xs"
              >
                <CameraIcon className="w-4 h-4" />
                Mark GPS Attendance
              </Button>
            </div>
          </div>

          <AttendanceCheckInModal
            open={checkInOpen}
            onClose={() => setCheckInOpen(false)}
            onSuccess={() => void fetchDashboardAttendance()}
          />

          {error && (
            <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
              <ExclamationTriangleIcon className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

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
              <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100 mb-3">
                My Recent Attendance Punches
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-gray-600 dark:text-gray-400">
                  <thead className="bg-gray-50 dark:bg-gray-800 text-gray-700 dark:text-gray-300 uppercase">
                    <tr>
                      <th className="py-2.5 px-3">Date &amp; Time</th>
                      <th className="py-2.5 px-3">Site</th>
                      <th className="py-2.5 px-3">Type</th>
                      <th className="py-2.5 px-3">Distance</th>
                      <th className="py-2.5 px-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                    {myPunches.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-gray-400">
                          No attendance punches recorded yet.
                        </td>
                      </tr>
                    ) : (
                      myPunches.map((p) => (
                        <tr key={p.uuid || p.id}>
                          <td className="py-2.5 px-3 font-mono text-gray-900 dark:text-gray-100">
                            {new Date(p.punchedAt).toLocaleString("en-IN", {
                              day: "2-digit",
                              month: "short",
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
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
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
