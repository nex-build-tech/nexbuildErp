export interface ModuleFeature {
  title: string;
  description: string;
  tag: string;
}

export interface EngineTab {
  id: "construction" | "mep" | "realty" | "platform";
  label: string;
  eyebrow: string;
  headline: string;
  summary: string;
  features: ModuleFeature[];
}

export const PLATFORM_METRICS = [
  { value: "80+", label: "Relational ERP Tables", detail: "Strict tenant-isolated MySQL schema" },
  { value: "194C & GST", label: "Statutory Compliance", detail: "Automated TDS, CGST/SGST & 5% DLP" },
  { value: "RERA", label: "Milestone Demand Engine", detail: "Wing & floor-linked construction billing" },
  { value: "Tally XML", label: "Zero-Friction Accounting", detail: "One-click PO & receipt voucher export" },
];

export const ENGINE_TABS: EngineTab[] = [
  {
    id: "construction",
    label: "Construction ERP",
    eyebrow: "PROCUREMENT, STORES, CONTRACTING & SITE OPS",
    headline: "Control every bag of cement, subcontractor bill, and BOQ variance.",
    summary:
      "Replace WhatsApp registers and scattered spreadsheets with a unified site-to-head-office operational backbone.",
    features: [
      {
        title: "Material Indents & Multi-Vendor RFQ",
        description:
          "Site engineers raise urgency-tiered indents. Procurement compares vendor quotes side-by-side and issues GST-compliant POs.",
        tag: "Procurement",
      },
      {
        title: "Store GRN & Moving Weighted Valuation",
        description:
          "Track inward deliveries with QC inspection gates, real-time stock ledgers, and perpetual moving weighted average pricing.",
        tag: "Inventory",
      },
      {
        title: "Subcontractor Work Orders & RA Bills",
        description:
          "Digital Measurement Books (MB), automated Section 194C TDS deductions, and 5% Defect Liability Period (DLP) retention reserves.",
        tag: "Billing",
      },
      {
        title: "Mobile DPR & Labour Muster Roll",
        description:
          "Capture Daily Progress Reports, equipment hours, site photos, and trade-wise contractor headcounts directly from the field.",
        tag: "Site Ops",
      },
      {
        title: "BOQ Budget vs Actual Variance",
        description:
          "Monitor planned Bill of Quantities against live material issues and contractor billing to catch cost overruns early.",
        tag: "Cost Control",
      },
      {
        title: "Multi-Site Master Controls",
        description:
          "Centralized item catalogs, vendor rating matrices, and company-wide approval workflows across active projects.",
        tag: "Governance",
      },
    ],
  },
  {
    id: "mep",
    label: "MEP Construction",
    eyebrow: "MECHANICAL, ELECTRICAL, PLUMBING & FIRE FIGHTING",
    headline: "Manage HVAC, electrical, plumbing & firefighting execution end-to-end.",
    summary:
      "Purpose-built software workflows for MEP contractors and developers to track BOQs, submittals, site materials, progress billing, and commissioning.",
    features: [
      {
        title: "Discipline-Wise MEP BOQ & Specs",
        description:
          "Organize Mechanical, Electrical, Plumbing, HVAC, and Firefighting packages with itemized quantities, approved makes, and rate schedules.",
        tag: "BOQ & Take-Off",
      },
      {
        title: "Technical Submittals & Long-Lead POs",
        description:
          "Track vendor quote comparisons, make approvals, and staggered delivery schedules for switchgear, chillers, pumps, and cabling.",
        tag: "Procurement",
      },
      {
        title: "Conduit, Cable & Piping Store Control",
        description:
          "Monitor inward GRNs, batch and length-wise issues, and site-to-site transfers across towers with live stock ledgers and wastage tracking.",
        tag: "Inventory",
      },
      {
        title: "Zone-Wise Rough-In to Finishing Logs",
        description:
          "Record floor-by-floor first fix, pressure testing, cabling, and fixture installation tied directly to digital Measurement Books (MB).",
        tag: "Progress & MB",
      },
      {
        title: "MEP Subcontractor RA Bills & Retention",
        description:
          "Generate milestone and quantity-based RA bills with automated Section 194C TDS, GST breakdowns, and 5% DLP retention reserves.",
        tag: "Billing",
      },
      {
        title: "Testing, Snags & Handover Checklists",
        description:
          "Log hydro-tests, megger tests, HVAC balancing reports, snag closures, and as-built sign-offs before final project handover.",
        tag: "Commissioning",
      },
    ],
  },
  {
    id: "realty",
    label: "Realty Sales & CRM",
    eyebrow: "PRE-SALES PIPELINE, INVENTORY & POST-SALES COLLECTIONS",
    headline: "Turn site visits into bookings, milestone demands, and clean ledgers.",
    summary:
      "Connect your sales floor directly to construction milestones so cost sheets, demands, and receipts stay in lockstep.",
    features: [
      {
        title: "Omni-Channel Lead Capture & Routing",
        description:
          "Ingest portal, campaign, and walk-in leads with automated round-robin assignment, follow-up reminders, and site-visit logs.",
        tag: "Pre-Sales",
      },
      {
        title: "Phase / Wing / Floor Inventory Grid",
        description:
          "Visual stacking plans showing available, blocked, booked, and sold units with instant unit-level cost sheet generation.",
        tag: "Inventory",
      },
      {
        title: "Dynamic Cost Sheets & Discount Matrix",
        description:
          "Configure floor-rise, PLC, club charges, and GST slabs with role-based discount approval thresholds.",
        tag: "Pricing",
      },
      {
        title: "Multi-Applicant Bookings & KYC",
        description:
          "Manage co-applicants, PAN/Aadhaar KYC vaults, allotment letters, and NOCs through a built-in template engine.",
        tag: "Bookings",
      },
      {
        title: "Milestone Demands & Customer Ledgers",
        description:
          "Trigger slab-linked RERA demand notices, record cheque/NEFT/RTGS receipts, and track delayed-payment interest.",
        tag: "Post-Sales",
      },
      {
        title: "RERA Channel Partner Portal",
        description:
          "Dedicated partner workspace for lead registration, live unit availability, brokerage slabs, and payout tracking.",
        tag: "CP Portal",
      },
    ],
  },
  {
    id: "platform",
    label: "Integrations & Security",
    eyebrow: "ENTERPRISE ARCHITECTURE, ATTENDANCE & COMPLIANCE",
    headline: "Built for multi-tenant scale, field speed, and statutory auditability.",
    summary:
      "Enterprise-grade security, biometric attendance, and native Indian accounting & messaging integrations out of the box.",
    features: [
      {
        title: "Tally Prime XML Export",
        description:
          "Export Purchase Orders and customer receipt vouchers directly into Tally Prime ERP 9 XML schemas without manual re-entry.",
        tag: "Accounting",
      },
      {
        title: "Meta WhatsApp Cloud API",
        description:
          "Send automated demand reminders, payment receipts, site-visit confirmations, and approval alerts via official WhatsApp v21.0.",
        tag: "Messaging",
      },
      {
        title: "Trushift Staff Attendance & Muster",
        description:
          "Track site and office staff shifts, geo-tagged check-ins, monthly muster rolls, and attendance analytics.",
        tag: "Workforce",
      },
      {
        title: "Row-Level Multi-Tenant Isolation",
        description:
          "Strict tenant partitioning across 80+ tables with custom subdomain branding and Super Admin tenant lifecycle controls.",
        tag: "SaaS Core",
      },
      {
        title: "Argon2id & TOTP 2FA Security",
        description:
          "RFC 6238 two-factor authentication, granular RBAC permissions, JWT session management, and point-in-time audit logs.",
        tag: "Security",
      },
      {
        title: "Executive MIS & Cashflow Dashboards",
        description:
          "Real-time director views combining collection velocity, site burn rate, overdue receivables, and inventory absorption.",
        tag: "Analytics",
      },
    ],
  },
];

export const LIFECYCLE_STEPS = [
  {
    step: "01",
    title: "Project & BOQ Setup",
    description:
      "Configure companies, sites, towers, civil & MEP BOQ budgets, unit stacking plans, and role-based approval hierarchies.",
  },
  {
    step: "02",
    title: "Procurement, Civil & MEP Execution",
    description:
      "Raise indents, compare RFQs, issue GST POs, inspect GRNs, log DPRs & MEP progress, and certify RA bills with 194C TDS.",
  },
  {
    step: "03",
    title: "Sales, Bookings & Demands",
    description:
      "Route leads, generate dynamic cost sheets, lock unit bookings, and trigger RERA construction-linked demand letters.",
  },
  {
    step: "04",
    title: "Collections, Tally Sync & Handover",
    description:
      "Reconcile receipts, monitor customer ledgers, export Tally XML vouchers, close commissioning snags, and issue possession letters.",
  },
];

export const ROLE_WORKSPACES = [
  {
    role: "Directors & Promoters",
    badge: "Executive Overview",
    summary:
      "Live visibility into cashflow, collection velocity, BOQ variance, and project-wise inventory absorption.",
  },
  {
    role: "Civil & MEP Engineers",
    badge: "Field Execution",
    summary:
      "Raise material indents, submit mobile DPRs with site photos, track MEP rough-in & testing logs, and verify MB sheets.",
  },
  {
    role: "Procurement & Store Heads",
    badge: "Supply Chain",
    summary:
      "Run multi-vendor RFQs, enforce rate approvals, manage store GRNs, and track moving weighted stock value.",
  },
  {
    role: "Sales, CRM & Collections",
    badge: "Revenue Engine",
    summary:
      "Convert leads with live stacking grids, issue RERA milestone demands, track receipts, and manage cancellations.",
  },
];
