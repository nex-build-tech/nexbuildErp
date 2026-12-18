import { useCallback, useEffect, useState } from "react";
import { Page } from "@/components/shared/Page";
import { Card, Button, Badge } from "@/components/ui";
import axios from "@/utils/axios";
import {
  ClockIcon,
  PlusIcon,
  PencilSquareIcon,
  TrashIcon,
  ArrowPathIcon,
  ExclamationTriangleIcon,
} from "@heroicons/react/24/outline";
import {
  FormModal,
  FormSection,
  FormActions,
  FormInput,
  FormSelect,
} from "../../realty/_shared/FormModal";

interface ShiftRecord {
  id: number;
  uuid: string;
  code: string;
  name: string;
  startTime: string;
  endTime: string;
  gracePeriodMins: number;
  halfDayAfterMins: number;
  minWorkHoursFullDay: number;
  minWorkHoursHalfDay: number;
  weeklyOffDay: number;
  attendanceMode?: "shift_wise" | "free";
  isDefault: boolean;
  status: "active" | "inactive";
  activeStaffCount: number;
}

const WEEKDAYS = [
  { value: 1, label: "Monday" },
  { value: 2, label: "Tuesday" },
  { value: 3, label: "Wednesday" },
  { value: 4, label: "Thursday" },
  { value: 5, label: "Friday" },
  { value: 6, label: "Saturday" },
  { value: 7, label: "Sunday" },
];

export default function TrushiftShiftsMasterPage() {
  const [shifts, setShifts] = useState<ShiftRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingShift, setEditingShift] = useState<ShiftRecord | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    code: "",
    name: "",
    startTime: "09:00",
    endTime: "18:00",
    gracePeriodMins: 15,
    halfDayAfterMins: 120,
    minWorkHoursFullDay: 8,
    minWorkHoursHalfDay: 4,
    weeklyOffDay: 7,
    attendanceMode: "shift_wise" as "shift_wise" | "free",
    isDefault: false,
    status: "active" as "active" | "inactive",
  });

  const fetchShifts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await axios.get("/trushift/shifts");
      const data = res.data?.data ?? res.data;
      setShifts(Array.isArray(data) ? data : []);
    } catch (err: any) {
      setError(err?.message || err?.response?.data?.error?.message || err?.response?.data?.message || "Failed to load work shifts.");
      setShifts([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchShifts();
  }, [fetchShifts]);

  const handleOpenAdd = () => {
    setEditingShift(null);
    setFormError(null);
    setFormData({
      code: "",
      name: "",
      startTime: "09:00",
      endTime: "18:00",
      gracePeriodMins: 15,
      halfDayAfterMins: 120,
      minWorkHoursFullDay: 8,
      minWorkHoursHalfDay: 4,
      weeklyOffDay: 7,
      attendanceMode: "shift_wise",
      isDefault: shifts.length === 0,
      status: "active",
    });
    setModalOpen(true);
  };

  const handleOpenEdit = (shift: ShiftRecord) => {
    setEditingShift(shift);
    setFormError(null);
    setFormData({
      code: shift.code,
      name: shift.name,
      startTime: shift.startTime,
      endTime: shift.endTime,
      gracePeriodMins: shift.gracePeriodMins,
      halfDayAfterMins: shift.halfDayAfterMins,
      minWorkHoursFullDay: Number(shift.minWorkHoursFullDay),
      minWorkHoursHalfDay: Number(shift.minWorkHoursHalfDay),
      weeklyOffDay: shift.weeklyOffDay || 7,
      attendanceMode: shift.attendanceMode === "free" ? "free" : "shift_wise",
      isDefault: Boolean(shift.isDefault),
      status: shift.status === "inactive" ? "inactive" : "active",
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!formData.code.trim() || !formData.name.trim()) {
      setFormError("Shift code and name are required.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        code: formData.code.trim().toUpperCase(),
        name: formData.name.trim(),
        startTime: formData.startTime,
        endTime: formData.endTime,
        gracePeriodMins: Number(formData.gracePeriodMins) || 0,
        halfDayAfterMins: Number(formData.halfDayAfterMins) || 120,
        minWorkHoursFullDay: Number(formData.minWorkHoursFullDay) || 8,
        minWorkHoursHalfDay: Number(formData.minWorkHoursHalfDay) || 4,
        weeklyOffDay: Number(formData.weeklyOffDay) || 7,
        attendanceMode: formData.attendanceMode,
        isDefault: Boolean(formData.isDefault),
        status: formData.status,
      };

      if (editingShift) {
        await axios.patch(`/trushift/shifts/${editingShift.id}`, payload);
      } else {
        await axios.post("/trushift/shifts", payload);
      }
      setModalOpen(false);
      await fetchShifts();
    } catch (err: any) {
      const msg = err?.message || err?.response?.data?.error?.message || err?.response?.data?.message || "Failed to save shift.";
      setFormError(Array.isArray(msg) ? msg.join(", ") : msg);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (shift: ShiftRecord) => {
    if (shift.isDefault) {
      alert("Cannot delete the default shift.");
      return;
    }
    if (!confirm(`Delete shift "${shift.name}" (${shift.code})?`)) return;
    try {
      await axios.delete(`/trushift/shifts/${shift.id}`);
      await fetchShifts();
    } catch (err: any) {
      alert(err?.message || err?.response?.data?.error?.message || err?.response?.data?.message || "Failed to delete shift.");
    }
  };

  return (
    <Page title="Trushift - Shift Timings & Rules">
      <div className="space-y-6 p-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-gray-200 dark:border-gray-800 pb-5">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-100 flex items-center gap-2">
              Shift Timings &amp; Rules
              <Badge className="bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-400">
                Master Policies
              </Badge>
            </h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Define project working hours, grace period thresholds, half-day rules, and weekly off days
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outlined"
              onClick={() => void fetchShifts()}
              className="flex items-center gap-1.5 text-xs"
            >
              <ArrowPathIcon className="w-4 h-4" />
              Refresh
            </Button>
            <Button
              onClick={handleOpenAdd}
              className="bg-indigo-600 hover:bg-indigo-700 text-white flex items-center gap-1.5 text-xs"
            >
              <PlusIcon className="w-4 h-4" />
              Create New Shift
            </Button>
          </div>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between">
            <div className="flex items-center gap-2 font-medium">
              <ExclamationTriangleIcon className="w-4 h-4" />
              <span>{error}</span>
            </div>
            <Button variant="outlined" onClick={() => void fetchShifts()} className="text-xs">
              Retry
            </Button>
          </div>
        )}

        {loading ? (
          <Card className="p-12 text-center text-xs text-gray-400">Loading work shifts...</Card>
        ) : shifts.length === 0 ? (
          <Card className="p-12 text-center text-xs text-gray-400">
            No shifts defined yet. Create your first shift policy to begin tracking late arrivals &amp; overtime.
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {shifts.map((shift) => {
              const weekOffLabel =
                WEEKDAYS.find((w) => w.value === shift.weeklyOffDay)?.label || "Sunday";
              return (
                <Card
                  key={shift.id}
                  className="p-5 border border-gray-200 dark:border-gray-800 shadow-sm flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <span className="font-mono text-xs px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300 font-bold">
                        {shift.code}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <Badge
                          className={
                            shift.attendanceMode === "free"
                              ? "bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300"
                              : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                          }
                        >
                          {shift.attendanceMode === "free" ? "Free (Hours)" : "Shift-wise"}
                        </Badge>
                        {shift.isDefault && (
                          <Badge className="bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300">
                            Default
                          </Badge>
                        )}
                        <Badge
                          className={
                            shift.status === "active"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-gray-200 text-gray-700"
                          }
                        >
                          {shift.status}
                        </Badge>
                      </div>
                    </div>

                    <h3 className="text-base font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2">
                      <ClockIcon className="w-5 h-5 text-indigo-600" />
                      {shift.name}
                    </h3>

                    <div className="mt-4 p-3 rounded-lg bg-gray-50 dark:bg-gray-800/60 flex items-center justify-between">
                      <div>
                        <div className="text-[11px] text-gray-500 uppercase font-semibold">
                          Shift Timing
                        </div>
                        <div className="text-sm font-bold text-gray-900 dark:text-gray-100 mt-0.5">
                          {shift.startTime} - {shift.endTime}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-[11px] text-gray-500 uppercase font-semibold">
                          Full Day Target
                        </div>
                        <div className="text-sm font-bold text-gray-900 dark:text-gray-100 mt-0.5">
                          {shift.minWorkHoursFullDay} Hours
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 space-y-2 text-xs text-gray-600 dark:text-gray-400">
                      <div className="flex justify-between">
                        <span>Attendance Evaluation:</span>
                        <span className="font-semibold text-gray-800 dark:text-gray-200">
                          {shift.attendanceMode === "free"
                            ? `Free (${shift.minWorkHoursFullDay}h = Present)`
                            : "Shift-wise (Start + Grace)"}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Grace Period Allowed:</span>
                        <span className="font-semibold text-gray-800 dark:text-gray-200">
                          {shift.attendanceMode === "free" ? "Ignored (Free mode)" : `${shift.gracePeriodMins} Minutes`}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Half-Day Threshold:</span>
                        <span className="font-semibold text-gray-800 dark:text-gray-200">
                          Late &gt; {shift.halfDayAfterMins} Mins (Min {shift.minWorkHoursHalfDay}h)
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Shift Reference Off:</span>
                        <span className="font-semibold text-gray-800 dark:text-gray-200">
                          {weekOffLabel} (Ref only)
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Assigned Employees:</span>
                        <span className="font-bold text-indigo-600">
                          {shift.activeStaffCount} Staff
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-6 pt-4 border-t border-gray-100 dark:border-gray-800 flex items-center justify-end gap-2">
                    <Button
                      variant="flat"
                      onClick={() => handleOpenEdit(shift)}
                      className="text-xs text-gray-600 hover:text-indigo-600"
                    >
                      <PencilSquareIcon className="w-4 h-4 mr-1" /> Edit
                    </Button>
                    {!shift.isDefault && (
                      <Button
                        variant="flat"
                        onClick={() => void handleDelete(shift)}
                        className="text-xs text-rose-600"
                      >
                        <TrashIcon className="w-4 h-4" />
                      </Button>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        )}

        {modalOpen && (
          <FormModal
            title={editingShift ? `Edit Shift: ${editingShift.name}` : "Create Work Shift"}
            subtitle="Configure attendance timing windows, grace period, and weekly off"
            icon={<ClockIcon className="w-5 h-5" />}
            onClose={() => setModalOpen(false)}
            maxWidth="lg"
          >
            <form onSubmit={handleSave} className="space-y-4">
              {formError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
                  {formError}
                </div>
              )}

              <FormSection label="Shift Identity & Hours">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <FormInput
                    label="Shift Code"
                    required
                    placeholder="e.g. SHIFT-GEN"
                    value={formData.code}
                    onChange={(e) => setFormData((p) => ({ ...p, code: e.target.value }))}
                  />
                  <FormInput
                    label="Shift Name"
                    required
                    placeholder="e.g. General Site Shift"
                    value={formData.name}
                    onChange={(e) => setFormData((p) => ({ ...p, name: e.target.value }))}
                  />
                  <FormInput
                    label="Start Time (HH:mm)"
                    type="time"
                    required
                    value={formData.startTime}
                    onChange={(e) => setFormData((p) => ({ ...p, startTime: e.target.value }))}
                  />
                  <FormInput
                    label="End Time (HH:mm)"
                    type="time"
                    required
                    value={formData.endTime}
                    onChange={(e) => setFormData((p) => ({ ...p, endTime: e.target.value }))}
                  />
                </div>
              </FormSection>

              <FormSection label="Compliance & Threshold Rules">
                <div className="mb-3">
                  <FormSelect
                    label="Attendance Mode"
                    value={formData.attendanceMode}
                    onChange={(e) =>
                      setFormData((p) => ({
                        ...p,
                        attendanceMode: e.target.value as "shift_wise" | "free",
                      }))
                    }
                  >
                    <option value="shift_wise">Shift-wise (Fixed Start Time &amp; Grace Period)</option>
                    <option value="free">Free / Hours-based (Present if Full-Day Hours Completed)</option>
                  </FormSelect>
                  <p className="text-[11px] text-gray-500 mt-1">
                    {formData.attendanceMode === "free"
                      ? "Workers with flexible site timings are marked Present (never Late) as long as they complete the Full Day Target hours."
                      : "Workers are marked Late if check-in exceeds Start Time + Grace Period."}
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <FormInput
                    label="Grace Period (Mins)"
                    type="number"
                    min={0}
                    max={120}
                    value={formData.gracePeriodMins}
                    onChange={(e) =>
                      setFormData((p) => ({ ...p, gracePeriodMins: Number(e.target.value) }))
                    }
                  />
                  <FormInput
                    label="Half-Day Late Threshold (Mins)"
                    type="number"
                    min={15}
                    max={360}
                    value={formData.halfDayAfterMins}
                    onChange={(e) =>
                      setFormData((p) => ({ ...p, halfDayAfterMins: Number(e.target.value) }))
                    }
                  />
                  <FormInput
                    label="Full Day Target (Hours)"
                    type="number"
                    step="0.5"
                    min={1}
                    max={24}
                    value={formData.minWorkHoursFullDay}
                    onChange={(e) =>
                      setFormData((p) => ({ ...p, minWorkHoursFullDay: Number(e.target.value) }))
                    }
                  />
                  <FormInput
                    label="Half Day Minimum (Hours)"
                    type="number"
                    step="0.5"
                    min={1}
                    max={12}
                    value={formData.minWorkHoursHalfDay}
                    onChange={(e) =>
                      setFormData((p) => ({ ...p, minWorkHoursHalfDay: Number(e.target.value) }))
                    }
                  />
                  <FormSelect
                    label="Default Off Reference (Staff WO is set per-user by Admin)"
                    value={formData.weeklyOffDay}
                    onChange={(e) =>
                      setFormData((p) => ({ ...p, weeklyOffDay: Number(e.target.value) }))
                    }
                  >
                    {WEEKDAYS.map((w) => (
                      <option key={w.value} value={w.value}>
                        {w.label}
                      </option>
                    ))}
                  </FormSelect>
                  <FormSelect
                    label="Status"
                    value={formData.status}
                    onChange={(e) =>
                      setFormData((p) => ({
                        ...p,
                        status: e.target.value as "active" | "inactive",
                      }))
                    }
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </FormSelect>
                </div>

                <label className="flex items-center gap-2 text-xs text-gray-700 dark:text-gray-200 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={formData.isDefault}
                    onChange={(e) => setFormData((p) => ({ ...p, isDefault: e.target.checked }))}
                    className="rounded border-gray-300 text-indigo-600"
                  />
                  <span>Set as Default Organization Shift</span>
                </label>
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
                <Button type="submit" variant="filled" color="primary" disabled={saving}>
                  {saving ? "Saving..." : editingShift ? "Save Shift" : "Create Shift"}
                </Button>
              </FormActions>
            </form>
          </FormModal>
        )}
      </div>
    </Page>
  );
}
