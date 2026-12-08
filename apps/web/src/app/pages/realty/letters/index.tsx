import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router";
import axios from "@/utils/axios";
import { Page } from "@/components/shared/Page";
import { Card, Button, Badge, Select } from "@/components/ui";
import { CompanySiteSelector, useCompanySite } from "../_shared/CompanySiteFilter";
import { TablePagination, usePagination } from "../_shared/TablePagination";
import {
  printHtmlDocument,
  generateLetterPrintHtml,
} from "../_shared/realtyPrintUtils";
import {
  EnvelopeIcon,
  PlusIcon,
  PrinterIcon,
  ArrowPathIcon,
  EyeIcon,
  XMarkIcon,
  CheckCircleIcon,
  MagnifyingGlassIcon,
  Cog6ToothIcon,
} from "@heroicons/react/24/outline";

interface BookingOption {
  id: number;
  bookingNo: string;
  unitNo: string;
  customerName: string;
  agreementValue: number;
}

interface DynamicTemplateOption {
  id: number;
  siteId?: number | null;
  type: string;
  name: string;
  subject?: string | null;
  bodyHtml?: string | null;
  isDefault?: boolean;
}

interface LetterItem {
  id: number;
  letterNo: string;
  bookingId: number;
  templateId?: number;
  templateType: string;
  templateName?: string;
  siteId?: number | null;
  siteName?: string | null;
  projectLogoUrl?: string | null;
  projectDetails?: any;
  issueDate: string;
  sentVia?: string | null;
  subject?: string | null;
  content?: string | null;
  bookingNo?: string;
  unitNo?: string;
  customerName?: string;
}

const TEMPLATE_BADGE_MAP: Record<
  string,
  { label: string; color: "success" | "primary" | "warning" | "error" | "info" | "neutral" }
> = {
  allotment: { label: "Allotment Letter", color: "success" },
  demand: { label: "Demand Notice", color: "primary" },
  welcome: { label: "Welcome Kit", color: "info" },
  agreement_intimation: { label: "Agreement Intimation", color: "primary" },
  possession: { label: "Possession Offer", color: "success" },
  noc: { label: "Bank NOC", color: "info" },
  reminder: { label: "Payment Reminder", color: "warning" },
  interest: { label: "Interest Notice", color: "warning" },
  cancellation: { label: "Cancellation Warning", color: "error" },
  other: { label: "General Notice", color: "neutral" },
};

export default function RealtyCustomerLettersPage() {
  const siteFilter = useCompanySite();
  const [letters, setLetters] = useState<LetterItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [bookingOptions, setBookingOptions] = useState<BookingOption[]>([]);
  const [templates, setTemplates] = useState<DynamicTemplateOption[]>([]);

  // Search & Filters (All-fields searchable)
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [channelFilter, setChannelFilter] = useState("all");

  // Issue Letter Modal
  const [showIssueModal, setShowIssueModal] = useState(false);
  const [bookingSearch, setBookingSearch] = useState("");
  const [selectedBookingId, setSelectedBookingId] = useState<number | "">("");
  const [selectedTemplateId, setSelectedTemplateId] = useState<number | "">("");
  const [channel, setChannel] = useState("whatsapp_email");
  const [customSubject, setCustomSubject] = useState("");
  const [customBody, setCustomBody] = useState("");
  const [customizeContent, setCustomizeContent] = useState(false);
  const [issuing, setIssuing] = useState(false);

  // View Letter Modal
  const [viewingLetter, setViewingLetter] = useState<LetterItem | null>(null);

  // Toast
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const fetchLetters = async () => {
    try {
      setLoading(true);
      const params: Record<string, any> = {};
      if (siteFilter.selectedSiteId) {
        params.siteId = siteFilter.selectedSiteId;
      } else if (siteFilter.selectedCompanyId !== "all") {
        params.companyId = siteFilter.selectedCompanyId;
      }
      const res = await axios.get("/realty/post-sales/letters", { params });
      const raw = res.data?.data !== undefined ? res.data.data : res.data;
      setLetters(Array.isArray(raw) ? raw : []);
    } catch (err: any) {
      console.error("Failed to load letters:", err);
      setToast({ type: "error", text: "Failed to load issued letters." });
    } finally {
      setLoading(false);
    }
  };

  const fetchBookings = async () => {
    try {
      const params: Record<string, any> = {};
      if (siteFilter.selectedSiteId) {
        params.siteId = siteFilter.selectedSiteId;
      } else if (siteFilter.selectedCompanyId !== "all") {
        params.companyId = siteFilter.selectedCompanyId;
      }
      const res = await axios.get("/realty/post-sales/bookings", { params });
      const raw = res.data?.data !== undefined ? res.data.data : res.data;
      const rawList = Array.isArray(raw) ? raw : [];
      const list = rawList.map((b: any) => ({
        id: b.id,
        bookingNo: b.bookingNo,
        unitNo: b.unitNo,
        customerName: b.applicantFirstName
          ? `${b.applicantFirstName} ${b.applicantLastName || ""}`.trim()
          : "Customer",
        agreementValue: Number(b.agreementValue) || 0,
      }));
      setBookingOptions(list);
    } catch (err) {
      console.error("Failed to load bookings:", err);
    }
  };

  const fetchTemplates = async () => {
    try {
      const res = await axios.get("/realty/post-sales/letters/templates");
      const raw = res.data?.data !== undefined ? res.data.data : res.data;
      const list: DynamicTemplateOption[] = Array.isArray(raw) ? raw : [];
      setTemplates(list);
      if (list.length > 0 && !selectedTemplateId) {
        setSelectedTemplateId(list[0].id);
      }
    } catch (err) {
      console.error("Failed to load letter templates:", err);
    }
  };

  useEffect(() => {
    fetchLetters();
    fetchBookings();
    fetchTemplates();
  }, [siteFilter.selectedSiteId, siteFilter.selectedCompanyId]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(t);
  }, [toast]);

  const availableTemplates = useMemo(() => {
    return templates.filter(
      (t) =>
        !t.siteId ||
        !siteFilter.selectedSiteId ||
        Number(t.siteId) === Number(siteFilter.selectedSiteId),
    );
  }, [templates, siteFilter.selectedSiteId]);

  const selectedTemplate = useMemo(
    () => availableTemplates.find((t) => t.id === Number(selectedTemplateId)) || null,
    [availableTemplates, selectedTemplateId],
  );

  const filteredBookings = useMemo(() => {
    if (!bookingSearch.trim()) return bookingOptions;
    const q = bookingSearch.toLowerCase();
    return bookingOptions.filter(
      (b) =>
        b.bookingNo?.toLowerCase().includes(q) ||
        b.unitNo?.toLowerCase().includes(q) ||
        b.customerName?.toLowerCase().includes(q),
    );
  }, [bookingOptions, bookingSearch]);

  const handleOpenIssueModal = () => {
    setBookingSearch("");
    setCustomizeContent(false);
    setCustomSubject("");
    setCustomBody("");
    if (availableTemplates.length > 0) {
      const first = availableTemplates[0];
      setSelectedTemplateId(first.id);
      setCustomSubject(first.subject || "");
      setCustomBody(first.bodyHtml || "");
    }
    setShowIssueModal(true);
  };

  const handleTemplateChange = (tplId: number) => {
    setSelectedTemplateId(tplId);
    const tpl = availableTemplates.find((t) => t.id === tplId);
    if (tpl) {
      setCustomSubject(tpl.subject || "");
      setCustomBody(tpl.bodyHtml || "");
    }
  };

  const handleIssueLetter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBookingId) {
      setToast({ type: "error", text: "Please select a booking." });
      return;
    }
    if (!selectedTemplate) {
      setToast({ type: "error", text: "Please select a letter template." });
      return;
    }

    try {
      setIssuing(true);
      await axios.post("/realty/post-sales/letters/issue", {
        bookingId: Number(selectedBookingId),
        templateId: selectedTemplate.id,
        templateType: selectedTemplate.type,
        channel,
        ...(customizeContent && customSubject.trim() ? { customSubject: customSubject.trim() } : {}),
        ...(customizeContent && customBody.trim() ? { customBody } : {}),
      });

      setToast({
        type: "success",
        text: `"${selectedTemplate.name}" issued and queued for dispatch!`,
      });
      setShowIssueModal(false);
      setSelectedBookingId("");
      fetchLetters();
    } catch (err: any) {
      setToast({
        type: "error",
        text: err?.response?.data?.message || "Failed to issue letter.",
      });
    } finally {
      setIssuing(false);
    }
  };

  const getTemplateBadge = (type: string, templateName?: string) => {
    const meta = TEMPLATE_BADGE_MAP[type];
    if (meta) {
      return (
        <Badge variant="soft" color={meta.color}>
          {templateName || meta.label}
        </Badge>
      );
    }
    return (
      <Badge variant="soft" color="neutral">
        {templateName || type}
      </Badge>
    );
  };

  // Search across ALL fields
  const filteredLetters = useMemo(() => {
    const list = Array.isArray(letters) ? letters : [];
    return list.filter((ltr) => {
      if (typeFilter !== "all" && ltr.templateType !== typeFilter) return false;
      if (channelFilter !== "all" && (ltr.sentVia || "email") !== channelFilter) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const formattedDate = ltr.issueDate
          ? new Date(ltr.issueDate).toLocaleDateString("en-IN")
          : "";
        const searchableText = [
          ltr.letterNo,
          `LTR-${ltr.id}`,
          ltr.bookingNo,
          ltr.unitNo,
          ltr.customerName,
          ltr.templateType,
          ltr.templateName,
          ltr.siteName,
          ltr.subject,
          ltr.content,
          ltr.sentVia,
          ltr.issueDate,
          formattedDate,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();

        if (!searchableText.includes(q)) return false;
      }
      return true;
    });
  }, [letters, searchQuery, typeFilter, channelFilter]);

  const lettersPagination = usePagination(filteredLetters, 20);

  return (
    <Page title="Customer Communication & Letters">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-dark-100 flex items-center gap-2">
              <EnvelopeIcon className="size-7 text-primary-600" />
              Customer Communication &amp; Letters
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <CompanySiteSelector
              companies={siteFilter.companies}
              filteredSites={siteFilter.filteredSites}
              selectedCompanyId={siteFilter.selectedCompanyId}
              selectedSiteId={siteFilter.selectedSiteId}
              onCompanyChange={siteFilter.setSelectedCompanyId}
              onSiteChange={siteFilter.setSelectedSiteId}
            />
            <Link to="/realty/setup/letters">
              <Button variant="outlined" className="text-xs py-2 px-3 flex items-center gap-1.5">
                <Cog6ToothIcon className="size-4" />
                Templates
              </Button>
            </Link>
            <Button
              variant="outlined"
              onClick={fetchLetters}
              disabled={loading}
              className="text-xs py-2 px-3 flex items-center gap-1.5"
            >
              <ArrowPathIcon className={`size-4 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </Button>
            <Button
              color="primary"
              onClick={handleOpenIssueModal}
              className="text-xs py-2 px-3 flex items-center gap-1.5"
            >
              <PlusIcon className="size-4" />
              Issue New Letter
            </Button>
          </div>
        </div>

        {toast && (
          <div
            className={`p-4 rounded-lg flex items-center justify-between border ${
              toast.type === "success"
                ? "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900"
                : "bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900"
            }`}
          >
            <div className="flex items-center gap-2">
              <CheckCircleIcon className="size-5 text-emerald-600" />
              <span className="text-sm font-medium">{toast.text}</span>
            </div>
            <button onClick={() => setToast(null)} className="text-slate-400 hover:text-slate-600">
              <XMarkIcon className="size-5" />
            </button>
          </div>
        )}

        {/* All-Fields Search & Filter Bar */}
        <Card className="p-4 border">
          <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
            <div className="relative flex-1 max-w-lg">
              <MagnifyingGlassIcon className="size-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search across all fields: Letter #, Booking, Unit, Customer, Subject, Date, Channel..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 text-slate-900 dark:text-dark-100"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 text-slate-900 dark:text-dark-100"
              >
                <option value="all">All Categories</option>
                {Object.entries(TEMPLATE_BADGE_MAP).map(([key, meta]) => (
                  <option key={key} value={key}>
                    {meta.label}
                  </option>
                ))}
              </Select>

              <Select
                value={channelFilter}
                onChange={(e) => setChannelFilter(e.target.value)}
                className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 text-slate-900 dark:text-dark-100"
              >
                <option value="all">All Channels</option>
                <option value="whatsapp_email">WhatsApp &amp; Email</option>
                <option value="email">Email Only</option>
                <option value="whatsapp">WhatsApp Only</option>
                <option value="print">Physical Print</option>
              </Select>

              {(searchQuery || typeFilter !== "all" || channelFilter !== "all") && (
                <Button
                  variant="outlined"
                  onClick={() => {
                    setSearchQuery("");
                    setTypeFilter("all");
                    setChannelFilter("all");
                  }}
                  className="text-xs py-2 px-3"
                >
                  Clear
                </Button>
              )}
            </div>
          </div>
        </Card>

        {/* Letters Issued Table */}
        <Card className="overflow-hidden">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Issued Customer Letters &amp; Notices
            </h3>
            <span className="text-xs text-slate-500">
              {filteredLetters.length} of {letters.length} document(s)
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-600 dark:text-slate-400">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs uppercase font-semibold text-slate-700 dark:text-slate-300">
                <tr>
                  <th className="px-4 py-3">Letter #</th>
                  <th className="px-4 py-3">Template / Type</th>
                  <th className="px-4 py-3">Booking / Unit</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Subject</th>
                  <th className="px-4 py-3">Issue Date</th>
                  <th className="px-4 py-3">Dispatched Via</th>
                  <th className="px-4 py-3 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                      Loading issued letters...
                    </td>
                  </tr>
                ) : filteredLetters.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                      {letters.length === 0
                        ? 'No customer letters have been issued yet. Click "Issue New Letter" to generate allotment, reminder, or NOC letters.'
                        : "No issued letters match your search or filter criteria."}
                    </td>
                  </tr>
                ) : (
                  lettersPagination.pagedItems.map((ltr) => (
                    <tr key={ltr.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                        {ltr.letterNo || `LTR-${ltr.id}`}
                      </td>
                      <td className="px-4 py-3">
                        {getTemplateBadge(ltr.templateType, ltr.templateName)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900 dark:text-white">
                          Unit {ltr.unitNo || "-"}
                        </div>
                        <div className="text-xs text-slate-500">{ltr.bookingNo || "-"}</div>
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">
                        {ltr.customerName || "Customer"}
                      </td>
                      <td className="px-4 py-3 max-w-xs">
                        <div className="truncate text-xs text-slate-600 dark:text-slate-300">
                          {ltr.subject || "-"}
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {new Date(ltr.issueDate).toLocaleDateString("en-IN")}
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-xs font-mono uppercase bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">
                          {ltr.sentVia || "WhatsApp & Email"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            title="View / Print Document"
                            onClick={() => setViewingLetter(ltr)}
                            className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <EyeIcon className="size-4" />
                          </button>
                          <button
                            title="Print Document"
                            onClick={() => {
                              printHtmlDocument(
                                `Letter-${ltr.letterNo || ltr.id}`,
                                generateLetterPrintHtml({
                                  letter: ltr,
                                  company: ltr.projectDetails,
                                  siteId: ltr.siteId ?? siteFilter.selectedSiteId,
                                  siteName: ltr.siteName || undefined,
                                  projectLogoUrl: ltr.projectLogoUrl || undefined,
                                }),
                              );
                            }}
                            className="p-1.5 text-blue-600 hover:text-blue-800 dark:hover:text-blue-400 rounded hover:bg-blue-50 dark:hover:bg-blue-950"
                          >
                            <PrinterIcon className="size-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <TablePagination pagination={lettersPagination} />
        </Card>

        {/* MODAL 1: Issue Letter (Dynamic Templates + Searchable Bookings) */}
        {showIssueModal && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white dark:bg-slate-900 rounded-xl shadow-2xl max-w-2xl w-full p-6 border border-slate-200 dark:border-slate-800 max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  Issue Customer Letter / Statutory Notice
                </h3>
                <button
                  onClick={() => setShowIssueModal(false)}
                  className="text-slate-400 hover:text-slate-600"
                >
                  <XMarkIcon className="size-5" />
                </button>
              </div>

              <form onSubmit={handleIssueLetter} className="py-4 space-y-4">
                <div>
                  <label className="text-xs font-semibold text-slate-500 uppercase">
                    Select Booking Account *
                  </label>
                  <div className="relative mt-1 mb-1.5">
                    <MagnifyingGlassIcon className="size-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Filter bookings by booking #, unit #, or customer name..."
                      value={bookingSearch}
                      onChange={(e) => setBookingSearch(e.target.value)}
                      className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-slate-900 dark:text-white"
                    />
                  </div>
                  <Select
                    required
                    value={selectedBookingId}
                    onChange={(e) => setSelectedBookingId(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  >
                    <option value="">
                      -- Choose active customer booking ({filteredBookings.length}) --
                    </option>
                    {filteredBookings.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.bookingNo} - Unit {b.unitNo} ({b.customerName})
                      </option>
                    ))}
                  </Select>
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-500 uppercase">
                      Letter Template *
                    </label>
                    <Link
                      to="/realty/setup/letters"
                      className="text-[11px] font-semibold text-primary-600 hover:underline"
                    >
                      Manage / Customize Templates →
                    </Link>
                  </div>
                  {availableTemplates.length === 0 ? (
                    <div className="mt-1 p-3 rounded-lg border border-amber-200 bg-amber-50 text-xs text-amber-900">
                      No active templates found.{" "}
                      <Link to="/realty/setup/letters" className="font-bold underline">
                        Generate standard templates in Setup → Letter Templates
                      </Link>
                      .
                    </div>
                  ) : (
                    <Select
                      required
                      value={selectedTemplateId}
                      onChange={(e) => handleTemplateChange(Number(e.target.value))}
                      className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                    >
                      {availableTemplates.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name} ({TEMPLATE_BADGE_MAP[t.type]?.label || t.type})
                          {t.isDefault ? " ★" : ""}
                        </option>
                      ))}
                    </Select>
                  )}
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-500 uppercase">
                    Dispatch Channel
                  </label>
                  <Select
                    value={channel}
                    onChange={(e) => setChannel(e.target.value)}
                    className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  >
                    <option value="whatsapp_email">WhatsApp &amp; Email (Automated)</option>
                    <option value="email">Email Only (PDF Attachment)</option>
                    <option value="whatsapp">WhatsApp Only</option>
                    <option value="print">Print for Physical Courier</option>
                  </Select>
                </div>

                {selectedTemplate && (
                  <div className="space-y-2 pt-1">
                    <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={customizeContent}
                        onChange={(e) => setCustomizeContent(e.target.checked)}
                        className="rounded border-slate-300 text-primary-600"
                      />
                      Customize subject or body for this letter only
                    </label>

                    {customizeContent ? (
                      <div className="space-y-2 p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40">
                        <input
                          type="text"
                          value={customSubject}
                          onChange={(e) => setCustomSubject(e.target.value)}
                          placeholder="Custom Subject"
                          className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                        />
                        <textarea
                          rows={5}
                          value={customBody}
                          onChange={(e) => setCustomBody(e.target.value)}
                          className="w-full px-3 py-1.5 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                        />
                      </div>
                    ) : (
                      <div className="p-3 bg-blue-50 dark:bg-blue-950/30 rounded-lg border border-blue-200 dark:border-blue-900/40 text-xs text-blue-900 dark:text-blue-200 space-y-1">
                        <p className="font-semibold">
                          Subject: {selectedTemplate.subject || "Auto-generated"}
                        </p>
                        <p className="text-[11px] text-blue-800 dark:text-blue-300">
                          Merge fields ({"{{customer_name}}"}, {"{{unit_no}}"}, {"{{agreement_value}}"},{" "}
                          {"{{outstanding_amount}}"}, {"{{date}}"}, etc.) will be auto-resolved from the selected booking.
                        </p>
                      </div>
                    )}
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                  <Button variant="outlined" type="button" onClick={() => setShowIssueModal(false)}>
                    Cancel
                  </Button>
                  <Button
                    color="primary"
                    type="submit"
                    disabled={issuing || availableTemplates.length === 0}
                  >
                    {issuing ? "Generating..." : "Generate & Dispatch Letter"}
                  </Button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* MODAL 2: View / Print Letter (1:1 WYSIWYG with Print A4) */}
        {viewingLetter && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-slate-100 dark:bg-dark-900 rounded-xl shadow-2xl max-w-3xl w-full text-slate-900 max-h-[92vh] flex flex-col overflow-hidden border border-slate-200 dark:border-dark-700">
              <div className="flex justify-between items-center px-6 py-3.5 bg-white dark:bg-dark-800 border-b border-slate-200 dark:border-dark-700 gap-3">
                <div className="text-sm font-bold text-slate-800 dark:text-dark-100 truncate">
                  {viewingLetter.letterNo || `LTR-${viewingLetter.id}`} —{" "}
                  {viewingLetter.customerName || "Customer"}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    variant="outlined"
                    onClick={() =>
                      printHtmlDocument(
                        `Letter-${viewingLetter.letterNo || viewingLetter.id}`,
                        generateLetterPrintHtml({
                          letter: viewingLetter,
                          company: viewingLetter.projectDetails,
                          siteId: viewingLetter.siteId ?? siteFilter.selectedSiteId,
                          siteName: viewingLetter.siteName || undefined,
                          projectLogoUrl: viewingLetter.projectLogoUrl || undefined,
                        }),
                      )
                    }
                    className="text-xs py-1.5 px-3 flex items-center gap-1 bg-primary-50 text-primary-700 border-primary-300"
                  >
                    <PrinterIcon className="size-4" />
                    Print (Clean A4)
                  </Button>
                  <button
                    onClick={() => setViewingLetter(null)}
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
                    __html: generateLetterPrintHtml({
                      letter: viewingLetter,
                      company: viewingLetter.projectDetails,
                      siteId: viewingLetter.siteId ?? siteFilter.selectedSiteId,
                      siteName: viewingLetter.siteName || undefined,
                      projectLogoUrl: viewingLetter.projectLogoUrl || undefined,
                    }),
                  }}
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </Page>
  );
}
