import { useState, useEffect } from "react";
import axios from "@/utils/axios";
import { Page } from "@/components/shared/Page";
import { Card, Button, Badge } from "@/components/ui";
import {
  BuildingOffice2Icon,
  PlusIcon,
  PencilSquareIcon,
  TrashIcon,
  MagnifyingGlassIcon,
  BanknotesIcon,
  ArrowUpTrayIcon,
  PhotoIcon,
  GlobeAltIcon,
} from "@heroicons/react/24/outline";
import { FormModal, FormSection, FormActions, FormInput, FormSelect, FormTextarea } from "../../_shared/FormModal";
import { TablePagination, usePagination } from "../../_shared/TablePagination";
import { REALTY_STORAGE_COMPANY_KEY, REALTY_COMPANY_CHANGE_EVENT } from "../../_shared/CompanySiteFilter";
import { REALTY_COMPANIES_UPDATED_EVENT } from "@/components/template/CompanySelector";

interface CompanyItem {
  id: number;
  uuid: string;
  code: string;
  name: string;
  legalName?: string;
  cin?: string;
  gstin?: string;
  pan?: string;
  address?: string;
  city?: string;
  stateCode?: string;
  pincode?: string;
  email?: string;
  phone?: string;
  bankName?: string;
  bankAccountNo?: string;
  bankIfsc?: string;
  bankBranch?: string;
  logoUrl?: string;
  iconUrl?: string;
  faviconUrl?: string;
  status: "active" | "inactive";
  projectsCount?: number;
  projects?: { id: number; name: string; code: string }[];
}

export default function CompaniesPage() {
  const [companies, setCompanies] = useState<CompanyItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterStatus, setFilterStatus] = useState<"all" | "active" | "inactive">("active");

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCompany, setEditingCompany] = useState<CompanyItem | null>(null);
  const [saving, setSaving] = useState(false);

  const [formData, setFormData] = useState({
    code: "",
    name: "",
    legalName: "",
    cin: "",
    gstin: "",
    pan: "",
    address: "",
    city: "Mumbai",
    stateCode: "27",
    pincode: "",
    email: "",
    phone: "",
    bankName: "",
    bankAccountNo: "",
    bankIfsc: "",
    bankBranch: "",
    iconUrl: "",
    faviconUrl: "",
    status: "active" as "active" | "inactive",
  });

  useEffect(() => {
    fetchCompanies();
  }, []);

  const fetchCompanies = async () => {
    try {
      setLoading(true);
      const res = await axios.get("/realty/setup/companies?includeInactive=true");
      const list = res.data?.data || res.data || [];
      setCompanies(Array.isArray(list) ? list : []);
    } catch (err) {
      console.error("Failed to load companies:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenAdd = () => {
    setEditingCompany(null);
    setFormData({
      code: "",
      name: "",
      legalName: "",
      cin: "",
      gstin: "",
      pan: "",
      address: "",
      city: "Mumbai",
      stateCode: "27",
      pincode: "",
      email: "",
      phone: "",
      bankName: "",
      bankAccountNo: "",
      bankIfsc: "",
      bankBranch: "",
      iconUrl: "",
      faviconUrl: "",
      status: "active",
    });
    setModalOpen(true);
  };

  const handleOpenEdit = (c: CompanyItem) => {
    setEditingCompany(c);
    setFormData({
      code: c.code,
      name: c.name,
      legalName: c.legalName || c.name,
      cin: c.cin || "",
      gstin: c.gstin || "",
      pan: c.pan || "",
      address: c.address || "",
      city: c.city || "Mumbai",
      stateCode: c.stateCode || "27",
      pincode: c.pincode || "",
      email: c.email || "",
      phone: c.phone || "",
      bankName: c.bankName || "",
      bankAccountNo: c.bankAccountNo || "",
      bankIfsc: c.bankIfsc || "",
      bankBranch: c.bankBranch || "",
      iconUrl: c.iconUrl || "",
      faviconUrl: c.faviconUrl || "",
      status: c.status,
    });
    setModalOpen(true);
  };

  const handleUploadIcon = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      alert("Icon file must be under 2 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setFormData((prev) => ({ ...prev, iconUrl: reader.result as string }));
    };
    reader.readAsDataURL(file);
  };

  const handleUploadFavicon = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1 * 1024 * 1024) {
      alert("Favicon file must be under 1 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setFormData((prev) => ({ ...prev, faviconUrl: reader.result as string }));
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingCompany) {
        await axios.patch(`/realty/setup/companies/${editingCompany.id}`, formData);
        if (formData.status === "inactive") {
          const savedCompId = localStorage.getItem(REALTY_STORAGE_COMPANY_KEY);
          if (savedCompId === String(editingCompany.id)) {
            localStorage.setItem(REALTY_STORAGE_COMPANY_KEY, "all");
            localStorage.removeItem("builderp_realty_selected_company_data");
            window.dispatchEvent(new CustomEvent(REALTY_COMPANY_CHANGE_EVENT, { detail: "all" }));
          }
        }
      } else {
        await axios.post("/realty/setup/companies", formData);
      }
      setModalOpen(false);
      window.dispatchEvent(new CustomEvent(REALTY_COMPANIES_UPDATED_EVENT));
      await fetchCompanies();
    } catch (err: any) {
      alert(err.response?.data?.message || "Failed to save company");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (c: CompanyItem) => {
    if (!confirm(`Are you sure you want to delete or deactivate "${c.name}"?`)) return;
    try {
      await axios.delete(`/realty/setup/companies/${c.id}`);
      const savedCompId = localStorage.getItem(REALTY_STORAGE_COMPANY_KEY);
      if (savedCompId === String(c.id)) {
        localStorage.setItem(REALTY_STORAGE_COMPANY_KEY, "all");
        localStorage.removeItem("builderp_realty_selected_company_data");
        window.dispatchEvent(new CustomEvent(REALTY_COMPANY_CHANGE_EVENT, { detail: "all" }));
      }
      window.dispatchEvent(new CustomEvent(REALTY_COMPANIES_UPDATED_EVENT));
      await fetchCompanies();
    } catch (err: any) {
      alert("Failed to delete company");
    }
  };

  const filtered = companies.filter((c) => {
    if (filterStatus === "active" && c.status !== "active") return false;
    if (filterStatus === "inactive" && c.status !== "inactive") return false;
    if (!searchTerm) return true;
    const q = searchTerm.toLowerCase();
    return (
      c.name.toLowerCase().includes(q) ||
      (c.legalName && c.legalName.toLowerCase().includes(q)) ||
      c.code.toLowerCase().includes(q) ||
      (c.gstin && c.gstin.toLowerCase().includes(q)) ||
      (c.city && c.city.toLowerCase().includes(q))
    );
  });

  const companiesPagination = usePagination(filtered, 9);

  return (
    <Page title="Companies & Sister Concerns">
      <div className="space-y-6 pb-12">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b pb-5 dark:border-dark-700">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-dark-100 flex items-center gap-2.5">
              <BuildingOffice2Icon className="size-7 text-primary-600" />
              Company Entities & Subsidiaries
            </h1>
          </div>

          <Button
            variant="filled"
            color="primary"
            onClick={handleOpenAdd}
            className="flex items-center gap-2"
          >
            <PlusIcon className="size-4" />
            Add Company
          </Button>
        </div>

        {/* Search & Filter Bar */}
        <Card className="p-4">
          <div className="flex flex-col sm:flex-row items-center gap-3 justify-between">
            <div className="relative w-full sm:w-80">
              <MagnifyingGlassIcon className="size-4 absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search company by name, code, GSTIN..."
                className="w-full pl-9 pr-4 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-dark-700 bg-white dark:bg-dark-800 text-slate-900 dark:text-dark-100 focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              {(["all", "active", "inactive"] as const).map((st) => (
                <button
                  key={st}
                  onClick={() => setFilterStatus(st)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg capitalize transition-colors ${
                    filterStatus === st
                      ? "bg-primary-600 text-white"
                      : "bg-slate-100 dark:bg-dark-750 text-slate-600 dark:text-dark-300 hover:bg-slate-200"
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>
        </Card>

        {/* Company Cards Grid */}
        {loading ? (
          <div className="py-12 text-center text-slate-400">Loading companies...</div>
        ) : filtered.length === 0 ? (
          <div className="py-12 text-center text-slate-400">No company entities found matching your search.</div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {companiesPagination.pagedItems.map((comp) => (
              <Card key={comp.id} className="p-5 flex flex-col justify-between border-slate-200 dark:border-dark-700 hover:shadow-md transition-shadow">
                <div>
                  <div className="flex items-start justify-between gap-3 border-b pb-3 dark:border-dark-700">
                    <div className="flex items-start gap-3">
                      {comp.iconUrl ? (
                        <img
                          src={comp.iconUrl}
                          alt={comp.name}
                          className="size-11 rounded-xl object-contain border border-slate-200 dark:border-dark-700 bg-white dark:bg-dark-800 p-1 shrink-0 shadow-2xs"
                        />
                      ) : (
                        <div className="size-11 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 flex items-center justify-center font-bold text-sm shrink-0 border border-amber-200/50 dark:border-amber-900/40">
                          {comp.code?.slice(0, 2) || "CO"}
                        </div>
                      )}
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-100 dark:bg-dark-700 font-bold text-slate-700 dark:text-dark-200">
                            {comp.code}
                          </span>
                          <Badge
                            variant="soft"
                            color={comp.status === "active" ? "success" : "error"}
                            className="capitalize text-[11px]"
                          >
                            {comp.status}
                          </Badge>
                          {comp.faviconUrl && (
                            <span
                              className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 font-medium border border-emerald-200/60 dark:border-emerald-800/40"
                              title="Custom Favicon configured"
                            >
                              Favicon ✓
                            </span>
                          )}
                        </div>
                        <h3 className="font-bold text-base text-slate-900 dark:text-dark-100 mt-1.5">
                          {comp.name}
                        </h3>
                        {comp.legalName && comp.legalName !== comp.name && (
                          <p className="text-xs text-slate-500 dark:text-dark-400">
                            {comp.legalName}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleOpenEdit(comp)}
                        className="p-1.5 text-slate-400 hover:text-primary-600 transition-colors"
                        title="Edit Company"
                      >
                        <PencilSquareIcon className="size-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(comp)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 transition-colors"
                        title="Delete / Deactivate"
                      >
                        <TrashIcon className="size-4" />
                      </button>
                    </div>
                  </div>

                  {/* Legal & Tax Information */}
                  <div className="mt-3.5 space-y-2 text-xs text-slate-600 dark:text-dark-300">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">GSTIN:</span>
                      <span className="font-mono font-semibold">{comp.gstin || "—"}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">PAN:</span>
                      <span className="font-mono font-semibold">{comp.pan || "—"}</span>
                    </div>
                    {comp.cin && (
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">CIN:</span>
                        <span className="font-mono font-semibold">{comp.cin}</span>
                      </div>
                    )}
                    {comp.city && (
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">Location:</span>
                        <span>{comp.city}, State: {comp.stateCode}</span>
                      </div>
                    )}
                  </div>

                  {/* Bank Details for Receipts */}
                  <div className="mt-4 p-3 rounded-xl bg-slate-50 dark:bg-dark-750 border border-slate-100 dark:border-dark-700">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-dark-200 mb-1.5">
                      <BanknotesIcon className="size-4 text-emerald-600" />
                      Receipt Deposit Bank Account
                    </div>
                    {comp.bankAccountNo ? (
                      <div className="text-[11px] space-y-0.5 text-slate-600 dark:text-dark-400">
                        <p><strong className="text-slate-800 dark:text-dark-200">{comp.bankName}</strong> ({comp.bankBranch || "Main"})</p>
                        <p className="font-mono">A/C: {comp.bankAccountNo}</p>
                        <p className="font-mono">IFSC: {comp.bankIfsc}</p>
                      </div>
                    ) : (
                      <p className="text-[11px] text-slate-400 italic">No bank account configured</p>
                    )}
                  </div>

                  {/* Linked Projects */}
                  <div className="mt-4 pt-3 border-t dark:border-dark-700">
                    <div className="flex items-center justify-between text-xs mb-2">
                      <span className="font-medium text-slate-700 dark:text-dark-300">
                        Linked Projects ({comp.projectsCount || 0})
                      </span>
                    </div>
                    {comp.projects && comp.projects.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {comp.projects.map((p) => (
                          <span
                            key={p.id}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] bg-primary-50 dark:bg-primary-950/40 text-primary-700 dark:text-primary-300 border border-primary-200 dark:border-primary-900"
                          >
                            <span className="font-bold">{p.code}:</span> {p.name}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[11px] text-slate-400 italic">No projects assigned yet</p>
                    )}
                  </div>
                </div>
              </Card>
            ))}
            </div>
            <TablePagination pagination={companiesPagination} />
          </>
        )}

        {/* Modal for Add / Edit Company */}
        {modalOpen && (
          <FormModal
            onClose={() => setModalOpen(false)}
            title={editingCompany ? `Edit Company: ${editingCompany.name}` : "Add New Company / Sister Firm"}
            maxWidth="lg"
          >
            <form onSubmit={handleSave} className="space-y-6">
            <FormSection label="Basic Company Identity">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormInput
                  label="Company Name"
                  required
                  placeholder="e.g. Samarth Construction"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                />
                <FormInput
                  label="Company Code (Unique)"
                  required
                  placeholder="e.g. SAMARTH_CONST"
                  value={formData.code}
                  disabled={!!editingCompany}
                  onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                />
              </div>

              <FormInput
                label="Full Registered Legal Name"
                placeholder="e.g. Samarth Infrastructure & Construction LLP"
                value={formData.legalName}
                onChange={(e) => setFormData({ ...formData, legalName: e.target.value })}
              />

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <FormInput
                  label="GSTIN"
                  placeholder="27AABCS5678G1Z2"
                  value={formData.gstin}
                  onChange={(e) => setFormData({ ...formData, gstin: e.target.value.toUpperCase() })}
                />
                <FormInput
                  label="PAN"
                  placeholder="AABCS5678G"
                  value={formData.pan}
                  onChange={(e) => setFormData({ ...formData, pan: e.target.value.toUpperCase() })}
                />
                <FormInput
                  label="CIN (Optional)"
                  placeholder="U45200MH2015PTC..."
                  value={formData.cin}
                  onChange={(e) => setFormData({ ...formData, cin: e.target.value })}
                />
              </div>
            </FormSection>

            <FormSection label="Registered Address & Contact">
              <FormTextarea
                label="Office Address (Prints on Booking Forms & Receipts)"
                rows={2}
                placeholder="Floor, Building, Road..."
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              />

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <FormInput
                  label="City"
                  value={formData.city}
                  onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                />
                <FormInput
                  label="State Code"
                  placeholder="27 (Maharashtra)"
                  value={formData.stateCode}
                  onChange={(e) => setFormData({ ...formData, stateCode: e.target.value })}
                />
                <FormInput
                  label="PIN Code"
                  placeholder="400051"
                  value={formData.pincode}
                  onChange={(e) => setFormData({ ...formData, pincode: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormInput
                  label="Contact Email"
                  type="email"
                  placeholder="sales@company.in"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                />
                <FormInput
                  label="Contact Phone"
                  placeholder="+91 22 2830 8899"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                />
              </div>
            </FormSection>

            <FormSection label="Bank Details (For Booking & Token Receipts)">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormInput
                  label="Bank Name"
                  placeholder="e.g. HDFC Bank, ICICI Bank"
                  value={formData.bankName}
                  onChange={(e) => setFormData({ ...formData, bankName: e.target.value })}
                />
                <FormInput
                  label="Account Number"
                  placeholder="e.g. 50200012345678"
                  value={formData.bankAccountNo}
                  onChange={(e) => setFormData({ ...formData, bankAccountNo: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormInput
                  label="IFSC Code"
                  placeholder="e.g. HDFC0000123"
                  value={formData.bankIfsc}
                  onChange={(e) => setFormData({ ...formData, bankIfsc: e.target.value.toUpperCase() })}
                />
                <FormInput
                  label="Branch Name"
                  placeholder="e.g. BKC Branch, Mumbai"
                  value={formData.bankBranch}
                  onChange={(e) => setFormData({ ...formData, bankBranch: e.target.value })}
                />
              </div>
            </FormSection>

            <FormSection label="Branding & Icons (Icon & Favicon)">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                {/* 1. Company Icon */}
                <div className="p-4 rounded-xl border border-slate-200 dark:border-dark-700 bg-slate-50/60 dark:bg-dark-800 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <PhotoIcon className="size-4 text-amber-500" />
                      <span className="text-xs font-bold text-slate-800 dark:text-dark-100 uppercase tracking-wide">
                        1. Company Icon
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-dark-400 mb-3">
                      Icon used in top header company switcher, cards, and receipts.
                    </p>
                    <div className="flex items-center gap-3">
                      <div className="size-14 rounded-xl border border-slate-200 dark:border-dark-600 bg-white dark:bg-dark-700 flex items-center justify-center overflow-hidden shadow-2xs">
                        {formData.iconUrl ? (
                          <img
                            src={formData.iconUrl}
                            alt="Company Icon"
                            className="size-full object-contain p-1"
                          />
                        ) : (
                          <BuildingOffice2Icon className="size-7 text-slate-300 dark:text-dark-400" />
                        )}
                      </div>
                      <div className="space-y-1.5 flex-1">
                        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-primary-700 bg-primary-50 hover:bg-primary-100 dark:bg-primary-950/40 dark:text-primary-300 dark:hover:bg-primary-900/40 rounded-lg cursor-pointer border border-primary-200 dark:border-primary-800 transition">
                          <ArrowUpTrayIcon className="size-3.5" />
                          <span>{formData.iconUrl ? "Change Icon" : "Upload Icon"}</span>
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/svg+xml,image/webp"
                            className="hidden"
                            onChange={handleUploadIcon}
                          />
                        </label>
                        {formData.iconUrl && (
                          <button
                            type="button"
                            onClick={() => setFormData((prev) => ({ ...prev, iconUrl: "" }))}
                            className="block text-[11px] text-rose-500 hover:text-rose-600 font-medium"
                          >
                            Remove Icon
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* 2. Company Favicon */}
                <div className="p-4 rounded-xl border border-slate-200 dark:border-dark-700 bg-slate-50/60 dark:bg-dark-800 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <GlobeAltIcon className="size-4 text-emerald-500" />
                      <span className="text-xs font-bold text-slate-800 dark:text-dark-100 uppercase tracking-wide">
                        2. Company Favicon
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-dark-400 mb-3">
                      Browser tab favicon (16x16 / 32x32 / ICO / SVG) applied when this company is active.
                    </p>
                    <div className="flex items-center gap-3">
                      <div className="size-14 rounded-xl border border-slate-200 dark:border-dark-600 bg-white dark:bg-dark-700 flex items-center justify-center overflow-hidden shadow-2xs">
                        {formData.faviconUrl ? (
                          <img
                            src={formData.faviconUrl}
                            alt="Company Favicon"
                            className="size-7 object-contain"
                          />
                        ) : (
                          <GlobeAltIcon className="size-7 text-slate-300 dark:text-dark-400" />
                        )}
                      </div>
                      <div className="space-y-1.5 flex-1">
                        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-900/40 rounded-lg cursor-pointer border border-emerald-200 dark:border-emerald-800 transition">
                          <ArrowUpTrayIcon className="size-3.5" />
                          <span>{formData.faviconUrl ? "Change Favicon" : "Upload Favicon"}</span>
                          <input
                            type="file"
                            accept="image/x-icon,image/png,image/svg+xml,image/jpeg"
                            className="hidden"
                            onChange={handleUploadFavicon}
                          />
                        </label>
                        {formData.faviconUrl && (
                          <button
                            type="button"
                            onClick={() => setFormData((prev) => ({ ...prev, faviconUrl: "" }))}
                            className="block text-[11px] text-rose-500 hover:text-rose-600 font-medium"
                          >
                            Remove Favicon
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </FormSection>

            <FormSection label="Status">
              <FormSelect
                label="Entity Status"
                value={formData.status}
                onChange={(e) => setFormData({ ...formData, status: e.target.value as any })}
                options={[
                  { label: "Active", value: "active" },
                  { label: "Inactive", value: "inactive" },
                ]}
              />
            </FormSection>

            <FormActions>
              <Button
                variant="outlined"
                type="button"
                disabled={saving}
                onClick={() => setModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                color="primary"
                type="submit"
                disabled={saving}
              >
                {saving ? "Saving..." : editingCompany ? "Update Company" : "Create Company"}
              </Button>
            </FormActions>
          </form>
        </FormModal>
      )}
      </div>
    </Page>
  );
}
