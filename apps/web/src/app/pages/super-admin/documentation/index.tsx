import { useMemo, useState } from "react";
import { Link } from "react-router";
import { Page } from "@/components/shared/Page";
import { Card, Badge } from "@/components/ui";
import { useAuthContext } from "@/app/contexts/auth/context";
import { getRoleCode } from "@/app/navigation";
import {
  BookOpenIcon,
  MagnifyingGlassIcon,
  ArrowTopRightOnSquareIcon,
  ShieldCheckIcon,
  ArrowRightIcon,
  CheckCircleIcon,
  InformationCircleIcon,
} from "@heroicons/react/24/outline";

interface ModuleDocItem {
  id: string;
  category:
    | "Platform & Super Admin"
    | "Masters"
    | "Realty Setup"
    | "Realty Sales & CRM"
    | "Post-Sales & Finance"
    | "Construction & Procurement"
    | "Portals & Attendance";
  name: string;
  route: string;
  accessScope: string;
  status: "Active" | "Placeholder";
  purpose: string;
  whatYouConfigure: string[];
  prerequisites: string[];
  whereUsed: string[];
}

const MODULE_DOCS: ModuleDocItem[] = [
  // ── 1. PLATFORM & SUPER ADMIN ─────────────────────────────────────────────
  {
    id: "sa-tenants",
    category: "Platform & Super Admin",
    name: "Tenants & Subscription Tiers",
    route: "/super-admin/tenants",
    accessScope: "Super Admin",
    status: "Active",
    purpose:
      "Multi-tenant SaaS provisioning hub. Creates builder/developer organizations, sets subscription plans, user seat quotas, and enables/disables ERP modules per tenant.",
    whatYouConfigure: [
      "Tenant slug/subdomain, company branding, and active/trial/suspended status",
      "Module entitlements (Realty Sales, CP Portal, Attendance, Procurement)",
      "Max user seat limits and tenant-level security policies",
    ],
    prerequisites: ["Platform Super Admin login"],
    whereUsed: [
      "Tenant middleware & JWT scoping across all APIs",
      "Sidebar navigation visibility & route guards",
    ],
  },
  {
    id: "sa-users",
    category: "Platform & Super Admin",
    name: "All Users & Login Quotas",
    route: "/super-admin/users",
    accessScope: "Super Admin",
    status: "Active",
    purpose:
      "Cross-tenant user directory and seat-quota manager. Allows Super Admin to create users in any tenant with any role (Admin, Boss, Sales Head, Sales Exec, CRM, etc.).",
    whatYouConfigure: [
      "User credentials, tenant assignment, and any system/tenant role",
      "Account activation/deactivation and password resets",
    ],
    prerequisites: ["Tenant created", "Roles configured"],
    whereUsed: [
      "Authentication, RBAC permissions, and lead/booking attribution",
    ],
  },
  {
    id: "sa-roles",
    category: "Platform & Super Admin",
    name: "Roles & Permissions Master",
    route: "/masters/roles",
    accessScope: "Super Admin Only",
    status: "Active",
    purpose:
      "Central RBAC matrix defining system and custom roles along with granular module-action permissions.",
    whatYouConfigure: [
      "Role codes (e.g. super_admin, admin, sales_head, sales_exec)",
      "Module-level permission checkboxes (view, create, edit, approve, delete)",
    ],
    prerequisites: ["Super Admin access"],
    whereUsed: [
      "API PermissionsGuard & JwtStrategy",
      "Frontend route guards and sidebar menu filtering",
    ],
  },
  {
    id: "sa-sales-masters",
    category: "Platform & Super Admin",
    name: "Sales Masters (Dropdowns & Stages)",
    route: "/realty/setup/masters",
    accessScope: "Super Admin Only",
    status: "Active",
    purpose:
      "Standardizes dropdown values across the Realty CRM (lead sources, sub-sources, budget bands, property types, lost reasons, follow-up outcomes).",
    whatYouConfigure: [
      "Categorized dropdown options with display order and active/default flags",
    ],
    prerequisites: ["Super Admin access"],
    whereUsed: [
      "Leads, Follow-ups, Site Visits, and Campaign attribution",
    ],
  },
  {
    id: "sa-security",
    category: "Platform & Super Admin",
    name: "Global Security & 2FA",
    route: "/settings/security",
    accessScope: "Super Admin / Owner",
    status: "Active",
    purpose:
      "Manages platform and tenant authentication security settings, OTP/2FA policies, and password hygiene.",
    whatYouConfigure: [
      "MFA/2FA enforcement and password policy controls",
    ],
    prerequisites: ["Admin / Super Admin access"],
    whereUsed: ["Login & OTP verification flows"],
  },

  // ── 2. MASTERS ────────────────────────────────────────────────────────────
  {
    id: "m-companies",
    category: "Masters",
    name: "Companies & Firms",
    route: "/realty/setup/companies",
    accessScope: "Super Admin / Tenant Admin",
    status: "Active",
    purpose:
      "Defines legal entities, SPVs, or subsidiary firms under a tenant for statutory billing, GST invoicing, bank details, and header branding.",
    whatYouConfigure: [
      "Legal name, CIN, GSTIN, PAN, registered address, and state code",
      "Bank name, account number, IFSC, branch",
      "Company logo, header icon, and browser favicon",
    ],
    prerequisites: ["Tenant provisioned"],
    whereUsed: [
      "Header Company Selector, Site/Project linkage, Receipts, Cost Sheets, and Letters",
    ],
  },
  {
    id: "m-sites",
    category: "Masters",
    name: "Sites & Geolocation Config",
    route: "/masters/sites",
    accessScope: "Super Admin / Tenant Admin",
    status: "Active",
    purpose:
      "Master registry of real estate projects / construction sites linked to a legal Company, including address and geofencing coordinates.",
    whatYouConfigure: [
      "Project/Site code, name, linked Company, city, address",
      "Geofence latitude, longitude, and radius for attendance/site check-in",
    ],
    prerequisites: ["Company created"],
    whereUsed: [
      "Every Realty Setup, Sales, Post-Sales, Procurement, and Attendance screen",
    ],
  },
  {
    id: "m-users",
    category: "Masters",
    name: "Users & Login Access",
    route: "/masters/users",
    accessScope: "Tenant Admin (Sales Head & Sales Exec only) / Super Admin (All)",
    status: "Active",
    purpose:
      "Tenant-level team onboarding. Tenant Admins can create and manage Sales Head and Sales Executive accounts within their seat quota.",
    whatYouConfigure: [
      "Staff name, username, email, mobile, status, and role",
    ],
    prerequisites: ["Available user seats in tenant plan"],
    whereUsed: [
      "Lead assignment, follow-ups, site visits, and booking ownership",
    ],
  },
  {
    id: "m-items-vendors",
    category: "Masters",
    name: "Items & Vendors Masters",
    route: "/masters/items",
    accessScope: "Tenant Admin / Procurement",
    status: "Active",
    purpose:
      "Maintains construction material catalog (cement, steel, sand, UOM, HSN/GST) and approved supplier/contractor master records.",
    whatYouConfigure: [
      "Material codes, categories, UOMs, and GST rates (/masters/items)",
      "Vendor/contractor GSTIN, PAN, TDS applicability, and bank details (/masters/vendors)",
    ],
    prerequisites: ["Tenant setup"],
    whereUsed: ["Material Indents, RFQs, Purchase Orders, GRN, and RA Bills"],
  },

  // ── 3. REALTY SETUP ───────────────────────────────────────────────────────
  {
    id: "rs-project",
    category: "Realty Setup",
    name: "Project Setup Wizard",
    route: "/realty/setup/project",
    accessScope: "Super Admin / Tenant Admin",
    status: "Active",
    purpose:
      "Core real estate configuration engine for a selected Project/Site: statutory RERA & tax parameters, media, towers/wings/floors, unit typologies, bulk unit generation, and parking slots.",
    whatYouConfigure: [
      "RERA number, launch/possession dates, Stamp Duty %, Metro Cess %, Registration %, Interest %, GST %",
      "Phases, Wings/Towers, and auto-generated Floors",
      "Unit Typologies (1BHK, 2BHK, 3BHK, Shop) and Bulk Unit Generator (supports multi-configuration mix per floor)",
      "Parking bays (open, stilt, podium, basement) and pricing",
    ],
    prerequisites: ["Company and Site created"],
    whereUsed: [
      "Inventory Grid, Cost Sheets, Bookings, Demands, and Possession workflows",
    ],
  },
  {
    id: "rs-plans",
    category: "Realty Setup",
    name: "Payment Plans & Milestone Stages",
    route: "/realty/setup/plans",
    accessScope: "Super Admin / Tenant Admin",
    status: "Active",
    purpose:
      "Defines construction-linked or time-linked Milestone Pay Stages (A–U) and combines them into 100%-validated Payment Schemes (e.g., CLP, Down Payment, Festive Plan) with GST & builder-borne stamp duty rules.",
    whatYouConfigure: [
      "Milestone Pay Stages A–U (or Load Standard A–U Milestones totalling 100%)",
      "Payment Schemes: GST mode (with/without), floor range, max discount %, and exact 100% stage allocation",
      "Duplicate Scheme to quickly create variations",
    ],
    prerequisites: ["Site created", "Milestone Pay Stages configured (totalling 100%)"],
    whereUsed: [
      "Cost Sheets (/realty/cost-sheets) to break down milestone amounts",
      "New Bookings (/realty/bookings/new) to generate customer payment schedules & demand runs",
    ],
  },
  {
    id: "rs-charges",
    category: "Realty Setup",
    name: "Charge Heads & Price List",
    route: "/realty/setup/charges",
    accessScope: "Super Admin / Tenant Admin",
    status: "Active",
    purpose:
      "Configures all additional charges beyond the basic flat/unit agreement value — such as Floor Rise, PLC, Club Membership, Society Formation, Legal Charges, Development Charges, and Maintenance — with calculation rules and GST.",
    whatYouConfigure: [
      "Charge code, name, and display sequence",
      "Calculation type: Fixed (₹), Per Sq.Ft (₹/sqft), % of Agreement Value, or Per Month",
      "Default value and GST applicability + GST rate (e.g. 18%)",
    ],
    prerequisites: ["Tenant setup"],
    whereUsed: [
      "Cost Sheets (/realty/cost-sheets) and Booking pricing calculations to compute total all-inclusive flat cost",
    ],
  },
  {
    id: "rs-letters",
    category: "Realty Setup",
    name: "Letter Templates",
    route: "/realty/setup/letters",
    accessScope: "Super Admin / Tenant Admin",
    status: "Placeholder",
    purpose:
      "Intended to manage reusable rich-text letter templates with dynamic merge fields (Allotment Letter, Demand Notice, NOC, Possession Letter, Reminder Notice) per company/project.",
    whatYouConfigure: [
      "Currently a placeholder screen in Realty Setup; live customer letter generation and printing is handled in Post-Sales → Letters (/realty/letters)",
    ],
    prerequisites: ["Company & Project Setup"],
    whereUsed: [
      "Post-Sales Letters & Notices (/realty/letters) for issuing allotment, demand, and NOC documents",
    ],
  },

  // ── 4. REALTY SALES & CRM ─────────────────────────────────────────────────
  {
    id: "sal-dashboard",
    category: "Realty Sales & CRM",
    name: "Sales Dashboard & Leads",
    route: "/realty/dashboard",
    accessScope: "Sales Head / Sales Exec / Admin",
    status: "Active",
    purpose:
      "Real-time sales funnel analytics, lead capture, qualification, and team performance tracking.",
    whatYouConfigure: [
      "Lead capture & assignment (/realty/leads)",
      "Follow-ups & reminders (/realty/followups)",
      "Site visits & feedback (/realty/site-visits)",
      "Marketing campaigns & lead sources (/realty/campaigns)",
    ],
    prerequisites: ["Sites & Sales Masters configured"],
    whereUsed: ["Converts qualified leads into Cost Sheets and Bookings"],
  },
  {
    id: "sal-inventory",
    category: "Realty Sales & CRM",
    name: "Inventory Grid (Elevation View)",
    route: "/realty/inventory",
    accessScope: "Sales / Admin / Boss",
    status: "Active",
    purpose:
      "Visual floor-by-floor, wing-by-wing live availability matrix showing Available, Hold, Booked, and Registered units with instant Cost Sheet launch.",
    whatYouConfigure: [
      "Unit holds, status inspection, and quick jump to Cost Sheet creation",
    ],
    prerequisites: ["Wings, Floors, and Units generated in Project Setup Wizard"],
    whereUsed: ["Sales closing desk and management inventory overview"],
  },
  {
    id: "sal-cost-sheets",
    category: "Realty Sales & CRM",
    name: "Cost Sheets",
    route: "/realty/cost-sheets",
    accessScope: "Sales Head / Sales Exec / Admin",
    status: "Active",
    purpose:
      "Generates transparent unit price quotations combining unit base rate, floor rise, PLC, Charge Heads, GST, Stamp Duty, Registration, discounts, and Payment Plan milestone schedule.",
    whatYouConfigure: [
      "Select Unit, Payment Scheme, applicable Charge Heads, and discount (with Sales Head approval if above threshold)",
    ],
    prerequisites: ["Units, Payment Schemes, and Charge Heads configured"],
    whereUsed: ["Converted directly into a Unit Booking (/realty/bookings/new)"],
  },
  {
    id: "sal-bookings",
    category: "Realty Sales & CRM",
    name: "Bookings & Allotments",
    route: "/realty/bookings",
    accessScope: "Sales / CRM / Admin",
    status: "Active",
    purpose:
      "Captures primary & co-applicant KYC, parking allocation, payment scheme lock-in, and formal unit allotment.",
    whatYouConfigure: [
      "Applicant KYC, PAN/Aadhaar, broker/CP tagging, and booking confirmation",
    ],
    prerequisites: ["Unit available, Payment Scheme & Cost Sheet ready"],
    whereUsed: ["Drives Post-Sales Demands, Receipts, Customer Ledger, and Letters"],
  },

  // ── 5. POST-SALES & FINANCE ───────────────────────────────────────────────
  {
    id: "ps-demands-receipts",
    category: "Post-Sales & Finance",
    name: "Post-Sales, Demands, Receipts & Ledger",
    route: "/realty/post-sales",
    accessScope: "CRM / Accounts / Admin / Boss",
    status: "Active",
    purpose:
      "Complete post-booking financial lifecycle: milestone demand generation, payment receipts (cheque/NEFT/RTGS/UPI), RERA delayed-interest calculation, and customer statement of account.",
    whatYouConfigure: [
      "Milestone Demand Runs (/realty/demands) triggered by completed pay stages",
      "Receipt Entry & Clearance (/realty/receipts)",
      "Customer Ledger (/realty/ledger), Letters (/realty/letters), Cancellations & Transfers (/realty/cancellations), and MIS Reports (/realty/reports)",
    ],
    prerequisites: ["Confirmed Bookings & Pay Stages"],
    whereUsed: ["Collections, Tally/accounting reconciliation, and RERA compliance"],
  },

  // ── 6. CONSTRUCTION & PROCUREMENT ─────────────────────────────────────────
  {
    id: "con-proc",
    category: "Construction & Procurement",
    name: "Procurement, Inventory, Contractors & Site Ops",
    route: "/procurement/pos",
    accessScope: "Procurement / Store / Site Engineer / Admin",
    status: "Active",
    purpose:
      "End-to-end construction ERP covering Material Indents, multi-vendor RFQs, GST Purchase Orders, Store Inward (GRN), Stock Valuation, BOQ Consumption, Subcontractor Work Orders, RA Bills (with 194C TDS & 5% DLP retention), Daily Progress Reports (DPR), and Labour Muster Rolls.",
    whatYouConfigure: [
      "Procurement: Indents (/procurement/indents), RFQs (/procurement/rfq), POs (/procurement/pos)",
      "Inventory: Stock (/inventory/stock), GRN (/inventory/grn), Issues (/inventory/issues), Ledger (/inventory/ledger), BOQ Variance (/inventory/boq-consumption)",
      "Contractors & Site Ops: Work Orders (/contractors/work-orders), RA Bills (/contractors/ra-bills), DPR (/site-operations/dpr), Labour (/site-operations/labour)",
    ],
    prerequisites: ["Sites, Items, and Vendors configured"],
    whereUsed: ["Site execution, vendor/contractor billing, and DPR-linked demand triggers"],
  },

  // ── 7. PORTALS & ATTENDANCE ───────────────────────────────────────────────
  {
    id: "pa-cp-attendance",
    category: "Portals & Attendance",
    name: "Channel Partner Portal & TruShift Attendance",
    route: "/realty/channel-partners",
    accessScope: "CP / HR / Admin",
    status: "Active",
    purpose:
      "Manages RERA-registered Channel Partners (commission slabs, lead tagging, payout tracking) and TruShift geofenced staff attendance, shifts, and leave regularization.",
    whatYouConfigure: [
      "Channel Partner onboarding & brokerage slabs (/realty/channel-partners)",
      "Attendance Dashboard, Shifts, Check-In, and Regularization (/attendance/dashboard)",
    ],
    prerequisites: ["Module enabled on Tenant by Super Admin"],
    whereUsed: ["Brokerage payouts and workforce attendance"],
  },
];

const CATEGORIES = [
  "All",
  "Platform & Super Admin",
  "Masters",
  "Realty Setup",
  "Realty Sales & CRM",
  "Post-Sales & Finance",
  "Construction & Procurement",
  "Portals & Attendance",
] as const;

const SETUP_FLOW = [
  { step: "1", title: "Tenant & Modules", path: "/super-admin/tenants" },
  { step: "2", title: "Companies & Firms", path: "/realty/setup/companies" },
  { step: "3", title: "Sites & Geofence", path: "/masters/sites" },
  { step: "4", title: "Project Wizard (Wings/Units)", path: "/realty/setup/project" },
  { step: "5", title: "Pay Stages & Plans", path: "/realty/setup/plans" },
  { step: "6", title: "Charge Heads", path: "/realty/setup/charges" },
  { step: "7", title: "Leads → Cost Sheet → Booking", path: "/realty/bookings" },
  { step: "8", title: "Demands, Receipts & Ledger", path: "/realty/post-sales" },
];

export default function SuperAdminDocumentationPage() {
  const { user } = useAuthContext();
  const currentRole = getRoleCode(user?.role);
  const isSuperAdmin = currentRole === "super_admin";

  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("All");

  const filteredDocs = useMemo(() => {
    return MODULE_DOCS.filter((doc) => {
      const matchesCat =
        selectedCategory === "All" || doc.category === selectedCategory;
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        doc.name.toLowerCase().includes(q) ||
        doc.purpose.toLowerCase().includes(q) ||
        doc.route.toLowerCase().includes(q) ||
        doc.whereUsed.some((w) => w.toLowerCase().includes(q)) ||
        doc.whatYouConfigure.some((w) => w.toLowerCase().includes(q));
      return matchesCat && matchesSearch;
    });
  }, [search, selectedCategory]);

  if (!isSuperAdmin) {
    return (
      <Page title="ERP Documentation">
        <div className="p-8 max-w-2xl mx-auto">
          <Card className="p-6 text-center space-y-2">
            <ShieldCheckIcon className="size-10 text-red-500 mx-auto" />
            <h2 className="text-lg font-bold">Super Admin Access Required</h2>
            <p className="text-sm text-slate-500">
              Platform ERP Documentation is restricted to Super Administrators.
            </p>
          </Card>
        </div>
      </Page>
    );
  }

  return (
    <Page title="ERP System Documentation">
      <div className="transition-content px-(--margin-x) py-6 space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b pb-4 dark:border-dark-700">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-primary-600 dark:text-primary-400 uppercase tracking-wider">
              <BookOpenIcon className="size-4" />
              <span>Super Admin / Platform Reference</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-dark-100 mt-1">
              BuildERP Module &amp; Architecture Documentation
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Standard functional guide covering every ERP module, its business purpose, prerequisites, and downstream usage.
            </p>
          </div>
          <Badge color="primary" className="text-xs font-mono self-start md:self-auto">
            {MODULE_DOCS.length} Documented Modules
          </Badge>
        </div>

        {/* End-to-End ERP Setup Flow */}
        <Card className="p-5 space-y-3 bg-gradient-to-r from-slate-50 to-primary-50/40 dark:from-dark-800 dark:to-dark-750">
          <div className="flex items-center gap-2">
            <InformationCircleIcon className="size-5 text-primary-600" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-dark-100">
              Recommended ERP Onboarding &amp; Operational Sequence
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {SETUP_FLOW.map((item, idx) => (
              <div key={item.step} className="flex items-center gap-2">
                <Link
                  to={item.path}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-dark-600 bg-white dark:bg-dark-800 hover:border-primary-400 text-xs font-semibold text-slate-700 dark:text-dark-200 transition"
                >
                  <span className="size-5 rounded-full bg-primary-600 text-white text-[10px] font-bold flex items-center justify-center">
                    {item.step}
                  </span>
                  <span>{item.title}</span>
                </Link>
                {idx < SETUP_FLOW.length - 1 && (
                  <ArrowRightIcon className="size-3.5 text-slate-400 shrink-0" />
                )}
              </div>
            ))}
          </div>
        </Card>

        {/* Search & Category Filter */}
        <div className="flex flex-col lg:flex-row lg:items-center gap-3 justify-between">
          <div className="flex flex-wrap gap-1.5">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                  selectedCategory === cat
                    ? "bg-primary-600 text-white shadow-xs"
                    : "bg-slate-100 dark:bg-dark-700 text-slate-600 dark:text-dark-300 hover:bg-slate-200 dark:hover:bg-dark-600"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="relative w-full lg:w-72">
            <MagnifyingGlassIcon className="size-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search module, route, or purpose..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 dark:border-dark-600 bg-white dark:bg-dark-800 text-xs"
            />
          </div>
        </div>

        {/* Module Documentation Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredDocs.map((doc) => (
            <Card key={doc.id} className="p-5 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-100 dark:bg-dark-700 text-slate-600 dark:text-dark-300">
                        {doc.category}
                      </span>
                      <Badge
                        color={doc.status === "Active" ? "success" : "warning"}
                        className="text-[10px]"
                      >
                        {doc.status}
                      </Badge>
                    </div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-dark-100">
                      {doc.name}
                    </h3>
                    <p className="text-[11px] font-mono text-primary-600 dark:text-primary-400 mt-0.5">
                      {doc.route} · Access: {doc.accessScope}
                    </p>
                  </div>

                  <Link
                    to={doc.route}
                    className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-dark-600 hover:border-primary-400 text-xs font-semibold text-slate-700 dark:text-dark-200"
                  >
                    <span>Open</span>
                    <ArrowTopRightOnSquareIcon className="size-3.5" />
                  </Link>
                </div>

                <p className="text-xs text-slate-600 dark:text-dark-300 leading-relaxed">
                  {doc.purpose}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t dark:border-dark-700 text-xs">
                  <div>
                    <span className="text-[11px] font-bold uppercase text-slate-500 block mb-1">
                      What You Configure
                    </span>
                    <ul className="space-y-1 text-slate-600 dark:text-dark-300">
                      {doc.whatYouConfigure.map((item, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <CheckCircleIcon className="size-3.5 text-emerald-500 shrink-0 mt-0.5" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="space-y-2">
                    <div>
                      <span className="text-[11px] font-bold uppercase text-slate-500 block mb-1">
                        Prerequisites
                      </span>
                      <ul className="space-y-0.5 text-slate-600 dark:text-dark-300">
                        {doc.prerequisites.map((p, i) => (
                          <li key={i}>• {p}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <span className="text-[11px] font-bold uppercase text-slate-500 block mb-1">
                        Where It Is Used
                      </span>
                      <ul className="space-y-0.5 text-slate-600 dark:text-dark-300">
                        {doc.whereUsed.map((u, i) => (
                          <li key={i}>→ {u}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </div>

        {filteredDocs.length === 0 && (
          <Card className="p-8 text-center text-sm text-slate-500">
            No modules matched &quot;{search}&quot;.
          </Card>
        )}
      </div>
    </Page>
  );
}
