import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { Page } from "@/components/shared/Page";
import { Card, Button, Badge, Select } from "@/components/ui";
import axios from "@/utils/axios";
import {
  MapPinIcon,
  MagnifyingGlassIcon,
  CheckCircleIcon,
  XCircleIcon,
  ArrowDownTrayIcon,
  ClockIcon,
  BuildingOffice2Icon,
  CameraIcon,
  ArrowPathIcon,
  ExclamationTriangleIcon,
  ShieldCheckIcon,
} from "@heroicons/react/24/outline";
import { FormModal } from "../../realty/_shared/FormModal";

interface PunchLogRow {
  id: number;
  uuid: string;
  userId: number;
  staffName: string;
  username: string;
  roleName?: string | null;
  siteId: number;
  siteCode: string;
  siteName: string;
  companyName?: string | null;
  punchType: "check_in" | "check_out";
  latitude: string | number;
  longitude: string | number;
  distanceMeters: string | number;
  geofenceRadiusMeters: number;
  geofenceVerified: boolean;
  photoUrl: string;
  gpsAccuracyMeters?: string | number | null;
  gpsCapturedAt?: string | null;
  isMockLocation?: boolean;
  livenessVerified?: boolean;
  syncSource?: string | null;
  integrityStatus?: string | null;
  remarks?: string | null;
  punchedAt: string;
}

interface SiteOption {
  id: number;
  code: string;
  name: string;
}

export default function TrushiftLogsPage() {
  const [searchParams] = useSearchParams();
  const initialSiteId = searchParams.get("siteId") || "all";

  const [logs, setLogs] = useState<PunchLogRow[]>([]);
  const [summary, setSummary] = useState({
    total: 0,
    verified: 0,
    checkIns: 0,
    checkOuts: 0,
  });
  const [sites, setSites] = useState<SiteOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState("");
  const [selectedSiteId, setSelectedSiteId] = useState(initialSiteId);
  const [punchType, setPunchType] = useState("all");
  const [geofenceFilter, setGeofenceFilter] = useState("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  // Selfie Preview Modal
  const [previewLog, setPreviewLog] = useState<PunchLogRow | null>(null);
  const [previewImageSrc, setPreviewImageSrc] = useState<string | null>(null);
  const [loadingPhoto, setLoadingPhoto] = useState(false);

  const buildFilterParams = useCallback(() => {
    const params: Record<string, string | number> = { limit: 200 };
    if (selectedSiteId !== "all") params.siteId = Number(selectedSiteId);
    if (punchType !== "all") params.punchType = punchType;
    if (search.trim()) params.search = search.trim();
    if (fromDate) params.from = fromDate;
    if (toDate) params.to = toDate;
    return params;
  }, [selectedSiteId, punchType, search, fromDate, toDate]);

  const fetchSitesAndLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [sitesRes, logsRes] = await Promise.all([
        axios.get("/masters/sites").catch(() => ({ data: [] })),
        axios.get("/trushift/logs", { params: buildFilterParams() }),
      ]);
      const siteData = sitesRes.data?.data ?? sitesRes.data;
      setSites(Array.isArray(siteData) ? siteData : []);

      const logsPayload = logsRes.data?.data ?? logsRes.data;
      setLogs(Array.isArray(logsPayload?.logs) ? logsPayload.logs : []);
      if (logsPayload?.summary) {
        setSummary(logsPayload.summary);
      }
    } catch (err: any) {
      setError(err?.message || err?.response?.data?.error?.message || err?.response?.data?.message || "Failed to load GPS punch logs.");
      setLogs([]);
    } finally {
      setLoading(false);
    }
  }, [buildFilterParams]);

  useEffect(() => {
    void fetchSitesAndLogs();
  }, [fetchSitesAndLogs]);

  // Resolve selfie preview image (Cloudinary HTTPS vs authenticated local endpoint)
  useEffect(() => {
    let objectUrl: string | null = null;
    let active = true;

    const loadPhoto = async () => {
      if (!previewLog || !previewLog.photoUrl || previewLog.photoUrl === "/regularized") {
        setPreviewImageSrc(null);
        return;
      }
      if (/^https?:\/\//i.test(previewLog.photoUrl) || previewLog.photoUrl.startsWith("data:")) {
        setPreviewImageSrc(previewLog.photoUrl);
        return;
      }

      setLoadingPhoto(true);
      try {
        const res = await axios.get(previewLog.photoUrl, { responseType: "blob" });
        if (!active) return;
        objectUrl = URL.createObjectURL(res.data);
        setPreviewImageSrc(objectUrl);
      } catch {
        if (active) setPreviewImageSrc(null);
      } finally {
        if (active) setLoadingPhoto(false);
      }
    };

    void loadPhoto();

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [previewLog]);

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const res = await axios.get("/trushift/logs/export", {
        params: buildFilterParams(),
        responseType: "blob",
      });
      const url = URL.createObjectURL(res.data);
      const link = document.createElement("a");
      link.href = url;
      link.download = `trushift-logs-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      alert(err?.message || err?.response?.data?.error?.message || err?.response?.data?.message || "Failed to export attendance logs CSV.");
    } finally {
      setExporting(false);
    }
  };

  const displayedLogs = logs.filter((log) => {
    if (geofenceFilter === "valid") return Boolean(log.geofenceVerified);
    if (geofenceFilter === "breach") return !log.geofenceVerified;
    return true;
  });

  const breachCount = Math.max(0, summary.total - summary.verified);

  return (
    <Page title="Trushift - Geotagged Check-in Logs">
      <div className="space-y-6 p-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-gray-200 dark:border-gray-800 pb-5">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-100 flex items-center gap-2">
              Geotagged Check-in Logs
              <Badge className="bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-400">
                Live GPS &amp; Selfie Audit
              </Badge>
            </h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Audit employee GPS coordinates, site radius distance checks, GPS accuracy, and selfie verification photos
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outlined"
              onClick={() => void fetchSitesAndLogs()}
              className="flex items-center gap-1.5 text-xs"
            >
              <ArrowPathIcon className="w-4 h-4" />
              Refresh
            </Button>
            <Button
              variant="outlined"
              disabled={exporting || logs.length === 0}
              onClick={() => void handleExportCsv()}
              className="flex items-center gap-1.5 text-xs"
            >
              <ArrowDownTrayIcon className="w-4 h-4" />
              {exporting ? "Exporting..." : "Export Audit CSV"}
            </Button>
          </div>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between">
            <div className="flex items-center gap-2 font-medium">
              <ExclamationTriangleIcon className="w-4 h-4" />
              <span>{error}</span>
            </div>
            <Button variant="outlined" onClick={() => void fetchSitesAndLogs()} className="text-xs">
              Retry
            </Button>
          </div>
        )}

        {/* Summary KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card className="p-4 border border-gray-200 dark:border-gray-800 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-gray-500 dark:text-gray-400">
                Total Punches Logged
              </span>
              <div className="p-2 rounded-lg text-indigo-600 bg-indigo-50 dark:bg-indigo-900/30">
                <ClockIcon className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-2 text-2xl font-bold text-gray-900 dark:text-gray-100">
              {loading ? "—" : summary.total}
            </div>
            <div className="text-xs text-gray-500 mt-1">
              {summary.checkIns} check-ins • {summary.checkOuts} check-outs
            </div>
          </Card>

          <Card className="p-4 border border-gray-200 dark:border-gray-800 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-gray-500 dark:text-gray-400">
                Inside Geofence
              </span>
              <div className="p-2 rounded-lg text-emerald-600 bg-emerald-50 dark:bg-emerald-900/30">
                <CheckCircleIcon className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-2 text-2xl font-bold text-gray-900 dark:text-gray-100">
              {loading ? "—" : summary.verified}
            </div>
            <div className="text-xs text-gray-500 mt-1">GPS + selfie verified</div>
          </Card>

          <Card className="p-4 border border-gray-200 dark:border-gray-800 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-gray-500 dark:text-gray-400">
                Exceptions / Overrides
              </span>
              <div className="p-2 rounded-lg text-rose-600 bg-rose-50 dark:bg-rose-900/30">
                <XCircleIcon className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-2 text-2xl font-bold text-gray-900 dark:text-gray-100">
              {loading ? "—" : breachCount}
            </div>
            <div className="text-xs text-gray-500 mt-1">Outside boundary or flagged</div>
          </Card>
        </div>

        {/* Search & Filters */}
        <Card className="p-4 border border-gray-200 dark:border-gray-800 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-1 min-w-[220px] max-w-sm">
            <div className="relative w-full">
              <MagnifyingGlassIcon className="w-4 h-4 absolute left-3 top-2.5 text-gray-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by staff name, username, site..."
                className="w-full pl-9 pr-4 py-1.5 text-xs rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1.5">
              <BuildingOffice2Icon className="w-4 h-4 text-gray-400" />
              <Select
                value={selectedSiteId}
                onChange={(e) => setSelectedSiteId(e.target.value)}
                className="rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 py-1.5 px-2.5 text-xs text-gray-700 dark:text-gray-300"
              >
                <option value="all">All Sites</option>
                {sites.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.code})
                  </option>
                ))}
              </Select>
            </div>

            <Select
              value={punchType}
              onChange={(e) => setPunchType(e.target.value)}
              className="rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 py-1.5 px-2.5 text-xs text-gray-700 dark:text-gray-300"
            >
              <option value="all">All Punch Types</option>
              <option value="check_in">Check-in</option>
              <option value="check_out">Check-out</option>
            </Select>

            <Select
              value={geofenceFilter}
              onChange={(e) => setGeofenceFilter(e.target.value)}
              className="rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 py-1.5 px-2.5 text-xs text-gray-700 dark:text-gray-300"
            >
              <option value="all">All Statuses</option>
              <option value="valid">Verified Only</option>
              <option value="breach">Outside / Override</option>
            </Select>

            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              title="From Date"
              className="rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 py-1.5 px-2.5 text-xs text-gray-700 dark:text-gray-300"
            />
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              title="To Date"
              className="rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 py-1.5 px-2.5 text-xs text-gray-700 dark:text-gray-300"
            />
          </div>
        </Card>

        {/* Punch Logs Table */}
        <Card className="border border-gray-200 dark:border-gray-800 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-gray-600 dark:text-gray-400">
              <thead className="bg-gray-50 dark:bg-gray-800 text-gray-700 dark:text-gray-300 font-semibold uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4">Staff Member</th>
                  <th className="py-3 px-4">Site</th>
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4">GPS &amp; Accuracy</th>
                  <th className="py-3 px-4">Distance Check</th>
                  <th className="py-3 px-4">Telemetry &amp; Selfie</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-gray-400">
                      Loading GPS &amp; selfie logs...
                    </td>
                  </tr>
                ) : displayedLogs.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-gray-500">
                      No check-in logs match the current filters.
                    </td>
                  </tr>
                ) : (
                  displayedLogs.map((log) => {
                    const punchedDate = new Date(log.punchedAt);
                    const dist = Math.round(Number(log.distanceMeters || 0));
                    const radius = Number(log.geofenceRadiusMeters || 200);
                    return (
                      <tr key={log.uuid} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                        <td className="py-3 px-4">
                          <div className="font-semibold text-gray-900 dark:text-gray-100">
                            {log.staffName}
                          </div>
                          <div className="text-[11px] text-gray-500">
                            @{log.username} • {log.roleName || "Staff"}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-medium text-gray-800 dark:text-gray-200">
                            {log.siteName}
                          </div>
                          <div className="text-[11px] font-mono text-gray-500">{log.siteCode}</div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-mono text-indigo-600 font-medium">
                            {punchedDate.toLocaleTimeString("en-IN", {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </div>
                          <div className="text-[11px] text-gray-500">
                            {punchedDate.toLocaleDateString("en-IN", {
                              day: "2-digit",
                              month: "short",
                              year: "numeric",
                            })}{" "}
                            • {log.punchType === "check_out" ? "Check-out" : "Check-in"}
                          </div>
                        </td>
                        <td className="py-3 px-4 font-mono text-[11px]">
                          <div className="inline-flex items-center gap-1">
                            <MapPinIcon className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                            <span>
                              {Number(log.latitude).toFixed(5)}, {Number(log.longitude).toFixed(5)}
                            </span>
                          </div>
                          <div className="text-[10px] text-gray-400 mt-0.5">
                            {log.gpsAccuracyMeters !== null && log.gpsAccuracyMeters !== undefined
                              ? `Accuracy ±${Math.round(Number(log.gpsAccuracyMeters))}m`
                              : "Web / Legacy Fix"}
                            {log.syncSource === "offline_delayed" ? " • Offline Synced" : ""}
                          </div>
                        </td>
                        <td className="py-3 px-4 font-mono text-xs">
                          {log.geofenceVerified
                            ? `Inside (${dist}m / ${radius}m)`
                            : `Outside (${dist}m / ${radius}m)`}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setPreviewLog(log)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 text-[11px] font-semibold hover:bg-indigo-100 transition"
                            >
                              <CameraIcon className="w-3.5 h-3.5" />
                              {log.photoUrl === "/regularized" ? "Details" : "Selfie"}
                            </button>
                            {log.livenessVerified && (
                              <span
                                title="ML Kit Liveness Verified"
                                className="inline-flex items-center gap-0.5 text-[10px] text-emerald-600 font-semibold"
                              >
                                <ShieldCheckIcon className="w-3.5 h-3.5" />
                                Liveness
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          {log.syncSource === "regularization" ? (
                            <Badge className="bg-blue-100 text-blue-800">Regularized</Badge>
                          ) : log.geofenceVerified ? (
                            <Badge className="bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-400">
                              Verified
                            </Badge>
                          ) : (
                            <Badge className="bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                              Override / Breach
                            </Badge>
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

        {previewLog && (
          <FormModal
            title={`Attendance Selfie & Telemetry: ${previewLog.staffName}`}
            subtitle={`${previewLog.siteName} (${previewLog.siteCode}) • ${new Date(
              previewLog.punchedAt,
            ).toLocaleString("en-IN")}`}
            icon={<CameraIcon className="w-5 h-5" />}
            onClose={() => setPreviewLog(null)}
            maxWidth="lg"
          >
            <div className="space-y-4">
              {previewLog.photoUrl === "/regularized" ? (
                <div className="p-6 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-center space-y-1">
                  <div className="text-sm font-bold text-blue-900 dark:text-blue-200">
                    Regularized Attendance Record
                  </div>
                  <p className="text-xs text-blue-700 dark:text-blue-300">
                    Approved by manager without live camera selfie capture.
                  </p>
                </div>
              ) : loadingPhoto ? (
                <div className="py-12 text-center text-xs text-gray-400">
                  Loading authenticated attendance selfie...
                </div>
              ) : previewImageSrc ? (
                <div className="rounded-xl overflow-hidden border border-gray-200 dark:border-gray-700 bg-black/5 flex justify-center max-h-[380px]">
                  <img
                    src={previewImageSrc}
                    alt={`${previewLog.staffName} check-in selfie`}
                    className="max-h-[380px] object-contain"
                  />
                </div>
              ) : (
                <div className="p-6 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-center text-xs text-amber-800 dark:text-amber-200">
                  Selfie preview unavailable or photo expired.
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-2.5 rounded-lg bg-gray-50 dark:bg-dark-800">
                  <div className="text-[10px] uppercase text-gray-400 font-bold">Punch Type</div>
                  <div className="font-semibold text-gray-900 dark:text-gray-100 mt-0.5">
                    {previewLog.punchType === "check_out" ? "Check-out" : "Check-in"}
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-gray-50 dark:bg-dark-800">
                  <div className="text-[10px] uppercase text-gray-400 font-bold">Distance / Radius</div>
                  <div className="font-mono font-semibold text-gray-900 dark:text-gray-100 mt-0.5">
                    {Math.round(Number(previewLog.distanceMeters))}m / {previewLog.geofenceRadiusMeters}m
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-gray-50 dark:bg-dark-800">
                  <div className="text-[10px] uppercase text-gray-400 font-bold">GPS Accuracy</div>
                  <div className="font-mono font-semibold text-gray-900 dark:text-gray-100 mt-0.5">
                    {previewLog.gpsAccuracyMeters !== null && previewLog.gpsAccuracyMeters !== undefined
                      ? `±${Math.round(Number(previewLog.gpsAccuracyMeters))}m`
                      : "N/A"}
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-gray-50 dark:bg-dark-800">
                  <div className="text-[10px] uppercase text-gray-400 font-bold">Liveness Check</div>
                  <div className="font-semibold text-gray-900 dark:text-gray-100 mt-0.5">
                    {previewLog.livenessVerified ? "ML Kit Passed" : "Not Reported"}
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-gray-50 dark:bg-dark-800">
                  <div className="text-[10px] uppercase text-gray-400 font-bold">Integrity / Sync</div>
                  <div className="font-semibold text-gray-900 dark:text-gray-100 mt-0.5">
                    {previewLog.integrityStatus || "clean"} ({previewLog.syncSource || "online"})
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-gray-50 dark:bg-dark-800">
                  <div className="text-[10px] uppercase text-gray-400 font-bold">Coordinates</div>
                  <a
                    href={`https://maps.google.com/?q=${previewLog.latitude},${previewLog.longitude}`}
                    target="_blank"
                    rel="noreferrer"
                    className="font-mono text-indigo-600 hover:underline mt-0.5 block truncate"
                  >
                    {Number(previewLog.latitude).toFixed(5)}, {Number(previewLog.longitude).toFixed(5)}
                  </a>
                </div>
              </div>

              {previewLog.remarks && (
                <div className="p-3 rounded-lg bg-gray-50 dark:bg-dark-800 text-xs text-gray-700 dark:text-gray-300">
                  <span className="font-semibold">Remarks: </span>
                  {previewLog.remarks}
                </div>
              )}

              <div className="flex justify-end pt-2">
                <Button variant="outlined" onClick={() => setPreviewLog(null)}>
                  Close
                </Button>
              </div>
            </div>
          </FormModal>
        )}
      </div>
    </Page>
  );
}
