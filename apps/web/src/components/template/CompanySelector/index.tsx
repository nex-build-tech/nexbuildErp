import { useState, useEffect, useRef } from "react";
import axios from "@/utils/axios";
import { useAuthContext } from "@/app/contexts/auth/context";
import { BuildingOfficeIcon, ChevronDownIcon } from "@heroicons/react/24/outline";
import {
  Listbox,
  ListboxButton,
  ListboxOption,
  ListboxOptions,
  Transition,
} from "@headlessui/react";
import clsx from "clsx";

export const REALTY_STORAGE_COMPANY_KEY = "builderp_realty_selected_company_id";
export const REALTY_COMPANY_CHANGE_EVENT = "realty-company-change";
export const REALTY_COMPANIES_UPDATED_EVENT = "realty-companies-updated";

export interface CompanyItem {
  id: number;
  name: string;
  code: string;
  legalName?: string;
  status?: "active" | "inactive" | string;
  deletedAt?: string | null;
  cin?: string;
  gstin?: string;
  pan?: string;
  address?: string;
  city?: string;
  pincode?: string;
  email?: string;
  phone?: string;
  bankName?: string;
  bankAccountNo?: string;
  bankIfsc?: string;
  bankBranch?: string;
  logoUrl?: string | null;
  iconUrl?: string | null;
  faviconUrl?: string | null;
}

// Module-level session cache so `/realty/setup/companies` is called only once after login
let cachedCompanies: CompanyItem[] | null = null;
let cachedSessionKey: string | null = null;
let inFlightRequest: Promise<CompanyItem[]> | null = null;

export function invalidateCompaniesCache(): void {
  cachedCompanies = null;
  cachedSessionKey = null;
  inFlightRequest = null;
}

export async function fetchCompaniesOnce(sessionKey = "default"): Promise<CompanyItem[]> {
  if (cachedCompanies !== null && cachedSessionKey === sessionKey) {
    return cachedCompanies;
  }

  if (cachedSessionKey !== sessionKey) {
    cachedCompanies = null;
    inFlightRequest = null;
    cachedSessionKey = sessionKey;
  }

  if (!inFlightRequest) {
    inFlightRequest = axios
      .get("/realty/setup/companies")
      .then((res) => {
        const list = res.data?.data || res.data || [];
        const validList: CompanyItem[] = Array.isArray(list)
          ? list.filter((c: any) => c.status !== "inactive" && !c.deletedAt)
          : [];
        cachedCompanies = validList;
        return validList;
      })
      .finally(() => {
        inFlightRequest = null;
      });
  }

  return inFlightRequest;
}

export function CompanyHeaderSelector() {
  const { isAuthenticated, user, tenant } = useAuthContext();
  const [companies, setCompanies] = useState<CompanyItem[]>(() => cachedCompanies ?? []);
  const [selectedCompanyId, setSelectedCompanyId] = useState<number | "all">("all");
  const [loading, setLoading] = useState(false);
  const companiesRef = useRef<CompanyItem[]>(companies);

  useEffect(() => {
    companiesRef.current = companies;
  }, [companies]);

  const sessionKey = isAuthenticated
    ? `${tenant?.id ?? tenant?.slug ?? "tenant"}:${user?.id ?? user?.username ?? "user"}`
    : "";

  useEffect(() => {
    if (!isAuthenticated) {
      invalidateCompaniesCache();
      setCompanies([]);
      setSelectedCompanyId("all");
      return;
    }

    let isMounted = true;
    const loadCompanies = async (forceRefresh = false) => {
      try {
        if (forceRefresh) {
          invalidateCompaniesCache();
        }
        setLoading(cachedCompanies === null);
        const validList = await fetchCompaniesOnce(sessionKey);
        if (!isMounted) return;

        setCompanies(validList);

        const savedComp = localStorage.getItem(REALTY_STORAGE_COMPANY_KEY);
        if (savedComp && savedComp !== "all") {
          const matched = validList.find((c) => c.id === Number(savedComp));
          if (matched) {
            setSelectedCompanyId(matched.id);
            localStorage.setItem("builderp_realty_selected_company_data", JSON.stringify(matched));
          } else {
            setSelectedCompanyId("all");
            localStorage.setItem(REALTY_STORAGE_COMPANY_KEY, "all");
            localStorage.removeItem("builderp_realty_selected_company_data");
            window.dispatchEvent(
              new CustomEvent(REALTY_COMPANY_CHANGE_EVENT, { detail: "all" })
            );
          }
        } else if (validList.length > 0) {
          // If none selected, default to the first company with an icon/logo
          const withIcon = validList.find((c) => c.iconUrl || c.logoUrl) || validList[0];
          if (withIcon && !savedComp) {
            localStorage.setItem("builderp_realty_selected_company_data", JSON.stringify(withIcon));
          }
        }
      } catch (err) {
        console.error("Failed to load companies in top header:", err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadCompanies();

    const handleCompaniesUpdated = () => {
      loadCompanies(true);
    };

    const handleExternalChange = (e: any) => {
      const newId = e.detail;
      if (newId !== undefined) {
        if (newId === "all") {
          setSelectedCompanyId("all");
          localStorage.removeItem("builderp_realty_selected_company_data");
        } else {
          const comp = companiesRef.current.find(
            (c) => c.id === Number(newId) && c.status !== "inactive"
          );
          if (comp) {
            setSelectedCompanyId(comp.id);
            localStorage.setItem("builderp_realty_selected_company_data", JSON.stringify(comp));
          } else {
            setSelectedCompanyId("all");
            localStorage.setItem(REALTY_STORAGE_COMPANY_KEY, "all");
            localStorage.removeItem("builderp_realty_selected_company_data");
          }
        }
      }
    };

    window.addEventListener(REALTY_COMPANY_CHANGE_EVENT, handleExternalChange);
    window.addEventListener(REALTY_COMPANIES_UPDATED_EVENT, handleCompaniesUpdated);
    return () => {
      isMounted = false;
      window.removeEventListener(REALTY_COMPANY_CHANGE_EVENT, handleExternalChange);
      window.removeEventListener(REALTY_COMPANIES_UPDATED_EVENT, handleCompaniesUpdated);
    };
  }, [isAuthenticated, sessionKey]);

  const handleSelect = (newId: number | "all") => {
    setSelectedCompanyId(newId);
    if (newId === "all") {
      localStorage.setItem(REALTY_STORAGE_COMPANY_KEY, "all");
      localStorage.removeItem("builderp_realty_selected_company_data");
    } else {
      localStorage.setItem(REALTY_STORAGE_COMPANY_KEY, String(newId));
      const comp = companies.find((c) => c.id === Number(newId));
      if (comp) {
        localStorage.setItem("builderp_realty_selected_company_data", JSON.stringify(comp));
      }
    }
    window.dispatchEvent(
      new CustomEvent(REALTY_COMPANY_CHANGE_EVENT, { detail: newId })
    );
  };

  const selectedCompany =
    selectedCompanyId === "all"
      ? null
      : companies.find((c) => c.id === selectedCompanyId);

  const selectedTitle = selectedCompany?.name || "All Companies";

  // Dynamically switch browser tab favicon if the selected company has a custom favicon
  useEffect(() => {
    const comp =
      selectedCompanyId === "all"
        ? null
        : companies.find((c) => c.id === selectedCompanyId);
    const link: HTMLLinkElement | null = document.querySelector("link[rel*='icon']");
    if (link) {
      if (comp?.faviconUrl) {
        link.href = comp.faviconUrl;
      } else {
        link.href = "/favicon.ico";
      }
    }
  }, [selectedCompanyId, companies]);

  return (
    <Listbox value={selectedCompanyId} onChange={handleSelect}>
      {({ open }) => (
        <div className="relative">
          <ListboxButton
            disabled={loading}
            className="flex items-center gap-2 px-3 py-1.5 rounded-full border border-gray-200 dark:border-dark-600 bg-gray-50/80 dark:bg-dark-800 hover:border-gray-300 dark:hover:border-dark-500 transition-colors shadow-2xs outline-hidden cursor-pointer select-none"
            title={selectedTitle}
          >
            {selectedCompany?.iconUrl ? (
              <img
                src={selectedCompany.iconUrl}
                alt={selectedCompany.name}
                className="size-4.5 rounded-full object-contain shrink-0"
              />
            ) : (
              <BuildingOfficeIcon className="size-4 text-amber-500 dark:text-amber-400 shrink-0" />
            )}
            <span className="text-xs font-semibold text-gray-800 dark:text-dark-100 max-w-[130px] sm:max-w-[180px] truncate">
              {selectedTitle}
            </span>
            <ChevronDownIcon
              className={clsx(
                "size-3.5 text-gray-400 dark:text-dark-400 shrink-0 transition-transform duration-200",
                open && "rotate-180"
              )}
            />
          </ListboxButton>

          <Transition
            enter="transition ease-out duration-100"
            enterFrom="opacity-0 translate-y-1"
            enterTo="opacity-100 translate-y-0"
            leave="transition ease-in duration-75"
            leaveFrom="opacity-100 translate-y-0"
            leaveTo="opacity-0 translate-y-1"
          >
            <ListboxOptions
              anchor={{ to: "bottom end", gap: 6 }}
              className="z-101 min-w-[14rem] max-w-[20rem] max-h-72 overflow-y-auto rounded-lg border border-gray-200 dark:border-dark-600 bg-white dark:bg-dark-700 py-1 font-medium shadow-lg shadow-gray-200/50 dark:shadow-none outline-hidden focus-visible:outline-hidden"
            >
              <ListboxOption
                value="all"
                className={({ selected, active }) =>
                  clsx(
                    "relative flex cursor-pointer items-center gap-2.5 px-3.5 py-2 text-xs transition-colors select-none",
                    active && !selected && "bg-gray-100 dark:bg-dark-600",
                    selected
                      ? "bg-primary-600 dark:bg-primary-500 text-white font-semibold"
                      : "text-gray-800 dark:text-dark-100"
                  )
                }
              >
                {({ selected }) => (
                  <div className="flex items-center gap-2.5 truncate">
                    <BuildingOfficeIcon
                      className={clsx(
                        "size-4 shrink-0",
                        selected ? "text-white" : "text-amber-500 dark:text-amber-400"
                      )}
                    />
                    <span className="truncate">All Companies</span>
                  </div>
                )}
              </ListboxOption>

              {companies
                .filter((c) => c.status !== "inactive" && !c.deletedAt)
                .map((c) => (
                <ListboxOption
                  key={c.id}
                  value={c.id}
                  className={({ selected, active }) =>
                    clsx(
                      "relative flex cursor-pointer items-center gap-2.5 px-3.5 py-2 text-xs transition-colors select-none",
                      active && !selected && "bg-gray-100 dark:bg-dark-600",
                      selected
                        ? "bg-primary-600 dark:bg-primary-500 text-white font-semibold"
                        : "text-gray-800 dark:text-dark-100"
                    )
                  }
                >
                  {({ selected }) => (
                    <div className="flex items-center gap-2.5 truncate">
                      {c.iconUrl ? (
                        <img
                          src={c.iconUrl}
                          alt={c.name}
                          className="size-4.5 rounded-sm object-contain shrink-0"
                        />
                      ) : (
                        <BuildingOfficeIcon
                          className={clsx(
                            "size-4 shrink-0",
                            selected ? "text-white" : "text-amber-500 dark:text-amber-400"
                          )}
                        />
                      )}
                      <span className="truncate">{c.name}</span>
                    </div>
                  )}
                </ListboxOption>
              ))}
            </ListboxOptions>
          </Transition>
        </div>
      )}
    </Listbox>
  );
}
