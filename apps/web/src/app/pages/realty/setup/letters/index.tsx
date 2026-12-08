import { useState, useEffect, useMemo, useRef } from "react";
import axios from "@/utils/axios";
import { Page } from "@/components/shared/Page";
import { Card, Button, Badge, Select } from "@/components/ui";
import { TablePagination, usePagination } from "../../_shared/TablePagination";
import { useCompanySite } from "../../_shared/CompanySiteFilter";
import {
  printHtmlDocument,
  buildStandardLetterheadHtml,
  getActiveCompanyName,
} from "../../_shared/realtyPrintUtils";
import {
  DocumentTextIcon,
  PlusIcon,
  PencilSquareIcon,
  TrashIcon,
  EyeIcon,
  DocumentDuplicateIcon,
  SparklesIcon,
  PrinterIcon,
  XMarkIcon,
  MagnifyingGlassIcon,
  StarIcon,
  CheckCircleIcon,
  ExclamationTriangleIcon,
  TagIcon,
  CodeBracketIcon,
} from "@heroicons/react/24/outline";
import { StarIcon as StarSolidIcon } from "@heroicons/react/24/solid";

type LetterTemplateType =
  | "allotment"
  | "demand"
  | "welcome"
  | "agreement_intimation"
  | "possession"
  | "noc"
  | "reminder"
  | "interest"
  | "cancellation"
  | "other";

interface LetterTemplateItem {
  id: number;
  uuid: string;
  siteId?: number | null;
  siteName?: string | null;
  type: LetterTemplateType;
  name: string;
  subject?: string | null;
  bodyHtml?: string | null;
  active: boolean;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

interface MergeFieldItem {
  token: string;
  label: string;
  category: "Customer" | "Unit & Project" | "Financial" | "Company & Dates";
  sampleValue: string;
}

interface PresetTemplateItem {
  type: LetterTemplateType;
  name: string;
  subject: string;
  bodyHtml: string;
  isDefault: boolean;
}

const TEMPLATE_TYPE_META: Record<
  LetterTemplateType,
  { label: string; color: "primary" | "success" | "warning" | "error" | "info" | "neutral" }
> = {
  allotment: { label: "Allotment Letter", color: "success" },
  demand: { label: "Demand Notice", color: "primary" },
  welcome: { label: "Welcome Kit", color: "info" },
  agreement_intimation: { label: "Agreement Intimation", color: "primary" },
  possession: { label: "Possession Offer", color: "success" },
  noc: { label: "Bank / Loan NOC", color: "info" },
  reminder: { label: "Payment Reminder", color: "warning" },
  interest: { label: "Interest Notice", color: "warning" },
  cancellation: { label: "Cancellation Warning", color: "error" },
  other: { label: "General / Other", color: "neutral" },
};

const FALLBACK_MERGE_FIELDS: MergeFieldItem[] = [
  { token: "{{customer_name}}", label: "Primary Customer Name", category: "Customer", sampleValue: "Rajesh Kumar Sharma" },
  { token: "{{co_applicant_name}}", label: "Co-Applicant Name", category: "Customer", sampleValue: "Priya Rajesh Sharma" },
  { token: "{{customer_email}}", label: "Customer Email", category: "Customer", sampleValue: "rajesh.sharma@example.com" },
  { token: "{{customer_mobile}}", label: "Customer Mobile", category: "Customer", sampleValue: "+91 98201 44556" },
  { token: "{{customer_address}}", label: "Customer Address", category: "Customer", sampleValue: "B-402, Green Park Residency, Mumbai 400053" },
  { token: "{{project_name}}", label: "Project / Site Name", category: "Unit & Project", sampleValue: "Kings Heights" },
  { token: "{{wing_name}}", label: "Wing / Tower Name", category: "Unit & Project", sampleValue: "Tower B" },
  { token: "{{floor_no}}", label: "Floor Number", category: "Unit & Project", sampleValue: "14" },
  { token: "{{unit_no}}", label: "Unit / Flat No.", category: "Unit & Project", sampleValue: "B-1402" },
  { token: "{{unit_type}}", label: "Unit Configuration", category: "Unit & Project", sampleValue: "3 BHK Luxury" },
  { token: "{{carpet_area}}", label: "RERA Carpet Area", category: "Unit & Project", sampleValue: "1,145 sq.ft." },
  { token: "{{rera_reg_no}}", label: "MahaRERA Reg. No.", category: "Unit & Project", sampleValue: "P51800045678" },
  { token: "{{booking_no}}", label: "Booking Reference No.", category: "Financial", sampleValue: "BK-2026-0142" },
  { token: "{{booking_date}}", label: "Booking Date", category: "Financial", sampleValue: "12 May 2026" },
  { token: "{{agreement_value}}", label: "Agreement Value", category: "Financial", sampleValue: "2,45,00,000" },
  { token: "{{total_received}}", label: "Total Amount Received", category: "Financial", sampleValue: "98,00,000" },
  { token: "{{outstanding_amount}}", label: "Current Outstanding / Due", category: "Financial", sampleValue: "14,70,000" },
  { token: "{{stage_name}}", label: "Payment Stage / Milestone", category: "Financial", sampleValue: "14th Slab Completion" },
  { token: "{{due_date}}", label: "Payment Due Date", category: "Financial", sampleValue: "25 Dec 2026" },
  { token: "{{bank_name}}", label: "Lending Bank Name", category: "Financial", sampleValue: "HDFC Bank Ltd." },
  { token: "{{company_name}}", label: "Developer / Company Name", category: "Company & Dates", sampleValue: "Kings Builders & Developers" },
  { token: "{{date}}", label: "Current Issue Date", category: "Company & Dates", sampleValue: "01 Dec 2026" },
  { token: "{{letter_no}}", label: "Letter Reference No.", category: "Company & Dates", sampleValue: "LTR-00108" },
];

function resolveWithSamples(text: string, mergeFields: MergeFieldItem[]): string {
  if (!text) return "";
  let out = text;
  for (const mf of mergeFields) {
    const key = mf.token.replace(/[{}]/g, "").trim();
    const camel = key.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
    out = out.replace(new RegExp(`{{\\s*${key}\\s*}}`, "g"), mf.sampleValue);
    if (camel !== key) {
      out = out.replace(new RegExp(`{{\\s*${camel}\\s*}}`, "g"), mf.sampleValue);
    }
  }
  return out;
}

export default function RealtySetupLettersPage() {
  const { sites, selectedSiteId } = useCompanySite({ allowAllSites: true });

  const [templates, setTemplates] = useState<LetterTemplateItem[]>([]);
  const [mergeFields, setMergeFields] = useState<MergeFieldItem[]>(FALLBACK_MERGE_FIELDS);
  const [presets, setPresets] = useState<PresetTemplateItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);

  // Generate Standard Templates Modal
  const [generateOpen, setGenerateOpen] = useState(false);
  const [generateSiteId, setGenerateSiteId] = useState<string>("");
  const [selectedPresetTypes, setSelectedPresetTypes] = useState<string[]>([]);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");

  // Toast
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Editor Modal
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [editorTab, setEditorTab] = useState<"edit" | "preview">("edit");
  const [activeFieldTarget, setActiveFieldTarget] = useState<"subject" | "body">("body");
  const subjectInputRef = useRef<HTMLInputElement | null>(null);
  const bodyTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const [form, setForm] = useState<{
    name: string;
    type: LetterTemplateType;
    siteId: string;
    subject: string;
    bodyHtml: string;
    active: boolean;
    isDefault: boolean;
  }>({
    name: "",
    type: "allotment",
    siteId: "",
    subject: "",
    bodyHtml: "",
    active: true,
    isDefault: false,
  });

  // Preview Modal
  const [previewTemplate, setPreviewTemplate] = useState<LetterTemplateItem | null>(null);
  const [previewSampleMode, setPreviewSampleMode] = useState(true);

  // Delete Confirmation Modal
  const [deleteTarget, setDeleteTarget] = useState<LetterTemplateItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    fetchTemplates();
    fetchMergeFields();
    fetchPresets();
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const fetchTemplates = async () => {
    try {
      setLoading(true);
      const res = await axios.get("/realty/setup/letter-templates", {
        params: { includeInactive: "true" },
      });
      const raw = res.data?.data !== undefined ? res.data.data : res.data;
      setTemplates(Array.isArray(raw) ? raw : []);
    } catch (err: any) {
      console.error("Failed to load letter templates:", err);
      setToast({
        type: "error",
        text: err?.response?.data?.message || "Failed to load letter templates.",
      });
    } finally {
      setLoading(false);
    }
  };

  const fetchMergeFields = async () => {
    try {
      const res = await axios.get("/realty/setup/letter-templates/merge-fields");
      const raw = res.data?.data !== undefined ? res.data.data : res.data;
      if (Array.isArray(raw) && raw.length > 0) {
        setMergeFields(raw);
      }
    } catch {
      // Fallback already populated
    }
  };

  const fetchPresets = async () => {
    try {
      const res = await axios.get("/realty/setup/letter-templates/presets");
      const raw = res.data?.data !== undefined ? res.data.data : res.data;
      if (Array.isArray(raw)) {
        setPresets(raw);
      }
    } catch {
      // Optional
    }
  };

  const openGenerateModal = () => {
    const existingGlobalTypes = new Set(
      templates.filter((t) => !t.siteId).map((t) => t.type),
    );
    const missingTypes = presets
      .filter((p) => !existingGlobalTypes.has(p.type))
      .map((p) => p.type);
    setGenerateSiteId("");
    setSelectedPresetTypes(
      missingTypes.length > 0 ? missingTypes : presets.map((p) => p.type),
    );
    setGenerateOpen(true);
  };

  const handleGenerateStandard = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    try {
      setSeeding(true);
      const res = await axios.post("/realty/setup/letter-templates/seed-defaults", {
        types: selectedPresetTypes.length > 0 ? selectedPresetTypes : undefined,
        siteId: generateSiteId ? Number(generateSiteId) : null,
      });
      const payload = res.data?.data !== undefined ? res.data.data : res.data;
      setToast({
        type: "success",
        text: payload?.message || "Standard RERA letter templates generated.",
      });
      setGenerateOpen(false);
      await fetchTemplates();
    } catch (err: any) {
      setToast({
        type: "error",
        text: err?.response?.data?.message || "Failed to generate standard templates.",
      });
    } finally {
      setSeeding(false);
    }
  };

  const handleLoadPresetIntoEditor = () => {
    const preset = presets.find((p) => p.type === form.type);
    if (!preset) {
      setToast({
        type: "error",
        text: `No standard preset available for "${TEMPLATE_TYPE_META[form.type]?.label || form.type}".`,
      });
      return;
    }
    setForm((prev) => ({
      ...prev,
      name: prev.name.trim() ? prev.name : preset.name,
      subject: preset.subject,
      bodyHtml: preset.bodyHtml,
    }));
    setToast({
      type: "success",
      text: `Loaded standard "${preset.name}" content — you can now customize it.`,
    });
  };

  const handleOpenCreate = () => {
    setEditingId(null);
    setEditorTab("edit");
    setActiveFieldTarget("body");
    setForm({
      name: "",
      type: "allotment",
      siteId: "",
      subject: "Communication regarding Unit {{unit_no}} — {{project_name}}",
      bodyHtml: `<p>Dear <strong>{{customer_name}}</strong>,</p>\n<p>With reference to your booking <strong>{{booking_no}}</strong> for Unit <strong>{{unit_no}}</strong> at <strong>{{project_name}}</strong>,</p>\n<p></p>\n<p>Warm Regards,<br/><strong>{{company_name}}</strong></p>`,
      active: true,
      isDefault: false,
    });
    setEditorOpen(true);
  };

  const handleOpenEdit = (tpl: LetterTemplateItem) => {
    setEditingId(tpl.id);
    setEditorTab("edit");
    setActiveFieldTarget("body");
    setForm({
      name: tpl.name,
      type: tpl.type,
      siteId: tpl.siteId ? String(tpl.siteId) : "",
      subject: tpl.subject || "",
      bodyHtml: tpl.bodyHtml || "",
      active: tpl.active,
      isDefault: tpl.isDefault,
    });
    setEditorOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setToast({ type: "error", text: "Template name is required." });
      return;
    }

    try {
      setSaving(true);
      const payload = {
        name: form.name.trim(),
        type: form.type,
        siteId: form.siteId ? Number(form.siteId) : null,
        subject: form.subject.trim() || null,
        bodyHtml: form.bodyHtml,
        active: form.active,
        isDefault: form.isDefault,
      };

      if (editingId) {
        await axios.patch(`/realty/setup/letter-templates/${editingId}`, payload);
        setToast({ type: "success", text: `Updated template "${payload.name}".` });
      } else {
        await axios.post("/realty/setup/letter-templates", payload);
        setToast({ type: "success", text: `Created template "${payload.name}".` });
      }

      setEditorOpen(false);
      await fetchTemplates();
    } catch (err: any) {
      setToast({
        type: "error",
        text: err?.response?.data?.message || "Failed to save letter template.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDuplicate = async (tpl: LetterTemplateItem) => {
    try {
      await axios.post(`/realty/setup/letter-templates/${tpl.id}/duplicate`);
      setToast({ type: "success", text: `Duplicated "${tpl.name}".` });
      await fetchTemplates();
    } catch (err: any) {
      setToast({
        type: "error",
        text: err?.response?.data?.message || "Failed to duplicate template.",
      });
    }
  };

  const handleToggleActive = async (tpl: LetterTemplateItem) => {
    try {
      await axios.patch(`/realty/setup/letter-templates/${tpl.id}`, {
        active: !tpl.active,
      });
      setToast({
        type: "success",
        text: `"${tpl.name}" marked as ${!tpl.active ? "Active" : "Inactive"}.`,
      });
      await fetchTemplates();
    } catch (err: any) {
      setToast({
        type: "error",
        text: err?.response?.data?.message || "Failed to update template status.",
      });
    }
  };

  const handleSetDefault = async (tpl: LetterTemplateItem) => {
    try {
      await axios.patch(`/realty/setup/letter-templates/${tpl.id}`, {
        isDefault: true,
        active: true,
      });
      setToast({
        type: "success",
        text: `"${tpl.name}" set as default for ${TEMPLATE_TYPE_META[tpl.type]?.label || tpl.type}.`,
      });
      await fetchTemplates();
    } catch (err: any) {
      setToast({
        type: "error",
        text: err?.response?.data?.message || "Failed to set default template.",
      });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setDeleting(true);
      await axios.delete(`/realty/setup/letter-templates/${deleteTarget.id}`);
      setToast({ type: "success", text: `Deleted template "${deleteTarget.name}".` });
      setDeleteTarget(null);
      await fetchTemplates();
    } catch (err: any) {
      setToast({
        type: "error",
        text: err?.response?.data?.message || "Failed to delete template.",
      });
    } finally {
      setDeleting(false);
    }
  };

  const insertAtCursor = (snippet: string) => {
    if (activeFieldTarget === "subject" && subjectInputRef.current) {
      const el = subjectInputRef.current;
      const start = el.selectionStart ?? form.subject.length;
      const end = el.selectionEnd ?? form.subject.length;
      const next = form.subject.slice(0, start) + snippet + form.subject.slice(end);
      setForm((prev) => ({ ...prev, subject: next }));
      requestAnimationFrame(() => {
        el.focus();
        el.setSelectionRange(start + snippet.length, start + snippet.length);
      });
      return;
    }

    const el = bodyTextareaRef.current;
    if (el) {
      const start = el.selectionStart ?? form.bodyHtml.length;
      const end = el.selectionEnd ?? form.bodyHtml.length;
      const next = form.bodyHtml.slice(0, start) + snippet + form.bodyHtml.slice(end);
      setForm((prev) => ({ ...prev, bodyHtml: next }));
      requestAnimationFrame(() => {
        el.focus();
        el.setSelectionRange(start + snippet.length, start + snippet.length);
      });
    } else {
      setForm((prev) => ({ ...prev, bodyHtml: prev.bodyHtml + snippet }));
    }
  };

  const wrapSelectionWithTag = (openTag: string, closeTag: string) => {
    const el = bodyTextareaRef.current;
    if (!el) return;
    const start = el.selectionStart ?? form.bodyHtml.length;
    const end = el.selectionEnd ?? form.bodyHtml.length;
    const selected = form.bodyHtml.slice(start, end) || "text";
    const replacement = `${openTag}${selected}${closeTag}`;
    const next = form.bodyHtml.slice(0, start) + replacement + form.bodyHtml.slice(end);
    setForm((prev) => ({ ...prev, bodyHtml: next }));
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + openTag.length, start + openTag.length + selected.length);
    });
  };

  const buildTemplateDocumentHtml = (tpl: LetterTemplateItem, useSamples: boolean) => {
    const rawSubject =
      tpl.subject || `${TEMPLATE_TYPE_META[tpl.type]?.label || tpl.type} — Unit {{unit_no}}`;
    const subjectText = useSamples ? resolveWithSamples(rawSubject, mergeFields) : rawSubject;
    const bodyContent = useSamples
      ? resolveWithSamples(tpl.bodyHtml || "", mergeFields)
      : tpl.bodyHtml || "<p><em>No body content configured.</em></p>";

    const effectiveSiteId = tpl.siteId ?? selectedSiteId;
    const letterhead = buildStandardLetterheadHtml({
      title: TEMPLATE_TYPE_META[tpl.type]?.label?.toUpperCase() || "OFFICIAL LETTER",
      subTitle: tpl.name,
      refNo: "LTR-SAMPLE-001",
      date: new Date().toLocaleDateString("en-IN"),
      siteId: effectiveSiteId,
      siteName: tpl.siteName || undefined,
    });

    return `
      ${letterhead}
      <div style="margin-bottom: 14px; font-size: 11px; color: #0f172a;">
        <div><strong>To,</strong></div>
        <div style="font-weight: 700; font-size: 12px;">${useSamples ? "Rajesh Kumar Sharma" : "{{customer_name}}"}</div>
        <div>Unit No: ${useSamples ? "B-1402" : "{{unit_no}}"} | Booking Ref: ${useSamples ? "BK-2026-0142" : "{{booking_no}}"}</div>
      </div>
      <div style="font-size: 12px; font-weight: 700; text-decoration: underline; margin-bottom: 12px; color: #0f172a;">
        Subject: ${subjectText}
      </div>
      <div style="font-size: 11px; line-height: 1.6; color: #1e293b; margin-bottom: 24px;">
        ${bodyContent}
      </div>
      <div style="display: flex; justify-content: space-between; align-items: flex-end; border-top: 1px solid #cbd5e1; padding-top: 12px; font-size: 10px; color: #475569;">
        <div>
          <div style="font-weight: 700; color: #0f172a;">${getActiveCompanyName(undefined, effectiveSiteId)}</div>
          <div>Customer Relationship Management</div>
        </div>
        <div style="text-align: center; width: 160px;">
          <div style="border-bottom: 1px solid #64748b; height: 22px; margin-bottom: 4px;"></div>
          <div>Authorized Signatory</div>
        </div>
      </div>
    `;
  };

  const handlePrintSample = (tpl: LetterTemplateItem) => {
    printHtmlDocument(
      `Template-Preview-${tpl.name}`,
      buildTemplateDocumentHtml(tpl, previewSampleMode),
    );
  };

  const filteredTemplates = useMemo(() => {
    return templates.filter((t) => {
      if (typeFilter !== "all" && t.type !== typeFilter) return false;
      if (statusFilter === "active" && !t.active) return false;
      if (statusFilter === "inactive" && t.active) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay = `${t.name} ${t.subject || ""} ${t.type} ${t.siteName || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [templates, typeFilter, statusFilter, searchQuery]);

  const pagination = usePagination(filteredTemplates, 15);

  const stats = useMemo(() => {
    const activeCount = templates.filter((t) => t.active).length;
    const coveredTypes = new Set(templates.filter((t) => t.active).map((t) => t.type)).size;
    const projectSpecific = templates.filter((t) => Boolean(t.siteId)).length;
    return {
      total: templates.length,
      activeCount,
      coveredTypes,
      projectSpecific,
    };
  }, [templates]);

  const mergeFieldGroups = useMemo(() => {
    const groups: Record<string, MergeFieldItem[]> = {};
    for (const mf of mergeFields) {
      if (!groups[mf.category]) groups[mf.category] = [];
      groups[mf.category].push(mf);
    }
    return groups;
  }, [mergeFields]);

  return (
    <Page title="Letter Templates">
      <div className="space-y-6 pb-12">
        {/* Toast Banner */}
        {toast && (
          <div
            className={`fixed bottom-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-lg border text-sm font-medium transition-all ${
              toast.type === "success"
                ? "bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950 dark:border-emerald-800 dark:text-emerald-100"
                : "bg-red-50 border-red-200 text-red-900 dark:bg-red-950 dark:border-red-800 dark:text-red-100"
            }`}
          >
            {toast.type === "success" ? (
              <CheckCircleIcon className="size-5 text-emerald-600 shrink-0" />
            ) : (
              <ExclamationTriangleIcon className="size-5 text-red-600 shrink-0" />
            )}
            <span>{toast.text}</span>
            <button onClick={() => setToast(null)} className="ml-2 opacity-60 hover:opacity-100">
              <XMarkIcon className="size-4" />
            </button>
          </div>
        )}

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b pb-5 dark:border-dark-700">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-dark-100 flex items-center gap-2.5">
              <DocumentTextIcon className="size-7 text-primary-600" />
              Letter Templates &amp; Merge Fields
            </h1>
            <p className="text-sm text-slate-500 dark:text-dark-400 mt-1">
              Configure RERA-compliant allotment, demand, NOC, possession, and reminder templates used in Post-Sales Letters.
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <Button variant="outlined" onClick={openGenerateModal} disabled={seeding}>
              <SparklesIcon className="size-4 mr-1.5" />
              Generate Standard Templates
            </Button>
            <Button color="primary" onClick={handleOpenCreate}>
              <PlusIcon className="size-4 mr-1.5" /> New Template
            </Button>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="p-4 border space-y-1">
            <span className="text-xs font-semibold text-slate-500 uppercase">Total Templates</span>
            <div className="text-2xl font-bold text-slate-900 dark:text-dark-100">{stats.total}</div>
            <p className="text-xs text-slate-400">Configured across all categories</p>
          </Card>

          <Card className="p-4 border space-y-1">
            <span className="text-xs font-semibold text-slate-500 uppercase">Active Templates</span>
            <div className="text-2xl font-bold text-emerald-600">{stats.activeCount}</div>
            <p className="text-xs text-slate-400">Available in Post-Sales Letters</p>
          </Card>

          <Card className="p-4 border space-y-1">
            <span className="text-xs font-semibold text-slate-500 uppercase">Categories Covered</span>
            <div className="text-2xl font-bold text-primary-600">
              {stats.coveredTypes} <span className="text-sm font-normal text-slate-400">/ 10</span>
            </div>
            <p className="text-xs text-slate-400">Allotment, Demand, NOC, etc.</p>
          </Card>

          <Card className="p-4 border space-y-1">
            <span className="text-xs font-semibold text-slate-500 uppercase">Project-Specific</span>
            <div className="text-2xl font-bold text-slate-900 dark:text-dark-100">{stats.projectSpecific}</div>
            <p className="text-xs text-slate-400">
              {stats.total - stats.projectSpecific} global tenant templates
            </p>
          </Card>
        </div>

        {/* Filter Bar */}
        <Card className="p-4 border">
          <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
            <div className="relative flex-1 max-w-md">
              <MagnifyingGlassIcon className="size-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search template name, subject, or project..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 text-slate-900 dark:text-dark-100"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 text-slate-900 dark:text-dark-100"
              >
                <option value="all">All Categories</option>
                {Object.entries(TEMPLATE_TYPE_META).map(([key, meta]) => (
                  <option key={key} value={key}>
                    {meta.label}
                  </option>
                ))}
              </Select>

              <Select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as "all" | "active" | "inactive")}
                className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 text-slate-900 dark:text-dark-100"
              >
                <option value="all">All Statuses</option>
                <option value="active">Active Only</option>
                <option value="inactive">Inactive Only</option>
              </Select>
            </div>
          </div>
        </Card>

        {/* Templates Table */}
        <Card className="border overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b bg-slate-50 dark:bg-dark-800/60 dark:border-dark-700 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-3.5 px-4">Template Name</th>
                  <th className="py-3.5 px-4">Category</th>
                  <th className="py-3.5 px-4">Subject Line</th>
                  <th className="py-3.5 px-4">Scope</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-dark-700 text-sm">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-400">
                      Loading letter templates...
                    </td>
                  </tr>
                ) : pagination.pagedItems.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center space-y-3">
                      <DocumentTextIcon className="size-10 text-slate-300 mx-auto" />
                      <div className="text-slate-500 dark:text-dark-400">
                        {templates.length === 0
                          ? "No letter templates configured yet."
                          : "No templates match your current filters."}
                      </div>
                      {templates.length === 0 && (
                        <div className="flex items-center justify-center gap-2 pt-1">
                          <Button color="primary" onClick={openGenerateModal} disabled={seeding}>
                            <SparklesIcon className="size-4 mr-1.5" />
                            Generate Standard Templates
                          </Button>
                          <Button variant="outlined" onClick={handleOpenCreate}>
                            <PlusIcon className="size-4 mr-1.5" /> Create Custom Template
                          </Button>
                        </div>
                      )}
                    </td>
                  </tr>
                ) : (
                  pagination.pagedItems.map((tpl) => {
                    const meta = TEMPLATE_TYPE_META[tpl.type] || {
                      label: tpl.type,
                      color: "neutral" as const,
                    };
                    return (
                      <tr
                        key={tpl.id}
                        className="hover:bg-slate-50/70 dark:hover:bg-dark-800/40 transition-colors"
                      >
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-slate-900 dark:text-dark-100">
                              {tpl.name}
                            </span>
                            {tpl.isDefault && (
                              <Badge variant="soft" color="warning" className="text-[10px]">
                                Default
                              </Badge>
                            )}
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <Badge variant="soft" color={meta.color}>
                            {meta.label}
                          </Badge>
                        </td>
                        <td className="py-3.5 px-4 max-w-xs">
                          <div className="truncate text-slate-600 dark:text-dark-300 text-xs">
                            {tpl.subject || (
                              <span className="italic text-slate-400">Auto-generated subject</span>
                            )}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-dark-300">
                          {tpl.siteName ? (
                            <Badge variant="outlined" color="neutral">
                              {tpl.siteName}
                            </Badge>
                          ) : (
                            <span className="text-slate-400">All Projects</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          <button
                            type="button"
                            onClick={() => handleToggleActive(tpl)}
                            title="Click to toggle active status"
                            className="cursor-pointer"
                          >
                            {tpl.active ? (
                              <Badge variant="soft" color="success">
                                Active
                              </Badge>
                            ) : (
                              <Badge variant="soft" color="neutral">
                                Inactive
                              </Badge>
                            )}
                          </button>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setPreviewSampleMode(true);
                                setPreviewTemplate(tpl);
                              }}
                              title="Preview A4 Letter"
                              className="p-1.5 rounded-lg text-slate-500 hover:text-primary-600 hover:bg-primary-50 dark:hover:bg-primary-950/30"
                            >
                              <EyeIcon className="size-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(tpl)}
                              title="Edit Template"
                              className="p-1.5 rounded-lg text-slate-500 hover:text-primary-600 hover:bg-primary-50 dark:hover:bg-primary-950/30"
                            >
                              <PencilSquareIcon className="size-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDuplicate(tpl)}
                              title="Duplicate Template"
                              className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/30"
                            >
                              <DocumentDuplicateIcon className="size-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSetDefault(tpl)}
                              title={tpl.isDefault ? "Default for this category" : "Set as Default"}
                              className={`p-1.5 rounded-lg ${
                                tpl.isDefault
                                  ? "text-amber-500"
                                  : "text-slate-400 hover:text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-950/30"
                              }`}
                            >
                              {tpl.isDefault ? (
                                <StarSolidIcon className="size-4" />
                              ) : (
                                <StarIcon className="size-4" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(tpl)}
                              title="Delete Template"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                            >
                              <TrashIcon className="size-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          <TablePagination pagination={pagination} />
        </Card>
      </div>

      {/* MODAL 1: Create / Edit Template */}
      {editorOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-dark-900 rounded-2xl shadow-2xl max-w-6xl w-full border border-slate-200 dark:border-dark-700 max-h-[92vh] flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-dark-700">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-dark-100">
                  {editingId ? "Edit Letter Template" : "Create Letter Template"}
                </h2>
                <p className="text-xs text-slate-500 dark:text-dark-400">
                  Use merge tags like {"{{customer_name}}"} or {"{{unit_no}}"} — click any tag on the right to insert.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-dark-200"
              >
                <XMarkIcon className="size-6" />
              </button>
            </div>

            {/* Modal Body */}
            <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-6">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Left: Form & Editor */}
                <div className="lg:col-span-8 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-slate-600 dark:text-dark-300 uppercase mb-1">
                        Template Name *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g., Official RERA Allotment Letter"
                        value={form.name}
                        onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 text-slate-900 dark:text-dark-100"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-xs font-semibold text-slate-600 dark:text-dark-300 uppercase">
                          Category *
                        </label>
                        {presets.some((p) => p.type === form.type) && (
                          <button
                            type="button"
                            onClick={handleLoadPresetIntoEditor}
                            className="text-[11px] font-semibold text-primary-600 hover:underline flex items-center gap-1"
                            title="Load standard RERA subject & body for this category"
                          >
                            <SparklesIcon className="size-3" />
                            Load Standard
                          </button>
                        )}
                      </div>
                      <Select
                        value={form.type}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, type: e.target.value as LetterTemplateType }))
                        }
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 text-slate-900 dark:text-dark-100"
                      >
                        {Object.entries(TEMPLATE_TYPE_META).map(([key, meta]) => (
                          <option key={key} value={key}>
                            {meta.label}
                          </option>
                        ))}
                      </Select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-dark-300 uppercase mb-1">
                        Project Scope
                      </label>
                      <Select
                        value={form.siteId}
                        onChange={(e) => setForm((p) => ({ ...p, siteId: e.target.value }))}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 text-slate-900 dark:text-dark-100"
                      >
                        <option value="">All Projects (Global)</option>
                        {sites.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </Select>
                    </div>

                    <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-dark-200 pb-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.active}
                        onChange={(e) => setForm((p) => ({ ...p, active: e.target.checked }))}
                        className="rounded border-slate-300 text-primary-600 focus:ring-primary-500"
                      />
                      Active (available for issuance)
                    </label>

                    <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-dark-200 pb-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.isDefault}
                        onChange={(e) => setForm((p) => ({ ...p, isDefault: e.target.checked }))}
                        className="rounded border-slate-300 text-amber-500 focus:ring-amber-500"
                      />
                      Default for this category
                    </label>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-dark-300 uppercase mb-1">
                      Subject Line
                    </label>
                    <input
                      ref={subjectInputRef}
                      type="text"
                      onFocus={() => setActiveFieldTarget("subject")}
                      placeholder="e.g., Provisional Allotment Letter for Unit {{unit_no}} — {{project_name}}"
                      value={form.subject}
                      onChange={(e) => setForm((p) => ({ ...p, subject: e.target.value }))}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 text-slate-900 dark:text-dark-100"
                    />
                  </div>

                  {/* Body Editor / Live Preview Tabs */}
                  <div className="border border-slate-300 dark:border-dark-600 rounded-xl overflow-hidden">
                    <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-slate-50 dark:bg-dark-800 border-b border-slate-200 dark:border-dark-700">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setEditorTab("edit")}
                          className={`px-2.5 py-1 text-xs font-semibold rounded-md flex items-center gap-1 ${
                            editorTab === "edit"
                              ? "bg-white dark:bg-dark-700 text-primary-600 shadow-xs"
                              : "text-slate-500 hover:text-slate-800"
                          }`}
                        >
                          <CodeBracketIcon className="size-3.5" />
                          HTML Editor
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditorTab("preview")}
                          className={`px-2.5 py-1 text-xs font-semibold rounded-md flex items-center gap-1 ${
                            editorTab === "preview"
                              ? "bg-white dark:bg-dark-700 text-primary-600 shadow-xs"
                              : "text-slate-500 hover:text-slate-800"
                          }`}
                        >
                          <EyeIcon className="size-3.5" />
                          Live Sample Preview
                        </button>
                      </div>

                      {editorTab === "edit" && (
                        <div className="flex items-center gap-1 flex-wrap">
                          <button
                            type="button"
                            onClick={() => wrapSelectionWithTag("<strong>", "</strong>")}
                            className="px-2 py-1 text-xs font-bold rounded hover:bg-slate-200 dark:hover:bg-dark-700"
                            title="Bold"
                          >
                            B
                          </button>
                          <button
                            type="button"
                            onClick={() => wrapSelectionWithTag("<em>", "</em>")}
                            className="px-2 py-1 text-xs italic rounded hover:bg-slate-200 dark:hover:bg-dark-700"
                            title="Italic"
                          >
                            I
                          </button>
                          <button
                            type="button"
                            onClick={() => wrapSelectionWithTag("<u>", "</u>")}
                            className="px-2 py-1 text-xs underline rounded hover:bg-slate-200 dark:hover:bg-dark-700"
                            title="Underline"
                          >
                            U
                          </button>
                          <button
                            type="button"
                            onClick={() => wrapSelectionWithTag("<p>", "</p>")}
                            className="px-2 py-1 text-xs rounded hover:bg-slate-200 dark:hover:bg-dark-700"
                            title="Paragraph"
                          >
                            P
                          </button>
                          <button
                            type="button"
                            onClick={() => insertAtCursor("\n<ul>\n  <li>Item 1</li>\n  <li>Item 2</li>\n</ul>")}
                            className="px-2 py-1 text-xs rounded hover:bg-slate-200 dark:hover:bg-dark-700"
                            title="Bullet List"
                          >
                            • List
                          </button>
                          <button
                            type="button"
                            onClick={() => insertAtCursor("<br/>")}
                            className="px-2 py-1 text-xs rounded hover:bg-slate-200 dark:hover:bg-dark-700"
                            title="Line Break"
                          >
                            BR
                          </button>
                        </div>
                      )}
                    </div>

                    {editorTab === "edit" ? (
                      <textarea
                        ref={bodyTextareaRef}
                        rows={13}
                        onFocus={() => setActiveFieldTarget("body")}
                        value={form.bodyHtml}
                        onChange={(e) => setForm((p) => ({ ...p, bodyHtml: e.target.value }))}
                        placeholder="Write your letter body HTML here. Click any merge field on the right to insert..."
                        className="w-full p-3 text-sm font-mono bg-white dark:bg-dark-900 text-slate-900 dark:text-dark-100 focus:outline-none resize-y"
                      />
                    ) : (
                      <div className="p-5 bg-white text-slate-900 min-h-[280px] text-xs leading-relaxed">
                        <div className="font-bold underline mb-3 text-sm">
                          Subject:{" "}
                          {resolveWithSamples(
                            form.subject || "Official Communication",
                            mergeFields,
                          )}
                        </div>
                        <div
                          className="prose prose-sm max-w-none"
                          dangerouslySetInnerHTML={{
                            __html: resolveWithSamples(form.bodyHtml, mergeFields),
                          }}
                        />
                      </div>
                    )}
                  </div>
                </div>

                {/* Right: Merge Fields Palette */}
                <div className="lg:col-span-4 bg-slate-50 dark:bg-dark-800/60 border border-slate-200 dark:border-dark-700 rounded-xl p-4 space-y-4 max-h-[540px] overflow-y-auto">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-dark-200 flex items-center gap-1.5">
                      <TagIcon className="size-4 text-primary-600" />
                      Insert Merge Fields
                    </h3>
                    <span className="text-[11px] text-slate-400">
                      Target: <strong className="text-primary-600">{activeFieldTarget}</strong>
                    </span>
                  </div>

                  {Object.entries(mergeFieldGroups).map(([category, items]) => (
                    <div key={category} className="space-y-1.5">
                      <div className="text-[11px] font-semibold text-slate-500 uppercase">
                        {category}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {items.map((mf) => (
                          <button
                            key={mf.token}
                            type="button"
                            onClick={() => insertAtCursor(mf.token)}
                            title={`${mf.label} (e.g. ${mf.sampleValue})`}
                            className="px-2 py-1 text-[11px] font-mono rounded-md bg-white dark:bg-dark-800 border border-slate-200 dark:border-dark-600 text-slate-700 dark:text-dark-200 hover:border-primary-500 hover:text-primary-600 transition-colors cursor-pointer"
                          >
                            {mf.token}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Modal Footer */}
              <div className="flex items-center justify-end gap-2.5 pt-5 mt-5 border-t border-slate-200 dark:border-dark-700">
                <Button variant="outlined" type="button" onClick={() => setEditorOpen(false)}>
                  Cancel
                </Button>
                <Button color="primary" type="submit" disabled={saving}>
                  {saving ? "Saving..." : editingId ? "Save Changes" : "Create Template"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: A4 Letterhead Preview */}
      {previewTemplate && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-100 dark:bg-dark-900 rounded-xl shadow-2xl max-w-3xl w-full text-slate-900 max-h-[92vh] flex flex-col overflow-hidden border border-slate-200 dark:border-dark-700">
            <div className="flex justify-between items-center px-6 py-3.5 bg-white dark:bg-dark-800 border-b border-slate-200 dark:border-dark-700 gap-3">
              <div className="text-sm font-bold text-slate-800 dark:text-dark-100 truncate">
                A4 Print Preview — {previewTemplate.name}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setPreviewSampleMode((v) => !v)}
                  className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-dark-600 text-slate-700 dark:text-dark-200 hover:bg-slate-50 dark:hover:bg-dark-700"
                >
                  {previewSampleMode ? "Show Raw Tags" : "Show Sample Data"}
                </button>
                <Button
                  variant="outlined"
                  onClick={() => handlePrintSample(previewTemplate)}
                  className="text-xs py-1.5 px-3 flex items-center gap-1 bg-primary-50 text-primary-700 border-primary-300"
                >
                  <PrinterIcon className="size-4" />
                  Print A4
                </Button>
                <button
                  type="button"
                  onClick={() => setPreviewTemplate(null)}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-dark-200"
                >
                  <XMarkIcon className="size-5" />
                </button>
              </div>
            </div>

            <div className="p-6 overflow-y-auto flex-1">
              <div
                className="bg-white text-slate-900 rounded-lg shadow-sm border border-slate-200 p-8 mx-auto"
                dangerouslySetInnerHTML={{
                  __html: buildTemplateDocumentHtml(previewTemplate, previewSampleMode),
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: Delete Confirmation */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-dark-900 rounded-xl shadow-xl max-w-md w-full p-6 border border-slate-200 dark:border-dark-700 space-y-4">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-full bg-red-100 text-red-600 shrink-0">
                <ExclamationTriangleIcon className="size-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-dark-100">
                  Delete Letter Template?
                </h3>
                <p className="text-sm text-slate-500 dark:text-dark-400 mt-1">
                  Are you sure you want to remove <strong>{deleteTarget.name}</strong>? Previously
                  issued customer letters using this template will remain intact.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outlined" onClick={() => setDeleteTarget(null)}>
                Cancel
              </Button>
              <Button color="error" onClick={handleConfirmDelete} disabled={deleting}>
                {deleting ? "Deleting..." : "Delete Template"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 4: Generate Standard Templates */}
      {generateOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-dark-900 rounded-2xl shadow-2xl max-w-2xl w-full border border-slate-200 dark:border-dark-700 max-h-[90vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-dark-700">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-dark-100 flex items-center gap-2">
                  <SparklesIcon className="size-5 text-primary-600" />
                  Generate Standard RERA Templates
                </h2>
                <p className="text-xs text-slate-500 dark:text-dark-400 mt-0.5">
                  Auto-create ready-to-use templates with merge fields. You can edit and customize any generated template afterwards.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setGenerateOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <XMarkIcon className="size-5" />
              </button>
            </div>

            <form onSubmit={handleGenerateStandard} className="flex-1 overflow-y-auto p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-dark-300 uppercase mb-1">
                  Target Scope
                </label>
                <Select
                  value={generateSiteId}
                  onChange={(e) => setGenerateSiteId(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 text-slate-900 dark:text-dark-100"
                >
                  <option value="">All Projects (Global Standard Templates)</option>
                  {sites.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} (Project-Specific)
                    </option>
                  ))}
                </Select>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-600 dark:text-dark-300 uppercase">
                    Select Standard Templates ({selectedPresetTypes.length} selected)
                  </span>
                  <div className="flex items-center gap-3 text-xs">
                    <button
                      type="button"
                      onClick={() => setSelectedPresetTypes(presets.map((p) => p.type))}
                      className="text-primary-600 hover:underline font-medium"
                    >
                      Select All
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedPresetTypes([])}
                      className="text-slate-500 hover:underline"
                    >
                      Clear
                    </button>
                  </div>
                </div>

                <div className="divide-y divide-slate-200 dark:divide-dark-700 border border-slate-200 dark:border-dark-700 rounded-xl overflow-hidden">
                  {presets.map((preset) => {
                    const targetSite = generateSiteId ? Number(generateSiteId) : null;
                    const alreadyExists = templates.some(
                      (t) => t.type === preset.type && (t.siteId || null) === targetSite,
                    );
                    const checked = selectedPresetTypes.includes(preset.type);
                    const meta = TEMPLATE_TYPE_META[preset.type];

                    return (
                      <label
                        key={preset.type}
                        className="flex items-start gap-3 p-3 hover:bg-slate-50 dark:hover:bg-dark-800/50 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedPresetTypes((prev) => [...prev, preset.type]);
                            } else {
                              setSelectedPresetTypes((prev) =>
                                prev.filter((t) => t !== preset.type),
                              );
                            }
                          }}
                          className="mt-1 rounded border-slate-300 text-primary-600"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-semibold text-slate-900 dark:text-dark-100">
                              {preset.name}
                            </span>
                            <Badge variant="soft" color={meta?.color || "neutral"} className="text-[10px]">
                              {meta?.label || preset.type}
                            </Badge>
                            {alreadyExists && (
                              <Badge variant="outlined" color="neutral" className="text-[10px]">
                                Already Exists (will skip)
                              </Badge>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 dark:text-dark-400 truncate mt-0.5">
                            {preset.subject}
                          </p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-200 dark:border-dark-700">
                <Button variant="outlined" type="button" onClick={() => setGenerateOpen(false)}>
                  Cancel
                </Button>
                <Button
                  color="primary"
                  type="submit"
                  disabled={seeding || selectedPresetTypes.length === 0}
                >
                  {seeding ? "Generating..." : "Generate Selected Templates"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Page>
  );
}
