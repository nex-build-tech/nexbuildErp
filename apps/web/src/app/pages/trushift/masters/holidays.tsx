import { useCallback, useEffect, useState } from "react";
import { Page } from "@/components/shared/Page";
import { Card, Button, Badge, Select } from "@/components/ui";
import axios from "@/utils/axios";
import {
  PlusIcon,
  TrashIcon,
  CalendarDaysIcon,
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

interface HolidayRecord {
  id: number;
  uuid: string;
  siteId?: number | null;
  holidayDate: string;
  name: string;
  category?: string | null;
  applicableSitesLabel?: string | null;
  isPaid: boolean;
  year: number;
}

interface SiteOption {
  id: number;
  code: string;
  name: string;
}

export default function TrushiftHolidaysMasterPage() {
  const currentYear = new Date().getFullYear();
  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const [holidays, setHolidays] = useState<HolidayRecord[]>([]);
  const [sites, setSites] = useState<SiteOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    holidayDate: `${currentYear}-01-26`,
    name: "",
    category: "Public Holiday",
    siteId: "",
    isPaid: true,
  });

  const fetchHolidays = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [holRes, sitesRes] = await Promise.all([
        axios.get("/trushift/holidays", { params: { year: selectedYear } }),
        axios.get("/masters/sites").catch(() => ({ data: [] })),
      ]);
      const holData = holRes.data?.data ?? holRes.data;
      setHolidays(Array.isArray(holData) ? holData : []);
      const siteData = sitesRes.data?.data ?? sitesRes.data;
      setSites(Array.isArray(siteData) ? siteData : []);
    } catch (err: any) {
      setError(err?.message || err?.response?.data?.error?.message || err?.response?.data?.message || "Failed to load holidays calendar.");
      setHolidays([]);
    } finally {
      setLoading(false);
    }
  }, [selectedYear]);

  useEffect(() => {
    void fetchHolidays();
  }, [fetchHolidays]);

  const handleOpenAdd = () => {
    setFormError(null);
    setFormData({
      holidayDate: `${selectedYear}-08-15`,
      name: "",
      category: "Public Holiday",
      siteId: "",
      isPaid: true,
    });
    setModalOpen(true);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!formData.holidayDate || !formData.name.trim()) {
      setFormError("Holiday date and name are required.");
      return;
    }

    setSaving(true);
    try {
      const chosenSite = sites.find((s) => String(s.id) === formData.siteId);
      await axios.post("/trushift/holidays", {
        holidayDate: formData.holidayDate,
        name: formData.name.trim(),
        category: formData.category,
        ...(chosenSite
          ? { siteId: chosenSite.id, applicableSitesLabel: chosenSite.name }
          : { applicableSitesLabel: "All Sites" }),
        isPaid: Boolean(formData.isPaid),
      });
      setModalOpen(false);
      await fetchHolidays();
    } catch (err: any) {
      const msg = err?.message || err?.response?.data?.error?.message || err?.response?.data?.message || "Failed to add holiday.";
      setFormError(Array.isArray(msg) ? msg.join(", ") : msg);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (holiday: HolidayRecord) => {
    if (!confirm(`Remove "${holiday.name}" (${holiday.holidayDate}) from calendar?`)) return;
    try {
      await axios.delete(`/trushift/holidays/${holiday.id}`);
      await fetchHolidays();
    } catch (err: any) {
      alert(err?.message || err?.response?.data?.error?.message || err?.response?.data?.message || "Failed to delete holiday.");
    }
  };

  const getWeekday = (dateStr: string) => {
    const dt = new Date(`${dateStr}T00:00:00Z`);
    if (Number.isNaN(dt.getTime())) return "—";
    return dt.toLocaleDateString("en-IN", { weekday: "long", timeZone: "UTC" });
  };

  return (
    <Page title="Trushift - Holidays Calendar">
      <div className="space-y-6 p-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-gray-200 dark:border-gray-800 pb-5">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-100 flex items-center gap-2">
              Holidays Calendar ({selectedYear})
              <Badge className="bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-400">
                Payroll &amp; Muster Master
              </Badge>
            </h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Declare national, state, and site-specific holidays excluded from absenteeism deductions
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Select
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 py-1.5 px-3 text-xs font-semibold text-gray-800 dark:text-gray-200"
            >
              {[currentYear - 1, currentYear, currentYear + 1].map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </Select>
            <Button
              variant="outlined"
              onClick={() => void fetchHolidays()}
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
              Add Holiday
            </Button>
          </div>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between">
            <div className="flex items-center gap-2 font-medium">
              <ExclamationTriangleIcon className="w-4 h-4" />
              <span>{error}</span>
            </div>
            <Button variant="outlined" onClick={() => void fetchHolidays()} className="text-xs">
              Retry
            </Button>
          </div>
        )}

        {/* Holidays Table */}
        <Card className="border border-gray-200 dark:border-gray-800 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-gray-600 dark:text-gray-400">
              <thead className="bg-gray-50 dark:bg-gray-800 text-gray-700 dark:text-gray-300 font-semibold uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Day</th>
                  <th className="py-3 px-4">Holiday Name</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Applicability</th>
                  <th className="py-3 px-4">Pay Type</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-gray-400">
                      Loading holidays calendar...
                    </td>
                  </tr>
                ) : holidays.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-gray-400">
                      No holidays declared for {selectedYear}. Click &quot;Add Holiday&quot; to configure one.
                    </td>
                  </tr>
                ) : (
                  holidays.map((h) => (
                    <tr key={h.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                      <td className="py-3 px-4 font-mono font-semibold text-indigo-600">
                        {h.holidayDate}
                      </td>
                      <td className="py-3 px-4 font-medium text-gray-700 dark:text-gray-300">
                        {getWeekday(h.holidayDate)}
                      </td>
                      <td className="py-3 px-4 font-bold text-gray-900 dark:text-gray-100">
                        {h.name}
                      </td>
                      <td className="py-3 px-4">{h.category || "Public Holiday"}</td>
                      <td className="py-3 px-4 font-medium text-gray-800 dark:text-gray-200">
                        {h.applicableSitesLabel || "All Sites"}
                      </td>
                      <td className="py-3 px-4">
                        <Badge
                          className={
                            h.isPaid
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-amber-100 text-amber-800"
                          }
                        >
                          {h.isPaid ? "Paid Holiday" : "Unpaid / Optional"}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <Button
                          variant="flat"
                          onClick={() => void handleDelete(h)}
                          className="text-gray-500 hover:text-rose-600"
                        >
                          <TrashIcon className="w-4 h-4" />
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>

        {modalOpen && (
          <FormModal
            title="Declare Holiday"
            subtitle="Add a paid or site-specific holiday to the TruShift payroll calendar"
            icon={<CalendarDaysIcon className="w-5 h-5" />}
            onClose={() => setModalOpen(false)}
            maxWidth="md"
          >
            <form onSubmit={handleCreate} className="space-y-4">
              {formError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
                  {formError}
                </div>
              )}

              <FormSection label="Holiday Details">
                <FormInput
                  label="Holiday Date"
                  type="date"
                  required
                  value={formData.holidayDate}
                  onChange={(e) => setFormData((p) => ({ ...p, holidayDate: e.target.value }))}
                />
                <FormInput
                  label="Holiday Name"
                  required
                  placeholder="e.g. Independence Day"
                  value={formData.name}
                  onChange={(e) => setFormData((p) => ({ ...p, name: e.target.value }))}
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <FormSelect
                    label="Category"
                    value={formData.category}
                    onChange={(e) => setFormData((p) => ({ ...p, category: e.target.value }))}
                  >
                    <option value="Public Holiday">Public Holiday</option>
                    <option value="National Holiday">National Holiday</option>
                    <option value="State Holiday">State Holiday</option>
                    <option value="Festival">Festival</option>
                    <option value="Company Event">Company Event</option>
                  </FormSelect>
                  <FormSelect
                    label="Applicable Site"
                    value={formData.siteId}
                    onChange={(e) => setFormData((p) => ({ ...p, siteId: e.target.value }))}
                  >
                    <option value="">All Sites</option>
                    {sites.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.code})
                      </option>
                    ))}
                  </FormSelect>
                </div>

                <label className="flex items-center gap-2 text-xs text-gray-700 dark:text-gray-200 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={formData.isPaid}
                    onChange={(e) => setFormData((p) => ({ ...p, isPaid: e.target.checked }))}
                    className="rounded border-gray-300 text-indigo-600"
                  />
                  <span>Paid Holiday (included in payable days)</span>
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
                  {saving ? "Saving..." : "Add Holiday"}
                </Button>
              </FormActions>
            </form>
          </FormModal>
        )}
      </div>
    </Page>
  );
}
