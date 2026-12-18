import { useCallback, useEffect, useState } from "react";
import { Page } from "@/components/shared/Page";
import { Card, Button, Badge, Select } from "@/components/ui";
import axios from "@/utils/axios";
import {
  ArrowDownTrayIcon,
  CurrencyRupeeIcon,
  ClockIcon,
  ExclamationTriangleIcon,
  ArrowTrendingUpIcon,
  ArrowPathIcon,
  BuildingOffice2Icon,
  LockClosedIcon,
} from "@heroicons/react/24/outline";
import { TablePagination, usePagination } from "../../realty/_shared/TablePagination";

interface PayrollRow {
  userId: number;
  empCode: string;
  name: string;
  role: string;
  site: string;
  payableDays: number;
  totalWorkHrs: number;
  overtimeHrs: number;
  lateMarks: number;
  baseSalary: number;
  overtimePay: number;
  lateDeduction: number;
  netPayable: number;
}

interface PayrollSummary {
  totalManHours: number;
  totalOvertimeHours: number;
  totalNetPayable: number;
  totalDeductions: number;
}

interface SiteOption {
  id: number;
  code: string;
  name: string;
}

function escapeCsvCell(value: string | number): string {
  const s = String(value ?? "");
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export default function TrushiftAnalyticsPage() {
  const defaultMonth = new Date().toISOString().slice(0, 7);
  const [selectedMonth, setSelectedMonth] = useState(defaultMonth);
  const [selectedSiteId, setSelectedSiteId] = useState("all");

  const [sites, setSites] = useState<SiteOption[]>([]);
  const [isLocked, setIsLocked] = useState(false);
  const [summary, setSummary] = useState<PayrollSummary>({
    totalManHours: 0,
    totalOvertimeHours: 0,
    totalNetPayable: 0,
    totalDeductions: 0,
  });
  const [rows, setRows] = useState<PayrollRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const pagination = usePagination(rows, 20);
  const { setCurrentPage } = pagination;

  const fetchAnalytics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params: Record<string, string | number> = { month: selectedMonth };
      if (selectedSiteId !== "all") params.siteId = Number(selectedSiteId);

      const [sitesRes, analyticsRes] = await Promise.all([
        axios.get("/masters/sites").catch(() => ({ data: [] })),
        axios.get("/trushift/analytics/payroll", { params }),
      ]);

      const sData = sitesRes.data?.data ?? sitesRes.data;
      setSites(Array.isArray(sData) ? sData : []);

      const aData = analyticsRes.data?.data ?? analyticsRes.data;
      setIsLocked(Boolean(aData?.isLocked));
      if (aData?.summary) {
        setSummary(aData.summary);
      }
      setRows(Array.isArray(aData?.rows) ? aData.rows : []);
    } catch (err: any) {
      setError(err?.message || err?.response?.data?.error?.message || err?.response?.data?.message || "Failed to load attendance & wage analytics.");
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [selectedMonth, selectedSiteId]);

  useEffect(() => {
    setCurrentPage(1);
  }, [selectedMonth, selectedSiteId, setCurrentPage]);

  useEffect(() => {
    void fetchAnalytics();
  }, [fetchAnalytics]);

  const handleExportPayrollCsv = () => {
    if (rows.length === 0) return;
    const headers = [
      "Emp Code",
      "Name",
      "Role",
      "Site",
      "Payable Days",
      "Work Hrs",
      "Overtime Hrs",
      "Late Marks",
      "Base Pay (INR)",
      "Overtime Pay (INR)",
      "Late Deductions (INR)",
      "Net Payable (INR)",
    ];
    const lines = [
      headers.map(escapeCsvCell).join(","),
      ...rows.map((r) =>
        [
          r.empCode,
          r.name,
          r.role,
          r.site,
          r.payableDays,
          r.totalWorkHrs,
          r.overtimeHrs,
          r.lateMarks,
          r.baseSalary,
          r.overtimePay,
          r.lateDeduction,
          r.netPayable,
        ]
          .map(escapeCsvCell)
          .join(","),
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `trushift-payroll-${selectedMonth}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const analyticsSummaryCards = [
    {
      title: "Total Net Payroll Payable",
      value: loading ? "—" : `₹${Math.round(summary.totalNetPayable).toLocaleString("en-IN")}`,
      subtitle: `${rows.length} Staff • ${selectedMonth}`,
      icon: CurrencyRupeeIcon,
      color: "text-emerald-600 bg-emerald-50 dark:bg-emerald-900/30",
    },
    {
      title: "Total Man-Hours Logged",
      value: loading ? "—" : `${Math.round(summary.totalManHours).toLocaleString("en-IN")} hrs`,
      subtitle: "Verified work duration",
      icon: ClockIcon,
      color: "text-indigo-600 bg-indigo-50 dark:bg-indigo-900/30",
    },
    {
      title: "Overtime Hours Accrued",
      value: loading ? "—" : `${Number(summary.totalOvertimeHours || 0).toFixed(1)} hrs`,
      subtitle: "Approved extra shift work",
      icon: ArrowTrendingUpIcon,
      color: "text-purple-600 bg-purple-50 dark:bg-purple-900/30",
    },
    {
      title: "Late Attendance Deductions",
      value: loading ? "—" : `₹${Math.round(summary.totalDeductions).toLocaleString("en-IN")}`,
      subtitle: "Grace threshold (>3 late marks)",
      icon: ExclamationTriangleIcon,
      color: "text-amber-600 bg-amber-50 dark:bg-amber-900/30",
    },
  ];

  return (
    <Page title="Trushift - Attendance & Wage Analytics">
      <div className="space-y-6 p-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-gray-200 dark:border-gray-800 pb-5">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-100 flex items-center gap-2">
              Attendance &amp; Wage Analytics
              <Badge
                className={
                  isLocked
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-400"
                }
              >
                {isLocked ? "Muster Locked" : "Live Payroll Preview"}
              </Badge>
            </h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Calculate payable days, overtime remuneration, late penalties, and export payroll CSV
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outlined"
              onClick={() => void fetchAnalytics()}
              className="flex items-center gap-1.5 text-xs"
            >
              <ArrowPathIcon className="w-4 h-4" />
              Refresh
            </Button>
            <Button
              disabled={rows.length === 0}
              onClick={handleExportPayrollCsv}
              className="bg-indigo-600 hover:bg-indigo-700 text-white flex items-center gap-1.5 text-xs"
            >
              <ArrowDownTrayIcon className="w-4 h-4" />
              Export Payroll CSV
            </Button>
          </div>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between">
            <div className="flex items-center gap-2 font-medium">
              <ExclamationTriangleIcon className="w-4 h-4" />
              <span>{error}</span>
            </div>
            <Button variant="outlined" onClick={() => void fetchAnalytics()} className="text-xs">
              Retry
            </Button>
          </div>
        )}

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {analyticsSummaryCards.map((kpi, idx) => {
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

        {/* Wage Calculation Table */}
        <Card className="border border-gray-200 dark:border-gray-800 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-gray-100 dark:border-gray-800 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2">
                Monthly Wage Calculation Summary ({selectedMonth})
                {isLocked && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                    <LockClosedIcon className="w-3.5 h-3.5" /> Locked
                  </span>
                )}
              </h2>
              <p className="text-xs text-gray-500">
                Computed from verified geofenced punches, approved leaves, holidays, weekly offs &amp; OT hours
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5">
                <BuildingOffice2Icon className="w-4 h-4 text-gray-400" />
                <Select
                  value={selectedSiteId}
                  onChange={(e) => setSelectedSiteId(e.target.value)}
                  className="rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 py-1.5 px-2.5 text-xs text-gray-800 dark:text-gray-200"
                >
                  <option value="all">All Sites</option>
                  {sites.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.code})
                    </option>
                  ))}
                </Select>
              </div>
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 py-1.5 px-3 text-xs font-semibold text-gray-900 dark:text-gray-100"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-gray-600 dark:text-gray-400">
              <thead className="bg-gray-50 dark:bg-gray-800 text-gray-700 dark:text-gray-300 font-semibold uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4">Staff Member</th>
                  <th className="py-3 px-4">Site Location</th>
                  <th className="py-3 px-4 text-center">Payable Days</th>
                  <th className="py-3 px-4 text-center">Work Hrs</th>
                  <th className="py-3 px-4 text-center">OT Hrs</th>
                  <th className="py-3 px-4 text-center">Late Marks</th>
                  <th className="py-3 px-4">Base Pay (₹)</th>
                  <th className="py-3 px-4">OT Pay (₹)</th>
                  <th className="py-3 px-4">Deductions (₹)</th>
                  <th className="py-3 px-4 font-bold text-indigo-700">Net Payable (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {loading ? (
                  <tr>
                    <td colSpan={10} className="py-10 text-center text-gray-400">
                      Calculating wage &amp; overtime payroll analytics...
                    </td>
                  </tr>
                ) : rows.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-10 text-center text-gray-400">
                      No staff wage records available for {selectedMonth}.
                    </td>
                  </tr>
                ) : (
                  pagination.paginatedItems.map((p) => (
                    <tr key={p.userId} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-gray-900 dark:text-gray-100">
                          {p.name}
                        </div>
                        <div className="text-[11px] text-gray-500 font-mono">
                          {p.empCode} • {p.role}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-medium text-gray-800 dark:text-gray-200">
                        {p.site}
                      </td>
                      <td className="py-3 px-4 text-center font-bold text-emerald-600 bg-emerald-50/40">
                        {p.payableDays}
                      </td>
                      <td className="py-3 px-4 text-center font-mono">{p.totalWorkHrs}h</td>
                      <td className="py-3 px-4 text-center font-semibold text-purple-600">
                        {p.overtimeHrs}h
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span
                          className={
                            p.lateMarks > 3 ? "text-rose-600 font-bold" : "text-gray-600"
                          }
                        >
                          {p.lateMarks}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono">
                        ₹{Number(p.baseSalary || 0).toLocaleString("en-IN")}
                      </td>
                      <td className="py-3 px-4 font-mono text-purple-700">
                        +₹{Number(p.overtimePay || 0).toLocaleString("en-IN")}
                      </td>
                      <td className="py-3 px-4 font-mono text-rose-600">
                        -₹{Number(p.lateDeduction || 0).toLocaleString("en-IN")}
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-indigo-700 bg-indigo-50/50 dark:bg-indigo-950/30">
                        ₹{Number(p.netPayable || 0).toLocaleString("en-IN")}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          {!loading && rows.length > 0 && <TablePagination pagination={pagination} />}
        </Card>
      </div>
    </Page>
  );
}
