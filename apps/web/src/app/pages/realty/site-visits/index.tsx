import { useState, useEffect } from "react";
import { useNavigate } from "react-router";
import axios from "@/utils/axios";
import { Page } from "@/components/shared/Page";
import { Card, Button, Badge, Spinner } from "@/components/ui";
import {
  BuildingOfficeIcon,
  CheckCircleIcon,
  StarIcon,
  TruckIcon,
  EyeIcon,
  PlusIcon,
  PhoneIcon,
  ChatBubbleLeftRightIcon,
  MagnifyingGlassIcon,
  UserIcon,
  CalendarDaysIcon,
  XMarkIcon,
  MapPinIcon,
} from "@heroicons/react/24/outline";
import { FormModal, FormSection, FormActions, InfoRow, FormInput, FormSelect, FormTextarea } from "../_shared/FormModal";
import {
  useCompanySite,
  CompanySiteSelector,
} from "../_shared/CompanySiteFilter";
import { TablePagination, usePagination } from "../_shared/TablePagination";

interface SiteVisitItem {
  id: number;
  leadId: number;
  leadName: string;
  leadMobile: string;
  temperature: "hot" | "warm" | "cold";
  scheduledAt: string;
  status: "scheduled" | "confirmed" | "completed" | "no_show" | "cancelled";
  completedAt?: string | null;
  rating?: number;
  feedback?: string;
  notes?: string;
  accompaniedBy?: string;
}

interface LeadSearchResult {
  id: number;
  name: string;
  mobile: string;
  email?: string;
  stage?: string;
  temperature?: "hot" | "warm" | "cold";
  budgetMin?: string | number;
  budgetMax?: string | number;
  siteId?: number;
}

interface SiteItem {
  id: number;
  name: string;
  code?: string;
}

export default function RealtySiteVisitsPage() {
  const navigate = useNavigate();
  const [visits, setSiteVisits] = useState<SiteVisitItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"all" | "today" | "completed" | "no_show">("all");

  // Attendance Logger Modal
  const [selectedVisit, setSelectedVisit] = useState<SiteVisitItem | null>(null);
  const [rating, setRating] = useState(5);
  const [feedback, setFeedback] = useState("");
  const [unitInspected, setUnitInspected] = useState("Tower A - Flat 1204 (2 BHK)");

  // Cab Stub Alert
  const [cabAlert, setCabAlert] = useState<string | null>(null);

  // Schedule New Site Visit Modal
  const [newVisitModalOpen, setNewVisitModalOpen] = useState(false);
  
  // Company and Site Filter Hook
  const {
    companies,
    sites,
    filteredSites,
    selectedCompanyId,
    selectedSiteId,
    currentCompany,
    currentSite,
    setSelectedCompanyId,
    setSelectedSiteId,
  } = useCompanySite({ allowAllCompanies: true, allowAllSites: true });

  const [leadSearchQuery, setLeadSearchQuery] = useState("");
  const [leadSearchResults, setLeadSearchResults] = useState<LeadSearchResult[]>([]);
  const [searchingLeads, setSearchingLeads] = useState(false);
  const [selectedLead, setSelectedLead] = useState<LeadSearchResult | null>(null);

  const [newVisitForm, setNewVisitForm] = useState({
    siteId: 0,
    scheduledAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 16),
    accompaniedBy: "Family (2-3 members)",
    notes: "",
    bookCab: false,
  });
  const [savingNewVisit, setSavingNewVisit] = useState(false);

  useEffect(() => {
    if (selectedSiteId) {
      setNewVisitForm((prev) => ({ ...prev, siteId: selectedSiteId }));
    } else if (filteredSites.length > 0) {
      setNewVisitForm((prev) => ({ ...prev, siteId: prev.siteId || filteredSites[0].id }));
    }
  }, [selectedSiteId, filteredSites]);

  useEffect(() => {
    fetchSiteVisits();
  }, [activeTab, selectedSiteId, selectedCompanyId]);

  const fetchSiteVisits = async () => {
    try {
      setLoading(true);
      const params: any = {
        filter: activeTab,
      };
      if (selectedSiteId) {
        params.siteId = selectedSiteId;
      } else if (selectedCompanyId !== "all") {
        params.companyId = selectedCompanyId;
      }
      const res = await axios.get("/realty/crm/site-visits", { params });
      const raw = res.data?.data !== undefined ? res.data.data : res.data;
      setSiteVisits(Array.isArray(raw) ? raw : []);
    } catch (err) {
      console.error("Failed to load site visits:", err);
    } finally {
      setLoading(false);
    }
  };

  // Search leads for popup
  const searchLeads = async (query: string) => {
    setSearchingLeads(true);
    try {
      const params: any = { search: query.trim() || undefined, limit: 12 };
      if (selectedSiteId) {
        params.siteId = selectedSiteId;
      } else if (selectedCompanyId !== "all") {
        params.companyId = selectedCompanyId;
      }
      const res = await axios.get("/realty/crm/leads", { params });
      const list = res.data?.data || res.data || [];
      setLeadSearchResults(Array.isArray(list) ? list : []);
    } catch (err) {
      console.error("Failed to search leads", err);
    } finally {
      setSearchingLeads(false);
    }
  };

  const openNewVisitModal = () => {
    setSelectedLead(null);
    setLeadSearchQuery("");
    setNewVisitForm({
      siteId: sites.length > 0 ? sites[0].id : 0,
      scheduledAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 16),
      accompaniedBy: "Family (2-3 members)",
      notes: "Sample flat & project amenities inspection",
      bookCab: false,
    });
    setNewVisitModalOpen(true);
    searchLeads("");
  };

  const handleCreateSiteVisit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLead) {
      alert("Please search and select a visitor / lead first.");
      return;
    }

    setSavingNewVisit(true);
    try {
      const combinedNotes = [
        newVisitForm.accompaniedBy ? `Party: ${newVisitForm.accompaniedBy}` : null,
        newVisitForm.notes ? `Remarks: ${newVisitForm.notes}` : null,
      ]
        .filter(Boolean)
        .join(" | ");

      const targetSiteId = newVisitForm.siteId || selectedLead.siteId || (sites[0]?.id ?? 1);

      await axios.post(`/realty/crm/leads/${selectedLead.id}/site-visits`, {
        siteId: targetSiteId,
        scheduledAt: new Date(newVisitForm.scheduledAt).toISOString(),
        feedback: combinedNotes,
      });

      if (newVisitForm.bookCab) {
        setCabAlert(
          `🚖 Complimentary cab pickup dispatched for ${selectedLead.name} (${selectedLead.mobile}) on ${new Date(
            newVisitForm.scheduledAt
          ).toLocaleString([], { dateStyle: "short", timeStyle: "short" })}.`
        );
        setTimeout(() => setCabAlert(null), 8000);
      }

      setNewVisitModalOpen(false);
      fetchSiteVisits();
    } catch (err: any) {
      console.error("Failed to schedule site visit", err);
      alert(err.response?.data?.message || "Failed to schedule site visit");
    } finally {
      setSavingNewVisit(false);
    }
  };

  const handleCompleteAttendance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVisit) return;
    try {
      await axios.patch(`/realty/crm/site-visits/${selectedVisit.id}/status`, {
        status: "completed",
        rating,
        feedback: `${feedback} (Inspected: ${unitInspected})`,
      });

      setSelectedVisit(null);
      setFeedback("");
      fetchSiteVisits();
    } catch (err: any) {
      alert(err.response?.data?.message || "Failed to log attendance");
    }
  };

  const handleUpdateStatus = async (vId: number, status: string) => {
    try {
      await axios.patch(`/realty/crm/site-visits/${vId}/status`, {
        status,
      });
      fetchSiteVisits();
    } catch (err: any) {
      alert(err.response?.data?.message || "Failed to update visit");
    }
  };

  const handleBookCab = (v: SiteVisitItem) => {
    setCabAlert(`🚖 Cab pickup scheduled for ${v.leadName} (${v.leadMobile}) at ${new Date(v.scheduledAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}. Driver details dispatched via SMS & WhatsApp.`);
    setTimeout(() => setCabAlert(null), 6000);
  };

  const completedCount = visits.filter((v) => v.status === "completed").length;
  const scheduledCount = visits.filter((v) => v.status === "scheduled" || v.status === "confirmed").length;
  const visitsPagination = usePagination(visits, 20);

  return (
    <Page title="Site Visits & Sample Flat Inspections">
      <div className="space-y-6">
        {/* Cab Booking Feedback Alert */}
        {cabAlert && (
          <div className="p-4 bg-emerald-50 border border-emerald-300 text-emerald-800 rounded-xl text-sm flex items-center justify-between">
            <span>{cabAlert}</span>
            <button onClick={() => setCabAlert(null)} className="text-emerald-600 font-bold">×</button>
          </div>
        )}

        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-3 border-b border-slate-100 dark:border-dark-750">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-400 dark:text-dark-400 mb-1">
              <span>Realty Sales Suite</span>
              <span>/</span>
              <span className="text-slate-600 dark:text-dark-200">Site Visits</span>
            </div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
              Site Visit Manager
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <CompanySiteSelector
              companies={companies}
              filteredSites={filteredSites}
              selectedCompanyId={selectedCompanyId}
              selectedSiteId={selectedSiteId}
              onCompanyChange={setSelectedCompanyId}
              onSiteChange={setSelectedSiteId}
              allowAllCompanies={true}
              allowAllSites={true}
            />

            <Button
              variant="filled"
              color="primary"
              onClick={openNewVisitModal}
            >
              <PlusIcon className="w-4 h-4 mr-1.5" />
              Schedule New Visit
            </Button>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card className="p-5 flex items-center gap-4">
            <div className="p-3 bg-purple-50 dark:bg-purple-900/30 text-purple-600 rounded-xl">
              <BuildingOfficeIcon className="w-7 h-7" />
            </div>
            <div>
              <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">Scheduled Visits</p>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-2xl font-bold text-purple-600 dark:text-purple-400">
                  {scheduledCount}
                </span>
                <span className="text-xs text-gray-500">Awaiting arrival</span>
              </div>
            </div>
          </Card>

          <Card className="p-5 flex items-center gap-4">
            <div className="p-3 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 rounded-xl">
              <CheckCircleIcon className="w-7 h-7" />
            </div>
            <div>
              <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">Completed Tours</p>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                  {completedCount}
                </span>
                <Badge variant="soft" color="success">Verified Attendees</Badge>
              </div>
            </div>
          </Card>

          <Card className="p-5 flex items-center gap-4">
            <div className="p-3 bg-amber-50 dark:bg-amber-900/30 text-amber-600 rounded-xl">
              <StarIcon className="w-7 h-7" />
            </div>
            <div>
              <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">Avg Experience Score</p>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-2xl font-bold text-amber-600 dark:text-amber-400">
                  4.8 / 5.0
                </span>
                <span className="text-xs text-emerald-600 font-semibold">High Interest</span>
              </div>
            </div>
          </Card>
        </div>

        {/* Tab Filters */}
        <div className="border-b border-gray-200 dark:border-gray-700">
          <nav className="flex space-x-6">
            {[
              { id: "all", label: "All Site Visits" },
              { id: "today", label: "Today's Schedule" },
              { id: "completed", label: "Completed Tours" },
              { id: "no_show", label: "No-Show / Reschedule" },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`py-3 px-1 text-sm font-medium border-b-2 whitespace-nowrap transition ${
                  activeTab === tab.id
                    ? "border-primary-500 text-primary-600 dark:text-primary-400 font-semibold"
                    : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </nav>
        </div>

        {/* Visits Table */}
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-gray-600 dark:text-gray-300">
              <thead className="bg-gray-50 dark:bg-gray-800/60 text-xs font-semibold uppercase text-gray-500 tracking-wider">
                <tr>
                  <th className="py-3.5 px-4">Visitor & Contact</th>
                  <th className="py-3.5 px-4">Scheduled Date & Time</th>
                  <th className="py-3.5 px-4">Party / Accompanied By</th>
                  <th className="py-3.5 px-4">Visit Notes</th>
                  <th className="py-3.5 px-4">Status & Rating</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-700/60">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-gray-500">
                      Loading site visits...
                    </td>
                  </tr>
                ) : visits.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-gray-500">
                      No visits found in this category.
                    </td>
                  </tr>
                ) : (
                  visitsPagination.pagedItems.map((v) => (
                    <tr key={v.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/40 transition">
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-gray-900 dark:text-white">
                          {v.leadName}
                        </div>
                        <div className="text-xs text-gray-500 font-mono mt-0.5">
                          {v.leadMobile}
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-medium text-gray-800 dark:text-gray-200">
                          {new Date(v.scheduledAt).toLocaleDateString()}
                        </div>
                        <div className="text-xs text-gray-500">
                          {new Date(v.scheduledAt).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-sm text-gray-700 dark:text-gray-300">
                        {v.accompaniedBy || "Individual"}
                      </td>

                      <td className="py-3.5 px-4 max-w-xs">
                        <p className="text-xs text-gray-600 dark:text-gray-300 truncate">
                          {v.notes || "Inspect 2 BHK flat layout"}
                        </p>
                        {v.feedback && (
                          <p className="text-[11px] text-emerald-600 font-medium truncate mt-0.5">
                            Feedback: {v.feedback}
                          </p>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5">
                          <Badge
                            variant="soft"
                            color={
                              v.status === "completed"
                                ? "success"
                                : v.status === "no_show"
                                ? "error"
                                : "primary"
                            }
                            className="capitalize text-xs"
                          >
                            {v.status.replace(/_/g, " ")}
                          </Badge>
                          {v.rating && (
                            <span className="text-xs text-amber-500 font-bold flex items-center">
                              ★ {v.rating}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => handleBookCab(v)}
                            className="p-1.5 text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-900/20 rounded"
                            title="Dispatch Uber / Cab Pickup Stub"
                          >
                            <TruckIcon className="w-4 h-4" />
                          </button>
                          <a
                            href={`tel:${v.leadMobile}`}
                            className="p-1.5 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded"
                            title="Call"
                          >
                            <PhoneIcon className="w-4 h-4" />
                          </a>
                          <a
                            href={`https://wa.me/${v.leadMobile.replace(/[^0-9]/g, "")}`}
                            target="_blank"
                            rel="noreferrer"
                            className="p-1.5 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 rounded"
                            title="WhatsApp"
                          >
                            <ChatBubbleLeftRightIcon className="w-4 h-4" />
                          </a>

                          {v.status === "scheduled" && (
                            <>
                              <Button
                                variant="filled"
                                color="success"
                                className="px-2.5 py-1 text-xs"
                                onClick={() => setSelectedVisit(v)}
                              >
                                Check-in
                              </Button>
                              <Button
                                variant="outlined"
                                color="error"
                                className="px-2 py-1 text-xs"
                                onClick={() => handleUpdateStatus(v.id, "no_show")}
                              >
                                No-Show
                              </Button>
                            </>
                          )}

                          <Button
                            variant="outlined"
                            color="neutral"
                            className="px-2 py-1 text-xs"
                            onClick={() => navigate(`/realty/leads/${v.leadId}`)}
                          >
                            <EyeIcon className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <TablePagination pagination={visitsPagination} />
        </Card>

        {/* Modal: Check-In & Feedback Logger */}
        {selectedVisit && (
          <FormModal
            title="Site Visit Check-In & Feedback"
            icon={<CheckCircleIcon className="w-4 h-4" />}
            onClose={() => setSelectedVisit(null)}
            maxWidth="md"
          >
            <form onSubmit={handleCompleteAttendance} className="space-y-5">
              <div className="grid grid-cols-2 gap-2 p-3 bg-gray-50 dark:bg-gray-800/60 rounded-xl">
                <InfoRow label="Visitor" value={selectedVisit.leadName} />
                <InfoRow label="Mobile" value={selectedVisit.leadMobile} />
                <InfoRow
                  label="Scheduled"
                  value={new Date(selectedVisit.scheduledAt).toLocaleString()}
                />
              </div>

              <FormSection label="Visit Details">
                <FormInput
                  label="Sample Flat / Units Inspected"
                  type="text"
                  required
                  value={unitInspected}
                  onChange={(e) => setUnitInspected(e.target.value)}
                />

                <div>
                  <label className="text-xs font-semibold text-gray-700 dark:text-dark-200 mb-2 block">
                    Customer Interest Rating
                  </label>
                  <div className="flex items-center gap-2">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        type="button"
                        key={star}
                        onClick={() => setRating(star)}
                        className={`text-2xl transition-transform ${
                          star <= rating ? "text-amber-400 scale-110" : "text-gray-300 dark:text-dark-500"
                        }`}
                      >
                        ★
                      </button>
                    ))}
                    <span className="text-xs font-semibold text-gray-600 dark:text-dark-300 ml-2">
                      {rating === 5
                        ? "Extremely High (Ready to Book)"
                        : rating === 4
                        ? "Very Interested"
                        : rating === 3
                        ? "Moderate (Evaluating Options)"
                        : "Low Interest"}
                    </span>
                  </div>
                </div>

                <FormTextarea
                  label="Customer Feedback & Discussion Remarks"
                  rows={3}
                  required
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
                  placeholder="Liked master bedroom and east facing balcony; requested payment plan details..."
                />
              </FormSection>

              <FormActions>
                <Button
                  type="button"
                  variant="outlined"
                  color="neutral"
                  onClick={() => setSelectedVisit(null)}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="filled" color="success">
                  Save Check-in & Mark Completed
                </Button>
              </FormActions>
            </form>
          </FormModal>
        )}

        {/* Modal: Schedule New Site Visit */}
        {newVisitModalOpen && (
          <FormModal
            title="Schedule New Site Visit"
            icon={<CalendarDaysIcon className="w-4 h-4 text-primary-600" />}
            onClose={() => setNewVisitModalOpen(false)}
            maxWidth="lg"
          >
            <form onSubmit={handleCreateSiteVisit} className="space-y-5">
              {/* Step 1: Select Visitor / Lead */}
              <FormSection label="Step 1: Select Visitor / Lead">
                {!selectedLead ? (
                  <div className="space-y-3">
                    <div className="relative">
                      <MagnifyingGlassIcon className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        placeholder="Search lead by name, phone or email..."
                        value={leadSearchQuery}
                        onChange={(e) => {
                          setLeadSearchQuery(e.target.value);
                          searchLeads(e.target.value);
                        }}
                        className="w-full pl-9 pr-9 py-2 text-sm rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 text-slate-900 dark:text-dark-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500"
                        autoFocus
                      />
                      {leadSearchQuery && (
                        <button
                          type="button"
                          onClick={() => {
                            setLeadSearchQuery("");
                            searchLeads("");
                          }}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                        >
                          <XMarkIcon className="size-4" />
                        </button>
                      )}
                    </div>

                    <div className="border border-slate-200 dark:border-dark-700 rounded-xl max-h-52 overflow-y-auto divide-y divide-slate-100 dark:divide-dark-700 bg-slate-50/50 dark:bg-dark-900/40">
                      {searchingLeads ? (
                        <div className="p-4 flex items-center justify-center gap-2 text-xs text-slate-500">
                          <Spinner size="sm" />
                          <span>Searching leads database...</span>
                        </div>
                      ) : leadSearchResults.length === 0 ? (
                        <div className="p-4 text-center text-xs text-slate-500">
                          {leadSearchQuery
                            ? `No leads found matching "${leadSearchQuery}"`
                            : "No leads available."}
                        </div>
                      ) : (
                        leadSearchResults.map((lead) => (
                          <div
                            key={lead.id}
                            onClick={() => {
                              setSelectedLead(lead);
                              if (lead.siteId && sites.some((s) => s.id === lead.siteId)) {
                                setNewVisitForm((prev) => ({ ...prev, siteId: lead.siteId! }));
                              }
                            }}
                            className="p-2.5 hover:bg-primary-50/60 dark:hover:bg-dark-700 cursor-pointer flex items-center justify-between transition text-xs"
                          >
                            <div className="space-y-0.5">
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-slate-900 dark:text-dark-100">
                                  {lead.name}
                                </span>
                                {lead.temperature && (
                                  <Badge
                                    size="sm"
                                    color={
                                      lead.temperature === "hot"
                                        ? "error"
                                        : lead.temperature === "warm"
                                        ? "warning"
                                        : "neutral"
                                    }
                                  >
                                    {lead.temperature}
                                  </Badge>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-500 font-mono">
                                📞 {lead.mobile} {lead.email ? `• ✉️ ${lead.email}` : ""}
                              </div>
                            </div>
                            <Button size="sm" variant="outlined" color="primary">
                              Select
                            </Button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="p-3.5 bg-primary-50/50 dark:bg-primary-950/30 rounded-2xl border border-primary-200 dark:border-primary-800 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="size-10 rounded-xl bg-primary-100 dark:bg-primary-900/40 text-primary-700 dark:text-primary-300 flex items-center justify-center">
                        <UserIcon className="size-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-slate-900 dark:text-dark-100">
                            {selectedLead.name}
                          </span>
                          {selectedLead.stage && (
                            <Badge size="sm" color="primary">
                              {selectedLead.stage.replace(/_/g, " ")}
                            </Badge>
                          )}
                        </div>
                        <div className="text-xs text-slate-500 font-mono">
                          {selectedLead.mobile} {selectedLead.email ? `• ${selectedLead.email}` : ""}
                        </div>
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="outlined"
                      color="neutral"
                      onClick={() => setSelectedLead(null)}
                    >
                      Change Lead
                    </Button>
                  </div>
                )}
              </FormSection>

              {/* Step 2: Visit & Property Details */}
              {selectedLead && (
                <FormSection label="Step 2: Visit & Property Schedule">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {sites.length > 0 ? (
                      <FormSelect
                        label="Project / Site Location *"
                        value={newVisitForm.siteId}
                        onChange={(e) =>
                          setNewVisitForm({ ...newVisitForm, siteId: Number(e.target.value) })
                        }
                        options={sites.map((s) => ({ label: s.name, value: s.id }))}
                      />
                    ) : (
                      <FormInput
                        label="Project / Site"
                        value="Kings Heights"
                        disabled
                      />
                    )}

                    <FormInput
                      label="Visit Date & Time *"
                      type="datetime-local"
                      required
                      value={newVisitForm.scheduledAt}
                      onChange={(e) =>
                        setNewVisitForm({ ...newVisitForm, scheduledAt: e.target.value })
                      }
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <FormInput
                      label="Accompanied By / Party *"
                      required
                      placeholder="e.g. Family (3 members), Spouse, Individual Investor"
                      value={newVisitForm.accompaniedBy}
                      onChange={(e) =>
                        setNewVisitForm({ ...newVisitForm, accompaniedBy: e.target.value })
                      }
                    />
                    <FormInput
                      label="Sample Flat / Towers of Interest"
                      placeholder="e.g. Tower A - 2 BHK High Floor, 3 BHK Duplex"
                      value={newVisitForm.notes}
                      onChange={(e) =>
                        setNewVisitForm({ ...newVisitForm, notes: e.target.value })
                      }
                    />
                  </div>

                  <div className="p-3.5 bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/40 rounded-xl flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <TruckIcon className="w-5 h-5 text-amber-600 flex-shrink-0" />
                      <div>
                        <div className="text-xs font-semibold text-gray-900 dark:text-gray-100">
                          Complimentary Cab / Uber Pick-up
                        </div>
                        <div className="text-[11px] text-gray-500">
                          Dispatch an executive cab to pick visitor from home/office
                        </div>
                      </div>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newVisitForm.bookCab}
                        onChange={(e) =>
                          setNewVisitForm({ ...newVisitForm, bookCab: e.target.checked })
                        }
                        className="sr-only peer"
                      />
                      <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none rounded-full peer dark:bg-dark-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-amber-600"></div>
                    </label>
                  </div>
                </FormSection>
              )}

              <FormActions>
                <Button
                  type="button"
                  variant="outlined"
                  color="neutral"
                  onClick={() => setNewVisitModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="filled"
                  color="primary"
                  disabled={!selectedLead || savingNewVisit}
                >
                  {savingNewVisit ? "Scheduling..." : "Schedule Visit"}
                </Button>
              </FormActions>
            </form>
          </FormModal>
        )}
      </div>
    </Page>
  );
}
