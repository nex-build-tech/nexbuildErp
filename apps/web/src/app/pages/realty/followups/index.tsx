import { useState, useEffect } from "react";
import { useNavigate } from "react-router";
import axios from "@/utils/axios";
import { Page } from "@/components/shared/Page";
import { Card, Button, Badge, Spinner } from "@/components/ui";
import {
  CalendarDaysIcon,
  ClockIcon,
  ExclamationCircleIcon,
  CheckCircleIcon,
  PhoneIcon,
  ChatBubbleLeftRightIcon,
  EyeIcon,
  PlusIcon,
  MagnifyingGlassIcon,
  UserIcon,
  XMarkIcon,
} from "@heroicons/react/24/outline";
import { FormModal, FormSection, FormActions, InfoRow, FormInput, FormSelect, FormTextarea } from "../_shared/FormModal";
import {
  useCompanySite,
  CompanySiteSelector,
} from "../_shared/CompanySiteFilter";
import { TablePagination, usePagination } from "../_shared/TablePagination";
import { useAuthContext } from "@/app/contexts/auth/context";
import { getRoleCode } from "@/app/navigation";

interface FollowupItem {
  id: number;
  leadId: number;
  leadName: string;
  leadMobile: string;
  temperature: "hot" | "warm" | "cold";
  dueAt: string;
  type: string;
  status: "pending" | "completed" | "missed";
  notes?: string;
  completedAt?: string | null;
  outcome?: string;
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
}

export default function RealtyFollowupsPage() {
  const navigate = useNavigate();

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
  const { user } = useAuthContext();
  const roleCode = getRoleCode(user?.role);
  const isBoss = roleCode === "boss" || roleCode === "owner" || roleCode === "director";

  const [followups, setFollowups] = useState<FollowupItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"today" | "overdue" | "upcoming" | "completed">("today");

  // Complete Followup Modal
  const [selectedFollowup, setSelectedFollowup] = useState<FollowupItem | null>(null);
  const [outcomeNotes, setOutcomeNotes] = useState("");
  const [scheduleNext, setScheduleNext] = useState(false);
  const [nextDate, setNextDate] = useState(
    new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 16)
  );
  const [nextType, setNextType] = useState("call");
  const [nextNotes, setNextNotes] = useState("");
  const [completing, setCompleting] = useState(false);

  // New Follow-up Modal State
  const [newFollowupModalOpen, setNewFollowupModalOpen] = useState(false);
  const [leadSearchQuery, setLeadSearchQuery] = useState("");
  const [leadSearchResults, setLeadSearchResults] = useState<LeadSearchResult[]>([]);
  const [searchingLeads, setSearchingLeads] = useState(false);
  const [selectedLead, setSelectedLead] = useState<LeadSearchResult | null>(null);

  const [newFollowupForm, setNewFollowupForm] = useState({
    dueAt: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString().slice(0, 16),
    type: "call",
    notes: "",
  });
  const [savingNewFollowup, setSavingNewFollowup] = useState(false);

  useEffect(() => {
    fetchFollowups();
  }, [activeTab, selectedSiteId, selectedCompanyId]);

  const fetchFollowups = async () => {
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
      const res = await axios.get("/realty/crm/followups", { params });
      const raw = res.data?.data !== undefined ? res.data.data : res.data;
      setFollowups(Array.isArray(raw) ? raw : []);
    } catch (err) {
      console.error("Failed to load follow-ups:", err);
    } finally {
      setLoading(false);
    }
  };

  // Search leads for popup
  const searchLeads = async (query: string) => {
    setSearchingLeads(true);
    try {
      const params: any = {
        search: query.trim() || undefined,
        limit: 12,
      };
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

  const openNewFollowupModal = () => {
    setSelectedLead(null);
    setLeadSearchQuery("");
    setNewFollowupForm({
      dueAt: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString().slice(0, 16),
      type: "call",
      notes: "",
    });
    setNewFollowupModalOpen(true);
    searchLeads("");
  };

  const handleCreateFollowup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLead) {
      alert("Please search and select a lead first.");
      return;
    }
    setSavingNewFollowup(true);
    try {
      await axios.post(`/realty/crm/leads/${selectedLead.id}/followups`, {
        dueAt: new Date(newFollowupForm.dueAt).toISOString(),
        type: newFollowupForm.type,
        notes: newFollowupForm.notes || "Scheduled calling touchpoint",
      });
      alert(`✅ Follow-up scheduled for ${selectedLead.name}!`);
      setNewFollowupModalOpen(false);
      fetchFollowups();
    } catch (err: any) {
      console.error("Failed to create followup", err);
      alert(err.response?.data?.message || "Failed to schedule follow-up");
    } finally {
      setSavingNewFollowup(false);
    }
  };

  const handleMarkDone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFollowup) return;
    setCompleting(true);
    try {
      await axios.patch(`/realty/crm/followups/${selectedFollowup.id}/done`, {
        outcome: outcomeNotes,
      });

      if (scheduleNext) {
        await axios.post(`/realty/crm/leads/${selectedFollowup.leadId}/followups`, {
          dueAt: new Date(nextDate).toISOString(),
          type: nextType,
          notes: nextNotes || "Subsequent follow-up",
        });
      }

      setSelectedFollowup(null);
      setOutcomeNotes("");
      setScheduleNext(false);
      fetchFollowups();
    } catch (err: any) {
      alert(err.response?.data?.message || "Failed to mark follow-up completed");
    } finally {
      setCompleting(false);
    }
  };

  const now = new Date();
  const isOverdue = (dueAt: string) => new Date(dueAt) < now;

  const followupsPagination = usePagination(followups, 20);

  return (
    <Page title="Scheduled Follow-ups & Calling Agenda">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-3 border-b border-slate-100 dark:border-dark-750">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-400 dark:text-dark-400 mb-1">
              <span>Realty Sales Suite</span>
              <span>/</span>
              <span className="text-slate-600 dark:text-dark-200">Follow-ups Agenda</span>
            </div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
              Pre-Sales &amp; Sales Calling Agenda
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

            {!isBoss && (
              <Button
                variant="filled"
                color="primary"
                onClick={openNewFollowupModal}
                className="flex items-center gap-1.5 shadow-sm"
              >
                <PlusIcon className="w-4 h-4" />
                Schedule New Follow-up
              </Button>
            )}
          </div>
        </div>

        {/* Tab Filters */}
        <div className="border-b border-gray-200 dark:border-gray-700">
          <nav className="flex space-x-6">
            {[
              { id: "today", label: "Due Today", icon: ClockIcon },
              { id: "overdue", label: "Overdue Alerts", icon: ExclamationCircleIcon },
              { id: "upcoming", label: "Upcoming (Next 7 Days)", icon: CalendarDaysIcon },
              { id: "completed", label: "Completed History", icon: CheckCircleIcon },
            ].map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`py-3 px-1 text-sm font-medium border-b-2 whitespace-nowrap transition flex items-center gap-1.5 ${
                    activeTab === tab.id
                      ? "border-primary-500 text-primary-600 dark:text-primary-400 font-semibold"
                      : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Followups List */}
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-gray-600 dark:text-gray-300">
              <thead className="bg-gray-50 dark:bg-gray-800/60 text-xs font-semibold uppercase text-gray-500 tracking-wider">
                <tr>
                  <th className="py-3.5 px-4">Customer Details</th>
                  <th className="py-3.5 px-4">Priority / Temp</th>
                  <th className="py-3.5 px-4">Due Date &amp; Time</th>
                  <th className="py-3.5 px-4">Action Type</th>
                  <th className="py-3.5 px-4">Agenda / Notes</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-700/60">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-gray-500">
                      Loading follow-ups...
                    </td>
                  </tr>
                ) : followups.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-gray-500">
                      <CheckCircleIcon className="w-10 h-10 text-emerald-500 mx-auto mb-2 opacity-80" />
                      <p className="font-semibold text-gray-700 dark:text-gray-300">
                        No follow-ups in this view!
                      </p>
                      <p className="text-xs text-gray-400 mt-1">
                        Click &quot;Schedule New Follow-up&quot; above to add a reminder.
                      </p>
                    </td>
                  </tr>
                ) : (
                  followupsPagination.pagedItems.map((f) => {
                    const overdue = f.status === "pending" && isOverdue(f.dueAt);
                    return (
                      <tr
                        key={f.id}
                        className={`hover:bg-gray-50 dark:hover:bg-gray-800/40 transition ${
                          overdue ? "bg-red-50/30 dark:bg-red-950/20" : ""
                        }`}
                      >
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-gray-900 dark:text-white">
                            {f.leadName}
                          </div>
                          <div className="text-xs text-gray-500 font-mono mt-0.5">
                            {f.leadMobile}
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          <Badge
                            variant="soft"
                            color={
                              f.temperature === "hot"
                                ? "error"
                                : f.temperature === "warm"
                                ? "warning"
                                : "neutral"
                            }
                            className="text-xs uppercase font-bold"
                          >
                            {f.temperature}
                          </Badge>
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="font-medium text-gray-800 dark:text-gray-200">
                            {new Date(f.dueAt).toLocaleDateString()}
                          </div>
                          <div className="text-xs text-gray-500">
                            {new Date(f.dueAt).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </div>
                        </td>

                        <td className="py-3.5 px-4 capitalize font-medium text-gray-700 dark:text-gray-300">
                          {f.type}
                        </td>

                        <td className="py-3.5 px-4 max-w-xs">
                          <p className="text-xs text-gray-600 dark:text-gray-300 truncate">
                            {f.notes || "Routine follow-up discussion"}
                          </p>
                          {f.outcome && (
                            <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium truncate mt-0.5">
                              Outcome: {f.outcome}
                            </p>
                          )}
                        </td>

                        <td className="py-3.5 px-4">
                          {f.status === "completed" ? (
                            <Badge variant="soft" color="success" className="text-xs">
                              Done
                            </Badge>
                          ) : overdue ? (
                            <Badge variant="soft" color="error" className="text-xs font-semibold">
                              Overdue
                            </Badge>
                          ) : (
                            <Badge variant="soft" color="warning" className="text-xs">
                              Pending
                            </Badge>
                          )}
                        </td>

                        <td className="py-3.5 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <a
                              href={`tel:${f.leadMobile}`}
                              className="p-1.5 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded"
                              title="Call"
                            >
                              <PhoneIcon className="w-4 h-4" />
                            </a>
                            <a
                              href={`https://wa.me/${f.leadMobile.replace(/[^0-9]/g, "")}`}
                              target="_blank"
                              rel="noreferrer"
                              className="p-1.5 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 rounded"
                              title="WhatsApp"
                            >
                              <ChatBubbleLeftRightIcon className="w-4 h-4" />
                            </a>
                            {f.status === "pending" && (
                              <Button
                                variant="filled"
                                color="success"
                                className="px-2.5 py-1 text-xs"
                                onClick={() => setSelectedFollowup(f)}
                              >
                                Complete
                              </Button>
                            )}
                            <Button
                              variant="outlined"
                              color="neutral"
                              className="px-2 py-1 text-xs"
                              onClick={() => navigate(`/realty/leads/${f.leadId}`)}
                            >
                              <EyeIcon className="w-3.5 h-3.5" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          <TablePagination pagination={followupsPagination} />
        </Card>

        {/* ── MODAL: SCHEDULE NEW FOLLOW-UP (WITH SEARCH LEAD) ─────────── */}
        {newFollowupModalOpen && (
          <FormModal
            title="Schedule New Follow-up"
            subtitle="Search for an existing prospect lead to schedule a reminder"
            icon={<ClockIcon className="w-5 h-5 text-primary-600" />}
            onClose={() => setNewFollowupModalOpen(false)}
            maxWidth="lg"
          >
            <form onSubmit={handleCreateFollowup} className="space-y-5">
              {/* Step 1: Lead Selector */}
              <FormSection label="Step 1: Select Prospect Lead">
                {!selectedLead ? (
                  <div className="space-y-3">
                    <div className="relative">
                      <MagnifyingGlassIcon className="size-4 absolute left-3 top-2.5 text-slate-400" />
                      <input
                        type="text"
                        placeholder="Search lead by customer name, mobile number, or email..."
                        value={leadSearchQuery}
                        onChange={(e) => {
                          setLeadSearchQuery(e.target.value);
                          searchLeads(e.target.value);
                        }}
                        className="w-full pl-9 pr-4 py-2 text-xs rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800"
                        autoFocus
                      />
                    </div>

                    <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 dark:divide-dark-700 border rounded-xl dark:border-dark-700">
                      {searchingLeads ? (
                        <div className="p-4 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
                          <Spinner size="sm" /> Searching leads...
                        </div>
                      ) : leadSearchResults.length === 0 ? (
                        <div className="p-4 text-center text-xs text-slate-400">
                          No leads found matching query.
                        </div>
                      ) : (
                        leadSearchResults.map((lead) => (
                          <div
                            key={lead.id}
                            onClick={() => setSelectedLead(lead)}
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

              {/* Step 2: Followup Details */}
              {selectedLead && (
                <FormSection label="Step 2: Schedule Reminder">
                  <div className="grid grid-cols-2 gap-4">
                    <FormInput
                      label="Due Date & Time *"
                      type="datetime-local"
                      required
                      value={newFollowupForm.dueAt}
                      onChange={(e) => setNewFollowupForm({ ...newFollowupForm, dueAt: e.target.value })}
                    />
                    <FormSelect
                      label="Contact Mode *"
                      value={newFollowupForm.type}
                      onChange={(e) => setNewFollowupForm({ ...newFollowupForm, type: e.target.value })}
                      options={[
                        { label: "Phone Call", value: "call" },
                        { label: "WhatsApp Message", value: "whatsapp" },
                        { label: "In-Person Meeting", value: "meeting" },
                        { label: "Email", value: "email" },
                        { label: "Site Visit Discussion", value: "site_visit" },
                      ]}
                    />
                  </div>

                  <FormTextarea
                    label="Agenda / Notes for Call *"
                    rows={2}
                    required
                    placeholder="e.g. Follow up on cost sheet discount approval, confirm site visit time..."
                    value={newFollowupForm.notes}
                    onChange={(e) => setNewFollowupForm({ ...newFollowupForm, notes: e.target.value })}
                  />
                </FormSection>
              )}

              <FormActions>
                <Button
                  type="button"
                  variant="outlined"
                  color="neutral"
                  onClick={() => setNewFollowupModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="filled"
                  color="primary"
                  disabled={!selectedLead || savingNewFollowup}
                >
                  {savingNewFollowup ? "Scheduling..." : "Schedule Follow-up"}
                </Button>
              </FormActions>
            </form>
          </FormModal>
        )}

        {/* Modal: Complete Follow-up */}
        {selectedFollowup && (
          <FormModal
            title={`Record Outcome: ${selectedFollowup.leadName}`}
            icon={<CheckCircleIcon className="w-4 h-4 text-emerald-600" />}
            onClose={() => setSelectedFollowup(null)}
            maxWidth="md"
          >
            <form onSubmit={handleMarkDone} className="space-y-5">
              <InfoRow label="Lead" value={selectedFollowup.leadName} />
              <InfoRow label="Mobile" value={selectedFollowup.leadMobile} />
              <InfoRow
                label="Scheduled"
                value={new Date(selectedFollowup.dueAt).toLocaleString()}
              />

              <FormSection label="Outcome">
                <FormTextarea
                  label="Call / Conversation Outcome *"
                  rows={3}
                  required
                  value={outcomeNotes}
                  onChange={(e) => setOutcomeNotes(e.target.value)}
                  placeholder="e.g. Customer agreed to schedule site visit for this Saturday with family..."
                />
              </FormSection>

              <div className="border-t border-gray-200 dark:border-gray-700 pt-4">
                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={scheduleNext}
                    onChange={(e) => setScheduleNext(e.target.checked)}
                    className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                  />
                  <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                    Schedule Next Follow-up Immediately
                  </span>
                </label>
              </div>

              {scheduleNext && (
                <FormSection label="Next Follow-up">
                  <div className="grid grid-cols-2 gap-4">
                    <FormInput
                      label="Next Due Date"
                      type="datetime-local"
                      value={nextDate}
                      onChange={(e) => setNextDate(e.target.value)}
                    />
                    <FormSelect
                      label="Mode"
                      value={nextType}
                      onChange={(e) => setNextType(e.target.value)}
                      options={[
                        { label: "Phone Call", value: "call" },
                        { label: "WhatsApp", value: "whatsapp" },
                        { label: "In-Person Meeting", value: "meeting" },
                      ]}
                    />
                  </div>
                  <FormInput
                    label="Agenda / Reminder Note"
                    type="text"
                    value={nextNotes}
                    onChange={(e) => setNextNotes(e.target.value)}
                    placeholder="Next agenda reminder..."
                  />
                </FormSection>
              )}

              <FormActions>
                <Button
                  type="button"
                  variant="outlined"
                  color="neutral"
                  onClick={() => setSelectedFollowup(null)}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="filled" color="success" disabled={completing}>
                  {completing ? "Saving..." : "Save & Mark Complete"}
                </Button>
              </FormActions>
            </form>
          </FormModal>
        )}
      </div>
    </Page>
  );
}
