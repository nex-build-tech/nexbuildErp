import { useState, useEffect, useMemo, useCallback } from "react";
import axios from "@/utils/axios";
import { useAuthContext } from "@/app/contexts/auth/context";
import { fetchCompaniesOnce } from "@/components/template/CompanySelector";
import { BuildingOfficeIcon, BuildingOffice2Icon } from "@heroicons/react/24/outline";

import { Select } from "@/components/ui";
export interface CompanyItem {
  id: number;
  name: string;
  code: string;
  legalName?: string;
  status?: string;
  logoUrl?: string | null;
  iconUrl?: string | null;
  faviconUrl?: string | null;
  cin?: string | null;
  gstin?: string | null;
  pan?: string | null;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  bankName?: string | null;
  bankAccountNo?: string | null;
  bankIfsc?: string | null;
  bankBranch?: string | null;
}

export interface SiteOption {
  id: number;
  name: string;
  code: string;
  companyId?: number | null;
  companyName?: string | null;
  companyCode?: string | null;
  city?: string;
  pincode?: string | null;
  address?: string;
  logoUrl?: string | null;
  reraNo?: string | null;
  projectCompanyName?: string | null;
  projectAddress?: string | null;
  projectPhone?: string | null;
  projectEmail?: string | null;
  projectCin?: string | null;
  projectGstin?: string | null;
  projectPan?: string | null;
  status?: string;
  deletedAt?: string | null;
}

function buildSiteDetailsEntry(s: SiteOption) {
  const fullSiteAddress = [s.address, s.city, s.pincode].filter(Boolean).join(", ");
  return {
    id: s.id,
    siteId: s.id,
    siteName: s.name,
    name: s.projectCompanyName || s.name || s.companyName || undefined,
    legalName: s.projectCompanyName || s.name || s.companyName || undefined,
    address: s.projectAddress || fullSiteAddress || undefined,
    phone: s.projectPhone || undefined,
    email: s.projectEmail || undefined,
    cin: s.projectCin || undefined,
    gstin: s.projectGstin || undefined,
    pan: s.projectPan || undefined,
    reraNo: s.reraNo || undefined,
    logoUrl: s.logoUrl || null,
  };
}

export const REALTY_STORAGE_SITE_KEY = "builderp_realty_selected_site_id";
export const REALTY_STORAGE_COMPANY_KEY = "builderp_realty_selected_company_id";
export const REALTY_COMPANY_CHANGE_EVENT = "realty-company-change";

export interface UseCompanySiteOptions {
  allowAllCompanies?: boolean;
  allowAllSites?: boolean;
}

export function useCompanySite(options: UseCompanySiteOptions = {}) {
  const { allowAllSites = false } = options;

  const [companies, setCompanies] = useState<CompanyItem[]>([]);
  const [sites, setSites] = useState<SiteOption[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedCompanyId, setSelectedCompanyIdState] = useState<number | "all">("all");
  const [selectedSiteId, setSelectedSiteIdState] = useState<number | null>(null);

  // Set Company handler
  const setSelectedCompanyId = useCallback(
    (companyId: number | "all") => {
      setSelectedCompanyIdState(companyId);
      if (companyId === "all") {
        localStorage.setItem(REALTY_STORAGE_COMPANY_KEY, "all");
        localStorage.removeItem("builderp_realty_selected_company_data");
      } else {
        localStorage.setItem(REALTY_STORAGE_COMPANY_KEY, String(companyId));
        const matched = companies.find((c) => c.id === Number(companyId));
        if (matched) {
          localStorage.setItem("builderp_realty_selected_company_data", JSON.stringify(matched));
        }
      }

      // If switching company, check if currently selected site belongs to the new company
      const nextFiltered = companyId === "all" ? sites : sites.filter((s) => s.companyId === Number(companyId));
      const currentStillValid = selectedSiteId && nextFiltered.some((s) => s.id === selectedSiteId);

      if (!currentStillValid) {
        if (!allowAllSites && nextFiltered.length > 0) {
          const nextSiteId = nextFiltered[0].id;
          setSelectedSiteIdState(nextSiteId);
          localStorage.setItem(REALTY_STORAGE_SITE_KEY, String(nextSiteId));
        } else {
          setSelectedSiteIdState(null);
          if (allowAllSites) {
            localStorage.removeItem(REALTY_STORAGE_SITE_KEY);
          }
        }
      }
    },
    [sites, selectedSiteId, allowAllSites]
  );

  // Set Site handler
  const setSelectedSiteId = useCallback(
    (siteId: number | null) => {
      setSelectedSiteIdState(siteId);
      if (siteId !== null) {
        localStorage.setItem(REALTY_STORAGE_SITE_KEY, String(siteId));
        // If site is assigned to a company and current company is not that one, optionally match
        const found = sites.find((s) => s.id === siteId);
        if (found?.companyId && selectedCompanyId !== "all" && selectedCompanyId !== found.companyId) {
          setSelectedCompanyIdState(found.companyId);
          localStorage.setItem(REALTY_STORAGE_COMPANY_KEY, String(found.companyId));
          const comp = companies.find((c) => c.id === found.companyId);
          if (comp) {
            localStorage.setItem("builderp_realty_selected_company_data", JSON.stringify(comp));
          }
        }
      } else {
        localStorage.removeItem(REALTY_STORAGE_SITE_KEY);
      }
    },
    [sites, selectedCompanyId]
  );

  const { isAuthenticated, user, tenant } = useAuthContext();
  const sessionKey = isAuthenticated
    ? `${tenant?.id ?? tenant?.slug ?? "tenant"}:${user?.id ?? user?.username ?? "user"}`
    : "";

  // Initial fetch of companies and sites
  useEffect(() => {
    if (!isAuthenticated) return;
    let isMounted = true;
    const fetchEntities = async () => {
      try {
        setLoading(true);
        const [cList, siteRes] = await Promise.all([
          fetchCompaniesOnce(sessionKey).catch(() => [] as CompanyItem[]),
          axios.get("/masters/sites?allowForSale=true").catch(() => ({ data: [] })),
        ]);

        if (!isMounted) return;

        const sList: SiteOption[] = siteRes.data?.data || siteRes.data || [];

        const validCompanies = Array.isArray(cList)
          ? cList.filter((c: any) => c.status !== "inactive" && !c.deletedAt)
          : [];
        const activeCompIds = new Set(validCompanies.map((c) => c.id));

        const validSites = Array.isArray(sList)
          ? sList.filter((s: any) => 
              s.status !== "inactive" && 
              !s.deletedAt && 
              (!s.companyId || activeCompIds.has(s.companyId))
            )
          : [];

        setCompanies(validCompanies);
        setSites(validSites);

        try {
          const logosMap: Record<string, string> = {};
          const detailsMap: Record<string, ReturnType<typeof buildSiteDetailsEntry>> = {};
          for (const s of validSites) {
            if (s.logoUrl && typeof s.logoUrl === "string" && s.logoUrl.trim()) {
              logosMap[String(s.id)] = s.logoUrl.trim();
            }
            detailsMap[String(s.id)] = buildSiteDetailsEntry(s);
          }
          localStorage.setItem("builderp_realty_site_logos_map", JSON.stringify(logosMap));
          localStorage.setItem("builderp_realty_site_details_map", JSON.stringify(detailsMap));
        } catch {}

        // Retrieve saved company & site preferences
        const savedComp = localStorage.getItem(REALTY_STORAGE_COMPANY_KEY);
        const savedSite = localStorage.getItem(REALTY_STORAGE_SITE_KEY);

        let initialCompanyId: number | "all" = "all";
        if (savedComp && savedComp !== "all") {
          const matchedComp = validCompanies.find((c) => c.id === Number(savedComp));
          if (matchedComp) {
            initialCompanyId = matchedComp.id;
            localStorage.setItem("builderp_realty_selected_company_data", JSON.stringify(matchedComp));
          } else {
            initialCompanyId = "all";
            localStorage.setItem(REALTY_STORAGE_COMPANY_KEY, "all");
            localStorage.removeItem("builderp_realty_selected_company_data");
          }
        }
        setSelectedCompanyIdState(initialCompanyId);

        // Determine available sites for this company
        const availableSites = initialCompanyId === "all"
          ? validSites
          : validSites.filter((s) => s.companyId === initialCompanyId);

        if (savedSite && savedSite !== "all") {
          const matchedSite = availableSites.find((s) => s.id === Number(savedSite));
          if (matchedSite) {
            setSelectedSiteIdState(matchedSite.id);
          } else if (!allowAllSites && availableSites.length > 0) {
            setSelectedSiteIdState(availableSites[0].id);
            localStorage.setItem(REALTY_STORAGE_SITE_KEY, String(availableSites[0].id));
          } else if (!allowAllSites && validSites.length > 0) {
            setSelectedSiteIdState(validSites[0].id);
            localStorage.setItem(REALTY_STORAGE_SITE_KEY, String(validSites[0].id));
          } else {
            setSelectedSiteIdState(null);
          }
        } else {
          if (!allowAllSites && availableSites.length > 0) {
            setSelectedSiteIdState(availableSites[0].id);
            localStorage.setItem(REALTY_STORAGE_SITE_KEY, String(availableSites[0].id));
          } else if (!allowAllSites && validSites.length > 0) {
            setSelectedSiteIdState(validSites[0].id);
            localStorage.setItem(REALTY_STORAGE_SITE_KEY, String(validSites[0].id));
          } else {
            setSelectedSiteIdState(null);
          }
        }
      } catch (err) {
        console.error("Failed to load company/site filter data:", err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchEntities();

    return () => {
      isMounted = false;
    };
  }, [allowAllSites]);

  useEffect(() => {
    try {
      if (selectedSiteId) {
        const current = sites.find((s) => s.id === selectedSiteId);
        if (current?.logoUrl && current.logoUrl.trim()) {
          localStorage.setItem("builderp_realty_selected_site_logo", current.logoUrl.trim());
        } else {
          localStorage.removeItem("builderp_realty_selected_site_logo");
        }
        if (current) {
          localStorage.setItem(
            "builderp_realty_selected_site_data",
            JSON.stringify(buildSiteDetailsEntry(current))
          );
        } else {
          localStorage.removeItem("builderp_realty_selected_site_data");
        }
      } else {
        localStorage.removeItem("builderp_realty_selected_site_logo");
        localStorage.removeItem("builderp_realty_selected_site_data");
      }
    } catch {}
  }, [selectedSiteId, sites]);

  // Listen to global company change event dispatched from top header selector
  useEffect(() => {
    const handleExternalCompany = (e: any) => {
      const newCompId = e.detail;
      if (newCompId !== undefined) {
        setSelectedCompanyId(newCompId);
      }
    };

    window.addEventListener(REALTY_COMPANY_CHANGE_EVENT, handleExternalCompany);
    return () => {
      window.removeEventListener(REALTY_COMPANY_CHANGE_EVENT, handleExternalCompany);
    };
  }, [setSelectedCompanyId]);

  // Filtered sites based on company selection
  const filteredSites = useMemo(() => {
    if (selectedCompanyId === "all") return sites;
    return sites.filter((s) => s.companyId === Number(selectedCompanyId));
  }, [sites, selectedCompanyId]);

  const currentCompany = useMemo(() => {
    if (selectedCompanyId === "all") return undefined;
    return companies.find((c) => c.id === selectedCompanyId);
  }, [companies, selectedCompanyId]);

  const currentSite = useMemo(() => {
    if (!selectedSiteId) return undefined;
    return sites.find((s) => s.id === selectedSiteId);
  }, [sites, selectedSiteId]);

  return {
    companies,
    sites,
    filteredSites,
    selectedCompanyId,
    selectedSiteId,
    currentCompany,
    currentSite,
    loading,
    setSelectedCompanyId,
    setSelectedSiteId,
  };
}

export interface CompanySiteSelectorProps {
  companies: CompanyItem[];
  filteredSites: SiteOption[];
  selectedCompanyId: number | "all";
  selectedSiteId: number | null;
  onCompanyChange: (companyId: number | "all") => void;
  onSiteChange: (siteId: number | null) => void;
  allowAllCompanies?: boolean;
  allowAllSites?: boolean;
  showCompany?: boolean;
  loading?: boolean;
  className?: string;
  size?: "sm" | "md";
}

export function CompanySiteSelector({
  companies,
  filteredSites,
  selectedCompanyId,
  selectedSiteId,
  onCompanyChange,
  onSiteChange,
  allowAllCompanies = true,
  allowAllSites = false,
  showCompany = false,
  className = "",
  size = "md",
}: CompanySiteSelectorProps) {
  const isSm = size === "sm";

  if (!showCompany) {
    return (
      <div
        className={`inline-flex items-center gap-1.5 px-3 rounded-xl border border-slate-200 dark:border-dark-700 bg-white dark:bg-dark-800 shadow-2xs transition-colors ${
          isSm ? "h-7" : "h-9"
        } ${className}`}
      >
        <BuildingOffice2Icon className="size-4 text-primary-600 dark:text-primary-400 shrink-0" />
        <span className="text-[10px] font-bold text-slate-400 dark:text-dark-400 uppercase tracking-wider shrink-0 select-none">
          Project:
        </span>
        <Select
          value={selectedSiteId === null ? "all" : String(selectedSiteId)}
          onChange={(e) => {
            const val = e.target.value;
            onSiteChange(val === "all" || !val ? null : Number(val));
          }}
          className="bg-transparent border-none p-0 pr-3 text-xs font-semibold text-slate-800 dark:text-dark-100 focus:outline-hidden focus:ring-0 cursor-pointer max-w-[150px] sm:max-w-[200px] truncate"
          title="Filter by Project / Site"
        >
          {allowAllSites && (
            <option value="all">All Sites ({filteredSites.length})</option>
          )}
          {filteredSites.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
          {filteredSites.length === 0 && (
            <option value="" disabled>
              No sites
            </option>
          )}
        </Select>
      </div>
    );
  }

  return (
    <div
      className={`inline-flex items-center rounded-xl border border-slate-200 dark:border-dark-700 bg-white dark:bg-dark-800 shadow-2xs divide-x divide-slate-200 dark:divide-dark-700 transition-colors ${className}`}
    >
      {/* Company Selector */}
      <div className={`relative flex items-center gap-1.5 px-2.5 ${isSm ? "h-7" : "h-9"}`}>
        <BuildingOfficeIcon className="size-4 text-amber-500 dark:text-amber-400 shrink-0" />
        <span className="text-[10px] font-bold text-slate-400 dark:text-dark-400 uppercase tracking-wider shrink-0 select-none">
          Co:
        </span>
        <Select
          value={selectedCompanyId === "all" ? "all" : String(selectedCompanyId)}
          onChange={(e) => {
            const val = e.target.value;
            onCompanyChange(val === "all" ? "all" : Number(val));
          }}
          className="bg-transparent border-none p-0 pr-3 text-xs font-semibold text-slate-800 dark:text-dark-100 focus:outline-hidden focus:ring-0 cursor-pointer max-w-[120px] sm:max-w-[150px] truncate"
          title="Filter by Company"
        >
          {allowAllCompanies && (
            <option value="all">All Companies</option>
          )}
          {companies
            .filter((c) => c.status !== "inactive")
            .map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
        </Select>
      </div>

      {/* Project / Site Selector */}
      <div className={`relative flex items-center gap-1.5 px-2.5 ${isSm ? "h-7" : "h-9"}`}>
        <BuildingOffice2Icon className="size-4 text-primary-600 dark:text-primary-400 shrink-0" />
        <span className="text-[10px] font-bold text-slate-400 dark:text-dark-400 uppercase tracking-wider shrink-0 select-none">
          Site:
        </span>
        <Select
          value={selectedSiteId === null ? "all" : String(selectedSiteId)}
          onChange={(e) => {
            const val = e.target.value;
            onSiteChange(val === "all" || !val ? null : Number(val));
          }}
          className="bg-transparent border-none p-0 pr-3 text-xs font-semibold text-slate-800 dark:text-dark-100 focus:outline-hidden focus:ring-0 cursor-pointer max-w-[130px] sm:max-w-[170px] truncate"
          title="Filter by Project / Site"
        >
          {allowAllSites && (
            <option value="all">All Sites ({filteredSites.filter((s) => s.status !== "inactive").length})</option>
          )}
          {filteredSites
            .filter((s) => s.status !== "inactive")
            .map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          {filteredSites.length === 0 && (
            <option value="" disabled>
              No sites
            </option>
          )}
        </Select>
      </div>
    </div>
  );
}
