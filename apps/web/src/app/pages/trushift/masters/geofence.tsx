import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router";
import { Page } from "@/components/shared/Page";
import { Card, Button, Badge } from "@/components/ui";
import axios from "@/utils/axios";
import {
  MapPinIcon,
  BuildingOffice2Icon,
  ShieldCheckIcon,
  PencilSquareIcon,
  ArrowTopRightOnSquareIcon,
  ArrowPathIcon,
  ExclamationTriangleIcon,
  SignalIcon,
} from "@heroicons/react/24/outline";
import {
  FormModal,
  FormSection,
  FormActions,
  FormInput,
  FormSelect,
} from "../../realty/_shared/FormModal";

interface SiteGeofence {
  id: number;
  code: string;
  name: string;
  companyName?: string | null;
  latitude?: string | number | null;
  longitude?: string | number | null;
  geofenceRadius?: number;
  maxAccuracyMeters?: number;
  allowOfflinePunch?: boolean;
  shiftId?: number | null;
  status: string;
}

interface ShiftOption {
  id: number;
  code: string;
  name: string;
  startTime: string;
  endTime: string;
}

export default function TrushiftGeofenceMasterPage() {
  const [sites, setSites] = useState<SiteGeofence[]>([]);
  const [shifts, setShifts] = useState<ShiftOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [editingSite, setEditingSite] = useState<SiteGeofence | null>(null);
  const [saving, setSaving] = useState(false);
  const [policyForm, setPolicyForm] = useState({
    geofenceRadius: 200,
    maxAccuracyMeters: 30,
    allowOfflinePunch: false,
    shiftId: "" as string | number,
  });

  const fetchSitesAndShifts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [sitesRes, shiftsRes] = await Promise.all([
        axios.get("/masters/sites?includeInactive=true"),
        axios.get("/trushift/shifts").catch(() => ({ data: [] })),
      ]);
      const sitePayload = sitesRes.data?.data ?? sitesRes.data;
      const shiftPayload = shiftsRes.data?.data ?? shiftsRes.data;
      setSites(Array.isArray(sitePayload) ? sitePayload : []);
      setShifts(Array.isArray(shiftPayload) ? shiftPayload : []);
    } catch (err: any) {
      setError(
        err?.message || err?.response?.data?.error?.message || err?.response?.data?.message || "Failed to load site geofence settings.",
      );
      setSites([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchSitesAndShifts();
  }, [fetchSitesAndShifts]);

  const handleOpenPolicyModal = (site: SiteGeofence) => {
    setEditingSite(site);
    setPolicyForm({
      geofenceRadius: site.geofenceRadius || 200,
      maxAccuracyMeters: site.maxAccuracyMeters ?? 30,
      allowOfflinePunch: Boolean(site.allowOfflinePunch),
      shiftId: site.shiftId ? String(site.shiftId) : "",
    });
  };

  const handleSavePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSite) return;
    setSaving(true);
    try {
      await axios.patch(`/masters/sites/${editingSite.id}`, {
        geofenceRadius: Math.max(50, Math.min(5000, Number(policyForm.geofenceRadius) || 200)),
        maxAccuracyMeters: Math.max(5, Math.min(500, Number(policyForm.maxAccuracyMeters) || 30)),
        allowOfflinePunch: Boolean(policyForm.allowOfflinePunch),
        shiftId: policyForm.shiftId ? Number(policyForm.shiftId) : null,
      });
      setEditingSite(null);
      await fetchSitesAndShifts();
    } catch (err: any) {
      alert(err?.message || err?.response?.data?.error?.message || err?.response?.data?.message || "Failed to update geofence policy.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Page title="Trushift - Site Geofence Settings">
      <div className="space-y-6 p-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-gray-200 dark:border-gray-800 pb-5">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-100 flex items-center gap-2">
              Site Geofence Settings
              <Badge className="bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-400">
                GPS Geofence Policy
              </Badge>
            </h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Configure GPS coordinates, boundary radii, max GPS accuracy limits, and offline policy per site
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outlined"
              onClick={() => void fetchSitesAndShifts()}
              className="flex items-center gap-1.5 text-xs"
            >
              <ArrowPathIcon className="w-4 h-4" />
              Refresh Sites
            </Button>
            <Link to="/masters/sites">
              <Button className="bg-indigo-600 hover:bg-indigo-700 text-white flex items-center gap-1.5 text-xs">
                <BuildingOffice2Icon className="w-4 h-4" />
                Manage Sites &amp; Map Pins
              </Button>
            </Link>
          </div>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 font-medium">
              <ExclamationTriangleIcon className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
            <Button variant="outlined" onClick={() => void fetchSitesAndShifts()} className="text-xs">
              Retry
            </Button>
          </div>
        )}

        {loading ? (
          <Card className="p-12 text-center border border-gray-200 dark:border-gray-800">
            <div className="inline-flex items-center gap-2 text-xs text-gray-500">
              <span className="size-4 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
              <span>Loading site geofence policies...</span>
            </div>
          </Card>
        ) : sites.length === 0 ? (
          <Card className="p-12 text-center border border-gray-200 dark:border-gray-800 space-y-3">
            <MapPinIcon className="w-10 h-10 text-gray-300 mx-auto" />
            <div className="text-sm font-semibold text-gray-800 dark:text-gray-200">
              No project sites configured yet
            </div>
            <p className="text-xs text-gray-500 max-w-md mx-auto">
              Create your construction or office project sites with GPS coordinates in Sites Master to enforce mobile geofence punches.
            </p>
            <div>
              <Link to="/masters/sites">
                <Button className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs">
                  Add First Project Site
                </Button>
              </Link>
            </div>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {sites.map((site) => {
              const linkedShift = shifts.find((s) => s.id === site.shiftId);
              const hasCoords = Boolean(site.latitude && site.longitude);
              return (
                <Card
                  key={site.id}
                  className="p-5 border border-gray-200 dark:border-gray-800 shadow-sm flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <span className="font-mono text-xs px-2 py-0.5 rounded bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 font-bold">
                        {site.code}
                      </span>
                      <Badge
                        className={
                          site.status === "inactive"
                            ? "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400"
                            : hasCoords
                            ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-400"
                            : "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300"
                        }
                      >
                        {site.status === "inactive"
                          ? "Inactive"
                          : hasCoords
                          ? "Active Geofence"
                          : "GPS Pending"}
                      </Badge>
                    </div>

                    <h3 className="text-base font-bold text-gray-900 dark:text-gray-100">
                      {site.name}
                    </h3>
                    <div className="text-xs text-indigo-600 dark:text-indigo-400 font-medium mt-0.5">
                      {site.companyName || "Direct Organization Site"}
                    </div>

                    <div className="mt-4 p-3 bg-indigo-50/50 dark:bg-indigo-950/30 rounded-lg space-y-2 border border-indigo-100 dark:border-indigo-900/50">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-gray-600 dark:text-gray-400 flex items-center gap-1">
                          <MapPinIcon className="w-3.5 h-3.5 text-indigo-600" />
                          GPS Center:
                        </span>
                        <span className="font-mono font-semibold text-gray-900 dark:text-gray-100">
                          {hasCoords
                            ? `${Number(site.latitude).toFixed(5)}, ${Number(site.longitude).toFixed(5)}`
                            : "Not Configured"}
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-xs">
                        <span className="text-gray-600 dark:text-gray-400">Allowed Radius:</span>
                        <span className="font-bold text-indigo-600 dark:text-indigo-400">
                          {site.geofenceRadius || 200} Meters
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-xs">
                        <span className="text-gray-600 dark:text-gray-400 flex items-center gap-1">
                          <SignalIcon className="w-3.5 h-3.5 text-gray-400" />
                          Max GPS Accuracy:
                        </span>
                        <span className="font-mono font-semibold text-gray-800 dark:text-gray-200">
                          ±{site.maxAccuracyMeters ?? 30}m
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-xs">
                        <span className="text-gray-600 dark:text-gray-400">Punch Policy:</span>
                        <span
                          className={`font-semibold flex items-center gap-1 ${
                            site.allowOfflinePunch
                              ? "text-amber-700 dark:text-amber-300"
                              : "text-emerald-700 dark:text-emerald-400"
                          }`}
                        >
                          <ShieldCheckIcon className="w-4 h-4" />
                          {site.allowOfflinePunch ? "Offline Override OK" : "Live Online Strict"}
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-xs pt-1 border-t border-indigo-100/80 dark:border-indigo-900/40">
                        <span className="text-gray-600 dark:text-gray-400">Default Shift:</span>
                        <span className="font-medium text-gray-800 dark:text-gray-200">
                          {linkedShift
                            ? `${linkedShift.name} (${linkedShift.startTime}-${linkedShift.endTime})`
                            : "Tenant Default"}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 pt-3 border-t border-gray-100 dark:border-gray-800 flex items-center justify-between gap-2">
                    {hasCoords ? (
                      <a
                        href={`https://www.google.com/maps?q=${site.latitude},${site.longitude}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-indigo-600 hover:text-indigo-800 font-semibold"
                      >
                        Map Pin
                        <ArrowTopRightOnSquareIcon className="w-3 h-3" />
                      </a>
                    ) : (
                      <Link
                        to="/masters/sites"
                        className="text-xs text-amber-600 hover:underline font-semibold"
                      >
                        Set GPS Coordinates
                      </Link>
                    )}

                    <div className="flex items-center gap-1">
                      <Button
                        variant="flat"
                        onClick={() => handleOpenPolicyModal(site)}
                        className="text-xs text-indigo-600"
                      >
                        <PencilSquareIcon className="w-3.5 h-3.5 mr-1" /> Policy
                      </Button>
                      <Link to="/masters/sites">
                        <Button variant="flat" className="text-xs text-gray-600 dark:text-gray-300">
                          Map &amp; Info
                        </Button>
                      </Link>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}

        {editingSite && (
          <FormModal
            title={`Geofence Policy: ${editingSite.name}`}
            subtitle={`${editingSite.code} • Update radius, GPS precision threshold, and default site shift`}
            icon={<MapPinIcon className="w-5 h-5" />}
            onClose={() => setEditingSite(null)}
            maxWidth="md"
          >
            <form onSubmit={handleSavePolicy} className="space-y-4">
              <FormSection label="GPS Boundary & Signal Strictness">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <FormInput
                    label="Geofence Radius (Meters)"
                    type="number"
                    min={50}
                    max={5000}
                    required
                    value={policyForm.geofenceRadius}
                    onChange={(e) =>
                      setPolicyForm((prev) => ({
                        ...prev,
                        geofenceRadius: Number(e.target.value),
                      }))
                    }
                  />
                  <FormInput
                    label="Max Allowed GPS Accuracy (m)"
                    type="number"
                    min={5}
                    max={500}
                    required
                    value={policyForm.maxAccuracyMeters}
                    onChange={(e) =>
                      setPolicyForm((prev) => ({
                        ...prev,
                        maxAccuracyMeters: Number(e.target.value),
                      }))
                    }
                  />
                </div>

                <FormSelect
                  label="Site Default Shift"
                  value={policyForm.shiftId}
                  onChange={(e) =>
                    setPolicyForm((prev) => ({ ...prev, shiftId: e.target.value }))
                  }
                >
                  <option value="">Use Organization Default Shift</option>
                  {shifts.map((shift) => (
                    <option key={shift.id} value={shift.id}>
                      {shift.name} ({shift.code}: {shift.startTime} - {shift.endTime})
                    </option>
                  ))}
                </FormSelect>

                <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-dark-600 bg-slate-50/70 dark:bg-dark-800/60 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={policyForm.allowOfflinePunch}
                    onChange={(e) =>
                      setPolicyForm((prev) => ({
                        ...prev,
                        allowOfflinePunch: e.target.checked,
                      }))
                    }
                    className="mt-0.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <div className="text-xs leading-tight">
                    <div className="font-semibold text-gray-800 dark:text-gray-100">
                      Allow Offline Punch Override
                    </div>
                    <div className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">
                      Enable only for remote basements or zero-network sites.
                    </div>
                  </div>
                </label>
              </FormSection>

              <FormActions>
                <Button
                  type="button"
                  variant="outlined"
                  color="neutral"
                  onClick={() => setEditingSite(null)}
                  disabled={saving}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="filled" color="primary" disabled={saving}>
                  {saving ? "Saving..." : "Save Policy"}
                </Button>
              </FormActions>
            </form>
          </FormModal>
        )}
      </div>
    </Page>
  );
}
