import { useState, useEffect, useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router";
import axios from "@/utils/axios";
import { Page } from "@/components/shared/Page";
import { Card, Button, Badge } from "@/components/ui";
import {
  MagnifyingGlassIcon,
  PlusIcon,
  ArrowUpTrayIcon,
  PhoneIcon,
  ChatBubbleLeftRightIcon,
  EyeIcon,
  ExclamationTriangleIcon,
} from "@heroicons/react/24/outline";
import { FormModal, FormSection, FormActions, FormInput, FormSelect, FormTextarea } from "../_shared/FormModal";
import {
  useCompanySite,
  CompanySiteSelector,
} from "../_shared/CompanySiteFilter";
import { TablePagination, usePagination } from "../_shared/TablePagination";
import { useAuthContext } from "@/app/contexts/auth/context";
import { getRoleCode } from "@/app/navigation";

interface LeadItem {
  id: number;
  leadNo: string;
  firstName: string;
  lastName?: string;
  mobile: string;
  email?: string;
  stage: string;
  score: number;
  temperature: "hot" | "warm" | "cold";
  budgetMin?: string;
  budgetMax?: string;
  configPref?: string;
  sourceId?: number;
  sourceName?: string;
  campaignId?: number;
  cpId?: number;
  siteId?: number;
  slaBreached: boolean;
  firstResponseAt?: string | null;
  createdAt: string;
}

interface LeadSource {
  id: number;
  name: string;
  code: string;
}

interface Campaign {
  id: number;
  name: string;
}

export default function RealtyLeadsPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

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

  const [leads, setLeads] = useState<LeadItem[]>([]);
  const [sources, setSources] = useState<LeadSource[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [salesMasters, setSalesMasters] = useState<{ category: string; code: string; name: string }[]>([]);
  const [unitTypes, setUnitTypes] = useState<{ id: number; code: string; name: string }[]>([]);
  const [modalCampaigns, setModalCampaigns] = useState<Campaign[]>([]);
  const [modalUnits, setModalUnits] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedStage, setSelectedStage] = useState(searchParams.get("stage") || "");
  const [selectedTemp, setSelectedTemp] = useState(searchParams.get("temperature") || "");
  const [selectedSource, setSelectedSource] = useState("");
  const [activeTab, setActiveTab] = useState(searchParams.get("tab") || "all");

  // Modals
  const [showNewModal, setShowNewModal] = useState(searchParams.get("action") === "new");
  const [showImportModal, setShowImportModal] = useState(false);
  const [modalCompanyId, setModalCompanyId] = useState<number | "all">("all");

  // New Lead Form State
  const [formData, setFormData] = useState({
    siteId: "",
    firstName: "",
    lastName: "",
    mobile: "",
    email: "",
    sourceId: "",
    campaignId: "",
    configPref: "2 BHK",
    budgetMin: "6000000",
    budgetMax: "8500000",
    purpose: "end_use",
    timeline: "immediate",
    temperature: "" as "" | "hot" | "warm" | "cold",
    notes: "",
  });
  const [otherSourceText, setOtherSourceText] = useState("");
  const [otherConfigText, setOtherConfigText] = useState("");
  const [otherBudgetText, setOtherBudgetText] = useState("");

  // CSV Import State
  const [importSiteId, setImportSiteId] = useState<number | string>("");
  const [csvContent, setCsvContent] = useState("");
  const [importSummary, setImportSummary] = useState<{ imported: number; duplicates: number } | null>(null);

  // Sync modal company and site defaults
  useEffect(() => {
    if (selectedCompanyId) {
      setModalCompanyId(selectedCompanyId);
    }
    if (selectedSiteId) {
      setFormData((prev) => ({ ...prev, siteId: String(selectedSiteId) }));
      setImportSiteId(String(selectedSiteId));
    } else if (filteredSites.length > 0) {
      setFormData((prev) => ({ ...prev, siteId: prev.siteId || String(filteredSites[0].id) }));
      setImportSiteId((prev) => prev || String(filteredSites[0].id));
    }
  }, [selectedCompanyId, selectedSiteId, filteredSites]);

  // Sites available inside the modal based on modal company selection
  const modalAvailableSites = useMemo(() => {
    if (modalCompanyId === "all") return sites;
    return sites.filter((s) => s.companyId === Number(modalCompanyId));
  }, [sites, modalCompanyId]);

  // Load site/company-specific campaigns & units when modal site or company changes
  useEffect(() => {
    if (!showNewModal) return;
    let cancelled = false;
    const loadModalContextData = async () => {
      const campParams: Record<string, any> = {};
      const unitParams: Record<string, any> = {};
      if (formData.siteId) {
        campParams.siteId = Number(formData.siteId);
        unitParams.siteId = Number(formData.siteId);
      } else if (modalCompanyId !== "all") {
        campParams.companyId = Number(modalCompanyId);
      }
      const [cRes, uRes] = await Promise.all([
        axios.get("/realty/crm/campaigns", { params: campParams }).catch(() => ({ data: { data: [] } })),
        axios.get("/realty/setup/units", { params: unitParams }).catch(() => ({ data: { data: [] } })),
      ]);
      if (cancelled) return;
      setModalCampaigns(cRes.data?.data || []);
      let loadedUnits: any[] = uRes.data?.data || [];
      if (!formData.siteId && modalCompanyId !== "all") {
        const compSiteIds = new Set(modalAvailableSites.map((s) => s.id));
        loadedUnits = loadedUnits.filter((u) => compSiteIds.has(u.siteId));
      }
      setModalUnits(loadedUnits);
    };
    loadModalContextData();
    return () => {
      cancelled = true;
    };
  }, [showNewModal, formData.siteId, modalCompanyId, modalAvailableSites]);

  // Lead Source options scoped by selected Company & Site (+ Other)
  const modalSourceOptions = useMemo(() => {
    const campaignSourceIds = new Set(
      modalCampaigns.map((c) => c.sourceId).filter((id): id is number => typeof id === "number" && id > 0),
    );
    const scopedSources =
      campaignSourceIds.size > 0
        ? sources.filter((s) => campaignSourceIds.has(s.id))
        : [];
    const displaySources = scopedSources.length > 0 ? scopedSources : sources;
    return [
      { label: "Select Lead Source", value: "" },
      ...displaySources.map((src) => ({ label: src.name, value: String(src.id) })),
      { label: "Other", value: "__other__" },
    ];
  }, [modalCampaigns, sources]);

  // Configuration options scoped by selected Company & Site (+ Other)
  const modalConfigOptions = useMemo(() => {
    const seen = new Set<string>();
    const siteConfigs: { label: string; value: string }[] = [];
    for (const u of modalUnits) {
      const name = u.unitType?.name?.trim();
      if (name && !seen.has(name)) {
        seen.add(name);
        siteConfigs.push({ label: name, value: name });
      }
    }
    let baseOptions = siteConfigs;
    if (baseOptions.length === 0 && unitTypes.length > 0) {
      baseOptions = unitTypes.map((ut) => ({ label: ut.name, value: ut.name }));
    }
    if (baseOptions.length === 0) {
      const masterConfigs = salesMasters.filter((m) => m.category === "unit_type");
      if (masterConfigs.length > 0) {
        baseOptions = masterConfigs.map((m) => ({ label: m.name, value: m.name }));
      } else {
        baseOptions = [
          { label: "1 BHK", value: "1 BHK" },
          { label: "2 BHK", value: "2 BHK" },
          { label: "3 BHK", value: "3 BHK" },
          { label: "4 BHK Penthouse", value: "4 BHK Penthouse" },
          { label: "Commercial Shop", value: "Commercial Shop" },
        ];
      }
    }
    return [...baseOptions, { label: "Other", value: "__other__" }];
  }, [modalUnits, unitTypes, salesMasters]);

  // Max Budget options scoped by selected Company, Site & Configuration (+ Other)
  const modalBudgetOptions = useMemo(() => {
    const formatBudgetLabel = (val: number) => {
      if (val >= 10000000) return `₹${(val / 10000000).toFixed(2)} Cr`;
      return `₹${(val / 100000).toFixed(1)} L`;
    };

    const matchingUnits =
      formData.configPref && formData.configPref !== "__other__"
        ? modalUnits.filter((u) => u.unitType?.name === formData.configPref)
        : modalUnits;
    const pool = matchingUnits.length > 0 ? matchingUnits : modalUnits;

    const prices = pool
      .map((u) => {
        const area = Number(u.saleableArea) || Number(u.carpetArea) || 0;
        const rate = Number(u.baseRate) || 0;
        const floorRise = (Number(u.floorRiseRate) || 0) * Math.max(0, (Number(u.floor?.levelNo) || 1) - 1);
        const plc = Number(u.plcAmount) || 0;
        return Math.round(area * (rate + floorRise) + plc);
      })
      .filter((p) => p > 0)
      .sort((a, b) => a - b);

    let options: { label: string; value: string }[] = [];
    if (prices.length > 0) {
      const minP = prices[0];
      const maxP = prices[prices.length - 1];
      const midP = prices[Math.floor(prices.length / 2)];
      const candidates = [
        { val: minP, tag: "Starting" },
        { val: midP, tag: "Standard" },
        { val: maxP, tag: "Max" },
      ];
      const seenVals = new Set<string>();
      for (const c of candidates) {
        const key = String(c.val);
        if (!seenVals.has(key)) {
          seenVals.add(key);
          options.push({ label: `${formatBudgetLabel(c.val)} (${c.tag})`, value: key });
        }
      }
    } else {
      options = [
        { label: "₹50.0 L", value: "5000000" },
        { label: "₹75.0 L", value: "7500000" },
        { label: "₹85.0 L", value: "8500000" },
        { label: "₹1.00 Cr", value: "10000000" },
        { label: "₹1.50 Cr", value: "15000000" },
        { label: "₹2.00 Cr", value: "20000000" },
        { label: "₹3.00 Cr", value: "30000000" },
      ];
    }

    return [...options, { label: "Other", value: "__other__" }];
  }, [modalUnits, formData.configPref]);

  // Auto-sync Configuration & Max Budget when Company / Site options change
  useEffect(() => {
    if (!showNewModal) return;
    if (formData.configPref !== "__other__") {
      const validValues = modalConfigOptions.filter((o) => o.value !== "__other__").map((o) => o.value);
      if (validValues.length > 0 && !validValues.includes(formData.configPref)) {
        setFormData((prev) => ({ ...prev, configPref: validValues[0] }));
      }
    }
  }, [showNewModal, modalConfigOptions, formData.configPref]);

  useEffect(() => {
    if (!showNewModal) return;
    if (formData.budgetMax !== "__other__") {
      const validValues = modalBudgetOptions.filter((o) => o.value !== "__other__").map((o) => o.value);
      if (validValues.length > 0 && !validValues.includes(formData.budgetMax)) {
        setFormData((prev) => ({ ...prev, budgetMax: validValues[validValues.length - 1] }));
      }
    }
  }, [showNewModal, modalBudgetOptions, formData.budgetMax]);

  useEffect(() => {
    fetchInitialData();
  }, []);

  useEffect(() => {
    fetchLeads();
  }, [selectedStage, selectedTemp, selectedSource, activeTab, selectedSiteId, selectedCompanyId]);

  const fetchInitialData = async () => {
    try {
      const campParams: any = {};
      if (selectedSiteId) {
        campParams.siteId = selectedSiteId;
      } else if (selectedCompanyId !== "all") {
        campParams.companyId = selectedCompanyId;
      }
      const [srcRes, campRes, mastersRes, unitTypesRes] = await Promise.all([
        axios.get("/realty/crm/sources").catch(() => ({ data: { data: [] } })),
        axios.get("/realty/crm/campaigns", { params: campParams }).catch(() => ({ data: { data: [] } })),
        axios.get("/realty/setup/sales-masters").catch(() => ({ data: { data: [] } })),
        axios.get("/realty/setup/unit-types").catch(() => ({ data: { data: [] } })),
      ]);
      const loadedSources = srcRes.data?.data || [];
      const loadedMasters = mastersRes.data?.data || [];
      setCampaigns(campRes.data?.data || []);
      setSalesMasters(loadedMasters);
      setUnitTypes(unitTypesRes.data?.data || []);

      const masterSources = loadedMasters
        .filter((m: any) => m.category === "lead_source")
        .map((m: any, idx: number) => ({ id: -(idx + 1), name: m.name, code: m.code }));

      setSources(loadedSources.length > 0 ? loadedSources : masterSources);
    } catch (err) {
      console.error("Failed to load CRM metadata:", err);
    }
  };

  const fetchLeads = async () => {
    try {
      setLoading(true);
      const params: Record<string, any> = {};
      if (selectedSiteId) {
        params.siteId = selectedSiteId;
      } else if (selectedCompanyId !== "all") {
        params.companyId = selectedCompanyId;
      }
      if (selectedStage) params.stage = selectedStage;
      if (selectedTemp) params.temperature = selectedTemp;
      if (selectedSource) params.sourceId = selectedSource;
      if (activeTab === "hot") params.temperature = "hot";

      const res = await axios.get("/realty/crm/leads", { params });
      setLeads(res.data?.data || []);
    } catch (err) {
      console.error("Failed to fetch leads:", err);
    } finally {
      setLoading(false);
    }
  };

  // Live Score Calculator for Modal
  const calculateLiveScore = () => {
    let score = 20;
    const maxB = Number(formData.budgetMax === "__other__" ? otherBudgetText : formData.budgetMax) || 0;
    if (maxB >= 8000000) score += 30;
    else if (maxB >= 5000000) score += 20;
    else if (maxB > 0) score += 10;

    if (formData.purpose === "end_use") score += 20;
    else if (formData.purpose === "investment") score += 15;

    const effectiveConfig = formData.configPref === "__other__" ? otherConfigText.trim() : formData.configPref;
    if (effectiveConfig) score += 10;

    const temp = score >= 60 ? "HOT" : score >= 40 ? "WARM" : "COLD";
    return { score, temp };
  };

  const handleCreateLead = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const targetSiteId = formData.siteId
        ? Number(formData.siteId)
        : (selectedSiteId || (filteredSites.length > 0 ? filteredSites[0].id : (sites[0]?.id || 1)));

      const finalConfigPref = formData.configPref === "__other__" ? otherConfigText.trim() : formData.configPref;
      const finalBudgetMax =
        formData.budgetMax === "__other__" ? Number(otherBudgetText) || undefined : Number(formData.budgetMax) || undefined;
      const isOtherSource = formData.sourceId === "__other__";
      const finalNotes =
        isOtherSource && otherSourceText.trim()
          ? `[Lead Source: ${otherSourceText.trim()}]${formData.notes ? ` ${formData.notes}` : ""}`
          : formData.notes;

      await axios.post("/realty/crm/leads", {
        siteId: targetSiteId,
        firstName: formData.firstName,
        lastName: formData.lastName,
        mobile: formData.mobile,
        email: formData.email,
        sourceId: !isOtherSource && formData.sourceId ? Number(formData.sourceId) : undefined,
        campaignId: formData.campaignId ? Number(formData.campaignId) : undefined,
        configPref: finalConfigPref || undefined,
        budgetMin: Number(formData.budgetMin) || undefined,
        budgetMax: finalBudgetMax,
        purpose: formData.purpose,
        timeline: formData.timeline,
        temperature: formData.temperature || undefined,
        notes: finalNotes,
      });

      setShowNewModal(false);
      setFormData((prev) => ({ ...prev, temperature: "" }));
      setOtherSourceText("");
      setOtherConfigText("");
      setOtherBudgetText("");
      fetchLeads();
    } catch (err: any) {
      alert(err.response?.data?.message || "Failed to create lead");
    }
  };

  const handleCsvImport = async () => {
    if (!csvContent.trim()) {
      alert("Please enter or paste CSV content");
      return;
    }
    try {
      const targetSiteId = importSiteId
        ? Number(importSiteId)
        : (selectedSiteId || (filteredSites.length > 0 ? filteredSites[0].id : (sites[0]?.id || 1)));

      const res = await axios.post("/realty/crm/leads/import", {
        siteId: targetSiteId,
        csvData: csvContent,
      });
      setImportSummary(res.data?.data || { imported: 0, duplicates: 0 });
      fetchLeads();
    } catch (err: any) {
      alert(err.response?.data?.message || "CSV Import failed");
    }
  };

  const filteredLeads = leads.filter((l) => {
    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      const fullName = `${l.firstName} ${l.lastName || ""}`.toLowerCase();
      const matchesSearch =
        fullName.includes(q) ||
        l.leadNo.toLowerCase().includes(q) ||
        l.mobile.includes(q) ||
        (l.email && l.email.toLowerCase().includes(q));
      if (!matchesSearch) return false;
    }

    // Filter by company's sites if company is selected and all sites is chosen
    if (selectedCompanyId !== "all" && !selectedSiteId) {
      const allowedSiteIds = new Set(filteredSites.map((s) => s.id));
      if (l.siteId && !allowedSiteIds.has(l.siteId)) return false;
    }

    return true;
  });

  const leadsPagination = usePagination(filteredLeads, 10);

  return (
    <Page title="Leads & Opportunities Register">
      <div className="space-y-6">
        {/* Page Top Header */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-3 border-b border-slate-100 dark:border-dark-750">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-400 dark:text-dark-400 mb-1">
              <span>Realty Sales Suite</span>
              <span>/</span>
              <span className="text-slate-600 dark:text-dark-200">Leads Register</span>
            </div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
              Leads &amp; Opportunity Management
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
              <>
                <Button
                  variant="outlined"
                  color="neutral"
                  onClick={() => {
                    setShowImportModal(true);
                    setImportSummary(null);
                  }}
                >
                  <ArrowUpTrayIcon className="w-4 h-4 mr-1.5" />
                  Import CSV
                </Button>
                <Button
                  variant="filled"
                  color="primary"
                  onClick={() => setShowNewModal(true)}
                >
                  <PlusIcon className="w-4 h-4 mr-1.5" />
                  New Lead
                </Button>
              </>
            )}
          </div>
        </div>

        {/* View Tabs */}
        <div className="border-b border-gray-200 dark:border-gray-700">
          <nav className="flex space-x-6 overflow-x-auto">
            {[
              { id: "all", label: "All Leads" },
              { id: "hot", label: "🔥 Hot Leads" },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => {
                  setActiveTab(tab.id);
                  if (tab.id === "hot") setSelectedTemp("hot");
                  else setSelectedTemp("");
                }}
                className={`py-3 px-1 text-sm font-medium border-b-2 whitespace-nowrap transition-colors ${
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

        {/* Filter & Search Bar */}
        <Card className="p-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="lg:col-span-2 relative">
              <MagnifyingGlassIcon className="w-5 h-5 absolute left-3 top-2.5 text-gray-400" />
              <input
                type="text"
                placeholder="Search by name, lead number, mobile or email..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 text-sm bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>

            <div>
              <select
                value={selectedStage}
                onChange={(e) => setSelectedStage(e.target.value)}
                className="w-full py-2 px-3 text-sm bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
              >
                <option value="">All Stages</option>
                {salesMasters.filter((m) => m.category === "lead_stage").length > 0 ? (
                  salesMasters
                    .filter((m) => m.category === "lead_stage")
                    .map((m) => (
                      <option key={m.code} value={m.code}>
                        {m.name}
                      </option>
                    ))
                ) : (
                  <>
                    <option value="new">New</option>
                    <option value="contacted">Contacted</option>
                    <option value="site_visit_scheduled">Visit Scheduled</option>
                    <option value="site_visit_done">Visit Done</option>
                    <option value="negotiation">Negotiation</option>
                    <option value="booked">Booked</option>
                    <option value="lost">Lost</option>
                  </>
                )}
              </select>
            </div>

            <div>
              <select
                value={selectedTemp}
                onChange={(e) => setSelectedTemp(e.target.value)}
                className="w-full py-2 px-3 text-sm bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
              >
                <option value="">All Temperatures</option>
                <option value="hot">🔥 Hot (Score 60+)</option>
                <option value="warm">☀️ Warm (Score 40-59)</option>
                <option value="cold">❄️ Cold (Score &lt; 40)</option>
              </select>
            </div>

            <div>
              <select
                value={selectedSource}
                onChange={(e) => setSelectedSource(e.target.value)}
                className="w-full py-2 px-3 text-sm bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
              >
                <option value="">All Sources</option>
                {sources.map((src) => (
                  <option key={src.id} value={src.id}>
                    {src.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </Card>

        {/* Leads Table */}
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-gray-600 dark:text-gray-300">
              <thead className="bg-gray-50 dark:bg-gray-800/60 text-xs font-semibold uppercase text-gray-500 tracking-wider">
                <tr>
                  <th className="py-3.5 px-4">Lead Info</th>
                  <th className="py-3.5 px-4">Contact</th>
                  <th className="py-3.5 px-4">Requirement & Budget</th>
                  <th className="py-3.5 px-4">Source</th>
                  <th className="py-3.5 px-4">Score & Temp</th>
                  <th className="py-3.5 px-4">Stage</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-700/60">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-gray-500">
                      Loading leads...
                    </td>
                  </tr>
                ) : filteredLeads.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-gray-500">
                      No matching leads found.
                    </td>
                  </tr>
                ) : (
                  leadsPagination.paginatedItems.map((lead) => (
                    <tr
                      key={lead.id}
                      className="hover:bg-gray-50 dark:hover:bg-gray-800/40 transition cursor-pointer"
                      onClick={() => navigate(`/realty/leads/${lead.id}`)}
                    >
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-gray-900 dark:text-white">
                          {lead.firstName} {lead.lastName || ""}
                        </div>
                        <div className="text-xs text-gray-400 font-mono mt-0.5">
                          {lead.leadNo}
                        </div>
                        {lead.siteId && (
                          <div className="mt-1">
                            <span className="text-[10px] font-semibold text-primary-700 dark:text-primary-300 bg-primary-50 dark:bg-primary-950/60 px-1.5 py-0.5 rounded border border-primary-200/50 dark:border-primary-800/40">
                              {sites.find((s) => s.id === lead.siteId)?.name || `Site #${lead.siteId}`}
                            </span>
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-gray-800 dark:text-gray-200">
                          {lead.mobile}
                        </div>
                        {lead.email && (
                          <div className="text-xs text-gray-400 truncate max-w-[140px]">
                            {lead.email}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-gray-800 dark:text-gray-200">
                          {lead.configPref || "Any Config"}
                        </div>
                        <div className="text-xs text-gray-500">
                          {lead.budgetMax
                            ? `Up to ₹${(Number(lead.budgetMax) / 100000).toFixed(1)}L`
                            : "Budget Open"}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <Badge variant="soft" color="neutral" className="text-xs">
                          {lead.sourceName || "Direct"}
                        </Badge>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`px-2 py-0.5 rounded text-xs font-bold ${
                              lead.temperature === "hot"
                                ? "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300"
                                : lead.temperature === "warm"
                                ? "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300"
                                : "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300"
                            }`}
                          >
                            {lead.score} • {(lead.temperature || "warm").toUpperCase()}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <Badge
                          variant="soft"
                          color={
                            lead.stage === "booked"
                              ? "success"
                              : lead.stage === "lost"
                              ? "error"
                              : "primary"
                          }
                          className="capitalize text-xs"
                        >
                          {lead.stage.replace(/_/g, " ")}
                        </Badge>
                      </td>
                      <td className="py-3.5 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1.5">
                          <a
                            href={`tel:${lead.mobile}`}
                            className="p-1.5 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded"
                            title="Call"
                          >
                            <PhoneIcon className="w-4 h-4" />
                          </a>
                          <a
                            href={`https://wa.me/${lead.mobile.replace(/[^0-9]/g, "")}`}
                            target="_blank"
                            rel="noreferrer"
                            className="p-1.5 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 rounded"
                            title="WhatsApp"
                          >
                            <ChatBubbleLeftRightIcon className="w-4 h-4" />
                          </a>
                          <Button
                            variant="outlined"
                            color="neutral"
                            className="px-2 py-1 text-xs"
                            onClick={() => navigate(`/realty/leads/${lead.id}`)}
                          >
                            <EyeIcon className="w-3.5 h-3.5 mr-1" /> View
                          </Button>
                          {lead.stage !== "booked" && lead.stage !== "lost" && (
                            <Button
                              color="primary"
                              className="px-2 py-1 text-xs"
                              onClick={() =>
                                navigate(
                                  `/realty/bookings/new?leadId=${lead.id}${lead.siteId ? `&siteId=${lead.siteId}` : ""}`,
                                )
                              }
                            >
                              Book
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <TablePagination
            currentPage={leadsPagination.currentPage}
            pageSize={leadsPagination.pageSize}
            totalItems={leadsPagination.totalItems}
            onPageChange={leadsPagination.setCurrentPage}
            onPageSizeChange={leadsPagination.setPageSize}
          />
        </Card>

        {/* Modal: New Lead */}
        {showNewModal && (
          <FormModal
            title="Register New Lead"
            subtitle="Capture lead details and route to executive"
            icon={<PlusIcon className="w-5 h-5" />}
            onClose={() => setShowNewModal(false)}
            maxWidth="lg"
          >
         

            <form onSubmit={handleCreateLead} className="space-y-5">
              <FormSection label="Project &amp; Property Site">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormSelect
                    label="Company / Legal Entity"
                    value={modalCompanyId === "all" ? "" : String(modalCompanyId)}
                    onChange={(e) => {
                      const val = e.target.value;
                      const nextCompanyId = val ? Number(val) : "all";
                      setModalCompanyId(nextCompanyId);
                      const nextSites =
                        nextCompanyId === "all" ? sites : sites.filter((s) => s.companyId === Number(nextCompanyId));
                      setFormData((prev) => ({
                        ...prev,
                        siteId: nextSites.some((s) => String(s.id) === prev.siteId)
                          ? prev.siteId
                          : nextSites[0]
                            ? String(nextSites[0].id)
                            : "",
                        sourceId: "",
                      }));
                    }}
                    options={[
                      { label: "All Companies", value: "" },
                      ...companies.map((c) => ({ label: `${c.name} (${c.code})`, value: String(c.id) })),
                    ]}
                  />
                  <FormSelect
                    label="Interested Project / Site"
                    required
                    value={formData.siteId ? String(formData.siteId) : ""}
                    onChange={(e) => setFormData({ ...formData, siteId: e.target.value, sourceId: "" })}
                    options={[
                      { label: "Select Project Site", value: "" },
                      ...modalAvailableSites.map((s) => ({
                        label: `${s.name} (${s.code})${s.companyName ? ` • ${s.companyName}` : ""}`,
                        value: String(s.id),
                      })),
                    ]}
                  />
                </div>
              </FormSection>

              <FormSection label="Contact Details">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormInput
                    label="First Name"
                    type="text"
                    required
                    value={formData.firstName}
                    onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                    placeholder="e.g. Ramesh"
                  />
                  <FormInput
                    label="Last Name"
                    type="text"
                    value={formData.lastName}
                    onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                    placeholder="e.g. Patel"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormInput
                    label="Mobile Number (+91)"
                    type="tel"
                    required
                    value={formData.mobile}
                    onChange={(e) => setFormData({ ...formData, mobile: e.target.value })}
                    placeholder="9820011223"
                  />
                  <FormInput
                    label="Email Address"
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="ramesh.patel@gmail.com"
                  />
                </div>
              </FormSection>

              <FormSection label="Source & Attribution">
                <div className="grid grid-cols-1 gap-4">
                  <FormSelect
                    label="Lead Source"
                    value={formData.sourceId}
                    onChange={(e) => setFormData({ ...formData, sourceId: e.target.value })}
                    options={modalSourceOptions}
                  />
                  {formData.sourceId === "__other__" && (
                    <FormInput
                      label="Specify Other Lead Source"
                      type="text"
                      required
                      value={otherSourceText}
                      onChange={(e) => setOtherSourceText(e.target.value)}
                      placeholder="e.g. Newspaper Ad, Hoarding, Walk-in..."
                    />
                  )}
                </div>
              </FormSection>

              <FormSection label="Requirement & Budget">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <FormSelect
                      label="Configuration"
                      value={formData.configPref}
                      onChange={(e) => setFormData({ ...formData, configPref: e.target.value })}
                      options={modalConfigOptions}
                    />
                    {formData.configPref === "__other__" && (
                      <FormInput
                        label="Other Configuration"
                        type="text"
                        required
                        value={otherConfigText}
                        onChange={(e) => setOtherConfigText(e.target.value)}
                        placeholder="e.g. 5 BHK Duplex"
                      />
                    )}
                  </div>
                  <div className="space-y-2">
                    <FormSelect
                      label="Max Budget (₹)"
                      value={formData.budgetMax}
                      onChange={(e) => setFormData({ ...formData, budgetMax: e.target.value })}
                      options={modalBudgetOptions}
                    />
                    {formData.budgetMax === "__other__" && (
                      <FormInput
                        label="Custom Max Budget (₹)"
                        type="number"
                        required
                        value={otherBudgetText}
                        onChange={(e) => setOtherBudgetText(e.target.value)}
                        placeholder="e.g. 9500000"
                        step={500000}
                      />
                    )}
                  </div>
                  <FormSelect
                    label="Purchase Purpose"
                    value={formData.purpose}
                    onChange={(e) => setFormData({ ...formData, purpose: e.target.value })}
                    options={
                      salesMasters.filter((m) => m.category === "purchase_purpose").length > 0
                        ? salesMasters
                            .filter((m) => m.category === "purchase_purpose")
                            .map((m) => ({ label: m.name, value: m.code || m.name }))
                        : [
                            { label: "Self / End Use", value: "end_use" },
                            { label: "Investment", value: "investment" },
                          ]
                    }
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                  <FormSelect
                    label="Lead Temperature"
                    value={formData.temperature}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        temperature: e.target.value as "" | "hot" | "warm" | "cold",
                      })
                    }
                    options={[
                      { label: "Auto-Score (Based on Budget & Purpose)", value: "" },
                      { label: "Hot (High Intent)", value: "hot" },
                      { label: "Warm (Medium Intent)", value: "warm" },
                      { label: "Cold (Early / Low Intent)", value: "cold" },
                    ]}
                  />
                  <div className="pb-1">
                    {(() => {
                      const live = calculateLiveScore();
                      const displayTemp = formData.temperature ? formData.temperature.toUpperCase() : live.temp;
                      const displayScore = formData.temperature
                        ? formData.temperature === "hot"
                          ? Math.max(live.score, 75)
                          : formData.temperature === "warm"
                            ? Math.min(Math.max(live.score, 40), 59)
                            : Math.min(live.score, 30)
                        : live.score;
                      return (
                        <div className="text-xs px-3 py-2 rounded-lg border border-slate-200 dark:border-dark-600 bg-slate-50 dark:bg-dark-800 flex items-center justify-between">
                          <span className="text-slate-500">
                            {formData.temperature ? "Selected Priority:" : "Auto-Calculated:"}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded font-bold ${
                              displayTemp === "HOT"
                                ? "bg-red-100 text-red-700"
                                : displayTemp === "WARM"
                                  ? "bg-amber-100 text-amber-700"
                                  : "bg-blue-100 text-blue-700"
                            }`}
                          >
                            {displayScore} • {displayTemp}
                          </span>
                        </div>
                      );
                    })()}
                  </div>
                </div>
                <FormTextarea
                  label="Initial Discussion / Qualification Notes"
                  rows={2}
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  placeholder="Customer requirement, preferred floor, financing need..."
                />
              </FormSection>

              <FormActions>
                <Button type="button" variant="outlined" color="neutral" onClick={() => setShowNewModal(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="filled" color="primary">
                  Create & Route Lead
                </Button>
              </FormActions>
            </form>
          </FormModal>
        )}

        {/* Modal: CSV Bulk Import */}
        {showImportModal && (
          <FormModal
            title="Bulk Import Leads (CSV)"
            subtitle="Upload or paste multiple leads with deduplication"
            icon={<ArrowUpTrayIcon className="w-5 h-5" />}
            onClose={() => setShowImportModal(false)}
            maxWidth="md"
          >
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FormSelect
                  label="Target Company"
                  value={modalCompanyId === "all" ? "" : String(modalCompanyId)}
                  onChange={(e) => {
                    const val = e.target.value;
                    setModalCompanyId(val ? Number(val) : "all");
                  }}
                  options={[
                    { label: "All Companies", value: "" },
                    ...companies.map((c) => ({ label: `${c.name} (${c.code})`, value: String(c.id) })),
                  ]}
                />
                <FormSelect
                  label="Target Project / Site"
                  required
                  value={String(importSiteId)}
                  onChange={(e) => setImportSiteId(e.target.value)}
                  options={[
                    { label: "Select Project Site", value: "" },
                    ...modalAvailableSites.map((s) => ({
                      label: `${s.name} (${s.code})${s.companyName ? ` • ${s.companyName}` : ""}`,
                      value: String(s.id),
                    })),
                  ]}
                />
              </div>

              <div className="text-xs text-gray-500 dark:text-dark-300 space-y-2">
                <p>
                  Paste CSV lines with header:
                  <code className="block bg-gray-100 dark:bg-dark-800 p-2.5 rounded-lg mt-1 text-gray-800 dark:text-dark-100 font-mono text-[11px] border border-gray-200 dark:border-dark-600">
                    firstName,lastName,mobile,email,budgetMax,configPref,source
                  </code>
                </p>
                <div className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400 font-medium">
                  <ExclamationTriangleIcon className="w-4 h-4 shrink-0" />
                  <span>Deduplication Active: Duplicate mobile numbers will not create duplicate records; they are logged as repeat activities.</span>
                </div>
              </div>

              <FormTextarea
                rows={6}
                value={csvContent}
                onChange={(e) => setCsvContent(e.target.value)}
                placeholder={"firstName,lastName,mobile,email,budgetMax,configPref,source\nVikram,Mehta,9820099881,vikram@gmail.com,8500000,2 BHK,Google Ads\nSunita,Deshmukh,9820099882,sunita@yahoo.com,11000000,3 BHK,Meta Ads"}
                className="font-mono text-xs"
              />

              {importSummary && (
                <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 rounded-xl text-xs font-medium">
                  ✅ Import complete: <strong>{importSummary.imported}</strong> new leads registered, <strong>{importSummary.duplicates}</strong> duplicates merged.
                </div>
              )}

              <FormActions>
                <Button variant="outlined" color="neutral" onClick={() => setShowImportModal(false)}>
                  Close
                </Button>
                <Button variant="filled" color="primary" onClick={handleCsvImport}>
                  Execute Import
                </Button>
              </FormActions>
            </div>
          </FormModal>
        )}
      </div>
    </Page>
  );
}
