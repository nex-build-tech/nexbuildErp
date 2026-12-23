/**
 * Central Enterprise Print Engine & Document Generator for Realty
 * Guarantees clean, 100% white-page A4 printing without application chrome, sidebars, or backdrops.
 * Emits official corporate letterhead with Company Logo & emblem across:
 * - Customer Letters
 * - Official Receipt Vouchers (Customer & Office copies)
 * - Statement of Account (SOA / Customer Ledger)
 * - Milestone Demand Intimation Notices
 * - Booking Dossiers, Allotment Letters & Cost Sheets
 */

import { DEFAULT_KINGS_BUILDERS_LOGO } from "./defaultLogo";

export interface RealtyCompanyDetails {
  id?: number;
  name?: string;
  legalName?: string;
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
  reraNo?: string;
}

export const DEFAULT_REALTY_COMPANY: RealtyCompanyDetails = {
  name: 'Kings Builders & Developers',
  legalName: 'Kings Builders & Developers Pvt. Ltd.',
  cin: 'U45200MH2012PTC234567',
  gstin: '27AABCK3333C1Z3',
  pan: 'AABCK3333C',
  address: 'Kings Corporate Park, BKC Bandra East, Mumbai - 400051',
  phone: '+91 22 6123 4567',
  email: 'sales@kingsbuilders.com',
  bankName: 'HDFC Bank Ltd.',
  bankAccountNo: '50200012345678',
  bankIfsc: 'HDFC0000060',
  bankBranch: 'BKC, Mumbai',
  reraNo: 'P52100012345',
  iconUrl: DEFAULT_KINGS_BUILDERS_LOGO,
};

/**
 * Retrieve the active selected company from global storage
 */
export function getSelectedCompanyDetails(): RealtyCompanyDetails | null {
  try {
    const raw = localStorage.getItem("builderp_realty_selected_company_data");
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        return parsed;
      }
    }
  } catch {}
  return null;
}

/**
 * Retrieve the project-specific letterhead details from global storage (synced from Project Setup)
 */
export function getProjectDetails(siteId?: number | null): RealtyCompanyDetails | null {
  try {
    if (siteId) {
      const rawMap = localStorage.getItem("builderp_realty_site_details_map");
      if (rawMap) {
        const parsed = JSON.parse(rawMap);
        const mapped = parsed?.[String(siteId)];
        if (mapped && typeof mapped === "object") {
          return mapped;
        }
      }
    }
    const rawSelected = localStorage.getItem("builderp_realty_selected_site_data");
    if (rawSelected) {
      const parsed = JSON.parse(rawSelected);
      if (parsed && typeof parsed === "object") {
        return parsed;
      }
    }
  } catch {}
  return null;
}

function stripEmptyFields(obj?: RealtyCompanyDetails | null): RealtyCompanyDetails {
  if (!obj) return {};
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined && v !== null && String(v).trim() !== "") {
      out[k] = v;
    }
  }
  return out as RealtyCompanyDetails;
}

/**
 * Resolves the effective entity details to use on prints:
 * Project Setup details (for the selected/target project) take top priority,
 * falling back to selected company and then default details.
 */
export function resolveEffectiveCompany(
  targetCompany?: RealtyCompanyDetails,
  siteId?: number | null
): RealtyCompanyDetails {
  const selectedComp = getSelectedCompanyDetails();
  const projectDetails = getProjectDetails(siteId);
  return {
    ...DEFAULT_REALTY_COMPANY,
    ...(selectedComp && selectedComp.id ? stripEmptyFields(selectedComp) : {}),
    ...stripEmptyFields(projectDetails),
    ...stripEmptyFields(targetCompany),
  };
}

/**
 * Pure vector gold architectural crown emblem for print & letterheads
 */
export const KINGS_EMBLEM_SVG = `
<svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" style="width: 44px; height: 44px; flex-shrink: 0; display: inline-block; vertical-align: middle;">
  <defs>
    <linearGradient id="pGoldEmblem" x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#f59e0b" />
      <stop offset="50%" stop-color="#d97706" />
      <stop offset="100%" stop-color="#92400e" />
    </linearGradient>
    <linearGradient id="pShineEmblem" x1="16" y1="4" x2="16" y2="24" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#fef3c7" />
      <stop offset="60%" stop-color="#fbbf24" />
      <stop offset="100%" stop-color="#d97706" />
    </linearGradient>
  </defs>
  <path d="M16 4.5L21.5 12.5L28.5 7.5L25.5 22.5C25.5 23.33 24.83 24 24 24H8C7.17 24 6.5 23.33 6.5 22.5L3.5 7.5L10.5 12.5L16 4.5Z" fill="url(#pGoldEmblem)" stroke="#b45309" stroke-width="0.75" stroke-linejoin="round" />
  <path d="M16 7.5L19.5 13L24 9.5L22 21H10L8 9.5L12.5 13L16 7.5Z" fill="url(#pShineEmblem)" fill-opacity="0.85" />
  <rect x="7" y="24" width="18" height="3.5" rx="1" fill="#78350f" />
  <circle cx="16" cy="4.5" r="1.5" fill="#fef3c7" stroke="#b45309" stroke-width="0.5" />
  <circle cx="3.5" cy="7.5" r="1.2" fill="#fef3c7" stroke="#b45309" stroke-width="0.5" />
  <circle cx="28.5" cy="7.5" r="1.2" fill="#fef3c7" stroke="#b45309" stroke-width="0.5" />
</svg>
`;

/**
 * Formats numbers into INR currency string with symbol
 */
export function formatINR(val: number | string | null | undefined): string {
  const num = typeof val === 'number' ? val : parseFloat(val || '0') || 0;
  return '₹' + num.toLocaleString('en-IN', { maximumFractionDigits: 0 });
}

/**
 * Formats a date value strictly as DD/MM/YYYY
 */
export function formatDateDDMMYYYY(val?: string | Date | null): string {
  const d = val ? new Date(val) : new Date();
  if (isNaN(d.getTime())) return '';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

/**
 * Resolves the project-specific logo URL ONLY (never falls back to company or default logos).
 */
export function getProjectLogo(siteId?: number | null, explicitLogoUrl?: string | null): string | null {
  if (explicitLogoUrl && typeof explicitLogoUrl === 'string' && explicitLogoUrl.trim()) {
    return explicitLogoUrl.trim();
  }
  try {
    if (siteId) {
      const rawMap = localStorage.getItem('builderp_realty_site_logos_map');
      if (rawMap) {
        const parsed = JSON.parse(rawMap);
        const mapped = parsed?.[String(siteId)];
        if (mapped && typeof mapped === 'string' && mapped.trim()) {
          return mapped.trim();
        }
      }
    }
    const selectedSiteLogo = localStorage.getItem('builderp_realty_selected_site_logo');
    if (selectedSiteLogo && selectedSiteLogo.trim()) {
      return selectedSiteLogo.trim();
    }
  } catch {}
  return null;
}

/**
 * Resolves effective company logo / icon URL from selected company, entity data, or tenant
 */
export function getActiveCompanyLogo(company?: RealtyCompanyDetails): string | null {
  const eff = resolveEffectiveCompany(company);

  // 1. Check iconUrl (uploaded base64 icon or image URL)
  if (eff.iconUrl && typeof eff.iconUrl === 'string' && eff.iconUrl.trim()) {
    return eff.iconUrl;
  }

  // 2. Check logoUrl
  if (eff.logoUrl && typeof eff.logoUrl === 'string' && eff.logoUrl.trim()) {
    return eff.logoUrl;
  }

  // 3. Fallback to tenant logo in localStorage if any
  try {
    const local = localStorage.getItem('builderp_tenant_logo');
    if (local && local.trim()) return local;
  } catch {}

  // 4. Default company logo
  return DEFAULT_KINGS_BUILDERS_LOGO;
}

/**
 * Helper to get the active company name for headers
 */
export function getActiveCompanyName(company?: RealtyCompanyDetails, siteId?: number | null): string {
  const eff = resolveEffectiveCompany(company, siteId);
  return eff.legalName || eff.name || 'Kings Builders & Developers';
}

/**
 * Builds standard publication letterhead with corporate logo
 */
export function buildStandardLetterheadHtml(options: {
  title: string;
  subTitle?: string;
  refNo?: string;
  date?: string;
  company?: RealtyCompanyDetails;
  siteName?: string;
  siteId?: number | null;
  projectLogoUrl?: string | null;
}): string {
  const company = resolveEffectiveCompany(options.company, options.siteId);
  const logoUrl = getProjectLogo(options.siteId, options.projectLogoUrl ?? company.logoUrl);
  const companyName = company.legalName || company.name || 'Kings Builders & Developers';
  const siteName = options.siteName || (company as any).siteName || 'Kings Heights Tower A & B, Pune';
  const reraNo = company.reraNo || 'P52100012345';
  const currentDate = options.date || formatDateDDMMYYYY();

  const logoHtml = logoUrl
    ? `<img src="${logoUrl}" alt="${siteName}" style="max-height: 52px; max-width: 180px; object-fit: contain; margin-bottom: 4px;" />`
    : '';

  const contactParts: string[] = [];
  if (company.phone) contactParts.push(`<strong>Phone:</strong> ${company.phone}`);
  if (company.email) contactParts.push(`<strong>Email:</strong> ${company.email}`);

  return `
    <div style="border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 16px;">
      <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 16px;">
        <div style="flex: 1;">
          <div style="margin-bottom: 4px;">
            ${logoHtml}
          </div>
          <div style="font-weight: 800; font-size: 13.5px; color: #0f172a; text-transform: uppercase; letter-spacing: 0.5px;">
            ${companyName}
          </div>
          ${company.address ? `<div style="font-size: 10px; color: #475569; margin-top: 2px; line-height: 1.4;">${company.address}</div>` : ''}
          ${contactParts.length > 0 ? `<div style="font-size: 10px; color: #475569; margin-top: 2px; line-height: 1.4;">${contactParts.join(' &nbsp;|&nbsp; ')}</div>` : ''}
          <div style="font-size: 10px; color: #475569; margin-top: 2px; line-height: 1.4;">
            Site: ${siteName} &nbsp;|&nbsp; MahaRERA Reg No: <strong>${reraNo}</strong>
          </div>
          <div style="font-size: 9.5px; color: #64748b; margin-top: 2px; font-family: monospace;">
            <strong>CIN:</strong> ${company.cin || 'N/A'} &nbsp;|&nbsp; <strong>GSTIN:</strong> ${company.gstin || 'N/A'} &nbsp;|&nbsp; <strong>PAN:</strong> ${company.pan || 'N/A'}
          </div>
        </div>

        <div style="text-align: right; flex-shrink: 0;">
          <div style="display: inline-block; background-color: #0f172a; color: #ffffff; padding: 4px 10px; border-radius: 4px; font-size: 10.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; font-family: monospace;">
            ${options.title}
          </div>
          ${options.subTitle ? `<div style="font-size: 10px; color: #64748b; margin-top: 3px; font-weight: 500;">${options.subTitle}</div>` : ''}
          ${options.refNo ? `<div style="font-size: 10px; color: #334155; margin-top: 4px; font-family: monospace;"><strong>Ref:</strong> ${options.refNo}</div>` : ''}
          <div style="font-size: 10px; color: #334155; font-family: monospace; margin-top: 1px;">
            <strong>Date:</strong> ${currentDate}
          </div>
        </div>
      </div>
    </div>
  `;
}

/**
 * ═════════════════════════════════════════════════════════════════════════
 * 1. OFFICIAL CUSTOMER LETTER HTML GENERATOR
 * ═════════════════════════════════════════════════════════════════════════
 */
export function generateLetterPrintHtml(options: {
  letter: any;
  company?: RealtyCompanyDetails;
  siteName?: string;
  siteId?: number | null;
  projectLogoUrl?: string | null;
}): string {
  const { letter } = options;
  const effectiveSiteId = options.siteId ?? letter.siteId ?? null;
  const effectiveCompanyInput = options.company || letter.projectDetails;
  const resolvedEntity = resolveEffectiveCompany(effectiveCompanyInput, effectiveSiteId);
  const headerHtml = buildStandardLetterheadHtml({
    title: 'OFFICIAL COMMUNICATION',
    subTitle: letter.templateType ? `Category: ${letter.templateType.toUpperCase()}` : undefined,
    refNo: letter.letterNo || `LTR-${letter.id}`,
    date: letter.issueDate ? new Date(letter.issueDate).toLocaleDateString('en-IN') : undefined,
    company: effectiveCompanyInput,
    siteName: letter.siteName || options.siteName,
    siteId: effectiveSiteId,
    projectLogoUrl: options.projectLogoUrl ?? letter.projectLogoUrl ?? letter.projectDetails?.logoUrl ?? letter.site?.logoUrl,
  });

  const subject = letter.subject || `NOTICE / COMMUNICATION - UNIT ${letter.unitNo || 'ALLOTTED'}`;

  return `
    ${headerHtml}

    <!-- Addressee Details -->
    <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 10px 14px; margin-bottom: 14px; font-size: 11px;">
      <div style="font-size: 10px; color: #64748b; text-transform: uppercase; font-weight: 700; margin-bottom: 2px;">To,</div>
      <div style="font-weight: 800; font-size: 13px; color: #0f172a;">${letter.customerName || 'Valued Purchaser'}</div>
      <div style="color: #475569; margin-top: 2px;">
        <strong>Unit Allotted:</strong> Unit No. ${letter.unitNo || 'N/A'} &nbsp;|&nbsp; <strong>Booking Ref:</strong> ${letter.bookingNo || 'N/A'}
      </div>
    </div>

    <!-- Subject Line -->
    <div style="font-weight: 800; font-size: 11.5px; color: #0f172a; margin-bottom: 14px; text-decoration: underline; line-height: 1.4;">
      ${subject}
    </div>

    <!-- Letter Body -->
    <div style="font-size: 11px; color: #1e293b; line-height: 1.6; margin-bottom: 24px;">
      <p style="margin-bottom: 12px;">Dear Sir / Madam,</p>
      ${letter.content ? `
        <div style="margin-bottom: 14px; white-space: pre-line;">${letter.content}</div>
      ` : `
        <p style="margin-bottom: 12px; text-align: justify;">
          This is in reference to your allotment of Unit No. <strong>${letter.unitNo || 'N/A'}</strong> in our project. We hereby confirm that all records and statutory milestones are documented with developer compliance.
        </p>
        <p style="margin-bottom: 12px; text-align: justify;">
          Please feel free to contact your dedicated CRM executive or relationship desk for any further clarifications or assistance.
        </p>
      `}
      <p style="margin-top: 16px;">
        Thanking you and assuring you of our highest commitments at all times.
      </p>
    </div>

    <!-- Signatures -->
    <div style="display: flex; justify-content: space-between; align-items: flex-end; margin-top: 40px; padding-top: 14px; border-top: 1px solid #e2e8f0;">
      <div>
        <div style="font-weight: 700; font-size: 11px; color: #0f172a;">${resolvedEntity.legalName || resolvedEntity.name || 'Kings Builders & Developers'}</div>
        <div style="font-size: 10px; color: #64748b;">Customer Relationship Management</div>
      </div>
      <div style="text-align: center; width: 200px;">
        <div style="border-bottom: 1px dashed #0f172a; margin-bottom: 6px;"></div>
        <div style="font-weight: 700; font-size: 10.5px; color: #0f172a;">Authorized Signatory</div>
        <div style="font-size: 9.5px; color: #64748b;">(With Company Seal)</div>
      </div>
    </div>
  `;
}

/**
 * ═════════════════════════════════════════════════════════════════════════
 * 2. TWO-COPY OFFICIAL RECEIPT VOUCHER (CUSTOMER + ACCOUNTS COPY)
 * ═════════════════════════════════════════════════════════════════════════
 */
export function generateReceiptPrintHtml(options: {
  receipt: any;
  company?: RealtyCompanyDetails;
  siteName?: string;
  siteId?: number | null;
  projectLogoUrl?: string | null;
  numberToWords?: (num: number) => string;
  applicants?: any[];
  booking?: any;
  allocations?: any[];
}): string {
  const { receipt } = options;
  const booking = options.booking || receipt.booking || {};
  const unit = booking.unit || receipt.unit || {};
  const effectiveSiteId = options.siteId ?? receipt.siteId ?? booking.siteId ?? unit.siteId ?? null;
  const company = resolveEffectiveCompany(options.company || booking.company, effectiveSiteId);

  // KBD IPL Logo & Name (use company logo / KBD IPL logo, fallback to DEFAULT_KINGS_BUILDERS_LOGO)
  const kbdLogoUrl = getActiveCompanyLogo(company);
  const companyName = company.legalName || company.name || 'Kings Builders And Developers I Pvt Ltd';
  const companyAddress = company.address || '';
  const siteName =
    options.siteName ||
    receipt.siteName ||
    booking.site?.name ||
    unit.site?.name ||
    (company as any).siteName ||
    'Kings Hill View';
  const reraNo =
    receipt.reraNo ||
    booking.site?.reraNo ||
    booking.projectSettings?.reraNo ||
    booking.projectSettings?.reraRegistrationNo ||
    company.reraNo ||
    '';
  const gstNo = company.gstin || '';

  const receiptNo = receipt.receiptNo || `RC-${receipt.id}`;
  const receiptDate = formatDateDDMMYYYY(receipt.receiptDate);
  const instrumentDate = receipt.instrumentDate
    ? formatDateDDMMYYYY(receipt.instrumentDate)
    : receiptDate;

  const numAmount = Number(receipt.amount || 0);
  const amountWithDecimals = numAmount.toFixed(2);
  let rawWords = options.numberToWords
    ? options.numberToWords(numAmount)
    : `${numAmount} Only`;
  // Avoid double "Rupees Rupees"
  rawWords = rawWords.replace(/^(?:Rupees|Rs\.?)\s+/i, '').trim();
  const amountWordsDisplay = `Rs. ${rawWords}`;

  // Resolve all customer/applicant names
  const applicantsList: any[] = options.applicants || receipt.applicants || [];
  let customerNames = '';
  if (applicantsList.length > 0) {
    customerNames = applicantsList
      .map((a: any) => {
        if (a.fullName) return a.fullName;
        return [a.title, a.firstName, a.middleName, a.lastName].filter(Boolean).join(' ');
      })
      .filter(Boolean)
      .join(', ');
  }
  if (!customerNames) {
    const parts = [
      receipt.applicantTitle,
      receipt.applicantFirstName,
      receipt.applicantMiddleName,
      receipt.applicantLastName,
    ].filter(Boolean);
    customerNames =
      receipt.customerName ||
      (parts.length > 0 ? parts.join(' ') : 'Valued Purchaser');
  }

  const modeStr = (receipt.mode || 'NEFT').toUpperCase();
  const instrumentNo = receipt.instrumentNo || 'N/A';
  const drawnOnBank = receipt.drawnOnBank || 'N/A';

  // Concern payment / milestone / narration
  const allocStages = (options.allocations || receipt.allocations || [])
    .map((a: any) => a.stageName)
    .filter(Boolean);
  const concernPayment =
    (allocStages.length > 0 ? allocStages.join(', ') : '') ||
    receipt.against ||
    'Booking / Milestone Installment';
  const narrationText = typeof receipt.narration === 'string' ? receipt.narration.trim() : '';

  // Wing, Flat/Unit/Shop No, Floor
  const wingName =
    receipt.wingName ||
    unit.wing?.name ||
    siteName;
  const unitNo = receipt.unitNo || unit.unitNo || 'N/A';
  const floorRaw =
    receipt.floorName ||
    unit.floor?.name ||
    (receipt.floorLevelNo !== undefined && receipt.floorLevelNo !== null
      ? `FLOOR ${receipt.floorLevelNo}`
      : unit.floor?.levelNo !== undefined && unit.floor?.levelNo !== null
        ? `FLOOR ${unit.floor.levelNo}`
        : '');
  const floorRawTrimmed = floorRaw ? String(floorRaw).trim().toUpperCase() : '';
  const floorDisplay = floorRawTrimmed
    ? (floorRawTrimmed.includes('FLOOR') ? floorRawTrimmed : `${floorRawTrimmed} FLOOR`)
    : 'N/A';

  const unitTypeLabel =
    receipt.unitCategory === 'COM' || unit.unitType?.category === 'COM'
      ? 'SHOP / UNIT'
      : 'FLAT / UNIT / SHOP';

  const logoHtml = kbdLogoUrl
    ? `<img src="${kbdLogoUrl}" alt="${companyName}" style="max-height: 48px; max-width: 90px; object-fit: contain; display: block;" />`
    : KINGS_EMBLEM_SVG;

  const renderSingleCopy = () => `
    <div class="receipt-copy" style="border: 1.25px solid #1e293b; padding: 12px 16px 10px 16px; background-color: #ffffff; color: #0f172a; page-break-inside: avoid; display: flex; flex-direction: column; justify-content: space-between;">
      <div>
        <!-- Top Header -->
        <div style="display: flex; align-items: center; justify-content: space-between; border-bottom: 1px solid #334155; padding-bottom: 8px; margin-bottom: 8px; gap: 10px;">
          <div style="width: 95px; flex-shrink: 0; display: flex; align-items: center;">
            ${logoHtml}
          </div>
          <div style="flex: 1; text-align: center; min-width: 0;">
            <div style="font-weight: 800; font-size: 14.5px; color: #0f172a; line-height: 1.25;">
              ${companyName}
            </div>
            ${companyAddress ? `<div style="font-size: 10.5px; color: #334155; margin-top: 2px; line-height: 1.3;">${companyAddress}</div>` : ''}
          </div>
          <div style="width: 135px; flex-shrink: 0; border-left: 1px dashed #64748b; padding-left: 10px; text-align: center;">
            <div style="font-weight: 800; font-size: 13.5px; color: #0f172a; line-height: 1.25;">
              ${siteName}
            </div>
          </div>
        </div>

        <!-- Receipt No & Date -->
        <div style="display: flex; justify-content: space-between; align-items: center; font-size: 12px; margin-bottom: 4px;">
          <div><strong>Receipt No :</strong> ${receiptNo}</div>
          <div><strong>Date :</strong> ${receiptDate}</div>
        </div>

        <!-- Title -->
        <div style="text-align: center; font-weight: 800; font-size: 14px; text-decoration: underline; letter-spacing: 0.5px; margin: 4px 0 8px 0;">
          RECEIPT
        </div>

        <!-- Body Particulars -->
        <div style="font-size: 12px; line-height: 1.85; color: #0f172a;">
          <div>
            RECEIVED WITH THANKS FROM MR. / MRS. / MS <strong>${customerNames}</strong>
          </div>
          <div>
            THE SUM OF RUPEES <strong>${amountWithDecimals}</strong> /- ( <strong>${amountWordsDisplay}</strong> )
          </div>
          <div>
            BY <strong>${modeStr}</strong> &nbsp;|&nbsp; NO: <strong>${instrumentNo}</strong> &nbsp;|&nbsp; DATED: <strong>${instrumentDate}</strong> &nbsp;|&nbsp; DRAWN ON: <strong>${drawnOnBank}</strong>
          </div>
          <div>
            BEING AND RECEIVABLE TOWARDS <strong>${concernPayment}</strong>
          </div>
          <div>
            IN PART / FULL PAYMENT / ADVANCE / BOOKING INSTALLMENT AGAINST ${unitTypeLabel}
          </div>
          <div>
            IN WING <strong>${wingName}</strong> &nbsp;&nbsp;FLAT / UNIT NO <strong>${unitNo}</strong> &nbsp;&nbsp;ON <strong>${floorDisplay}</strong>
          </div>
          <div>
            IN PROJECT KNOWN AS <strong>${siteName}</strong>
          </div>
          ${narrationText ? `
            <div style="margin-top: 3px;">
              <span style="display: inline-block; background-color: #fef3c7; border-left: 3px solid #d97706; padding: 1px 8px; border-radius: 2px;">
                <strong>Narration :</strong> ${narrationText}
              </span>
            </div>
          ` : ''}
        </div>
      </div>

      <div>
        <!-- Statutory Numbers -->
        <div style="display: flex; justify-content: space-between; align-items: center; font-size: 11.5px; margin-top: 8px; margin-bottom: 8px;">
          <div><strong>RERA No :</strong> ${reraNo}</div>
          <div style="padding-right: 40px;"><strong>GST No :</strong> ${gstNo}</div>
        </div>

        <!-- 4-Column Footer Table -->
        <table style="width: 100%; border-collapse: collapse; border: 1px solid #1e293b; table-layout: fixed;">
          <tbody>
            <tr>
              <td style="width: 23%; border: 1px solid #1e293b; padding: 8px; text-align: center; vertical-align: middle;">
                <div style="font-weight: 800; font-size: 13px; color: #0f172a;">RS. ${amountWithDecimals}</div>
                <div style="font-size: 9.5px; color: #334155; margin-top: 6px; line-height: 1.25;">Cheque Subject to Realisation</div>
              </td>
              <td style="width: 17%; border: 1px solid #1e293b; padding: 8px; text-align: center; vertical-align: bottom; height: 62px;">
                <div style="font-size: 10.5px; color: #0f172a;">Account Dept.</div>
              </td>
              <td style="width: 32%; border: 1px solid #1e293b; padding: 8px; text-align: center; vertical-align: top;">
                <div style="display: flex; flex-direction: column; justify-content: space-between; min-height: 50px;">
                  <div style="font-size: 10.5px; color: #0f172a; line-height: 1.25;">${companyName}</div>
                  <div style="font-size: 10.5px; color: #0f172a; margin-top: 18px;">Authorised Signatory</div>
                </div>
              </td>
              <td style="width: 28%; border: 1px solid #1e293b; padding: 6px 8px; vertical-align: top;">
                <div style="font-size: 10px; font-weight: 600; text-align: center; margin-bottom: 8px; white-space: nowrap;">Received By (Customer Sign)</div>
                <div style="font-size: 10px; margin-bottom: 8px; display: flex; align-items: flex-end; gap: 4px;">
                  <span>Name</span>
                  <span style="flex: 1; border-bottom: 1px solid #475569; height: 10px;"></span>
                </div>
                <div style="font-size: 10px; display: flex; align-items: flex-end; gap: 4px;">
                  <span>Sign</span>
                  <span style="flex: 1; border-bottom: 1px solid #475569; height: 10px;"></span>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  `;

  return `
    <div class="receipt-a4-sheet">
      <!-- COPY 1 -->
      ${renderSingleCopy()}

      <!-- Perforation / Cut Space -->
      <div class="receipt-divider" style="border-top: 1px dashed #94a3b8; margin: 2px 0;"></div>

      <!-- COPY 2 -->
      ${renderSingleCopy()}
    </div>
  `;
}

/**
 * ═════════════════════════════════════════════════════════════════════════
 * 3. STATEMENT OF ACCOUNT (SOA / CUSTOMER LEDGER) HTML GENERATOR
 * ═════════════════════════════════════════════════════════════════════════
 */
export function generateSoaPrintHtml(options: {
  ledgerData: any;
  company?: RealtyCompanyDetails;
  siteName?: string;
  siteId?: number | null;
  projectLogoUrl?: string | null;
}): string {
  const { ledgerData } = options;
  const headerHtml = buildStandardLetterheadHtml({
    title: 'STATEMENT OF ACCOUNT (SOA)',
    subTitle: 'Official Customer Financial Ledger',
    refNo: ledgerData.booking?.bookingNo ? `BK-${ledgerData.booking.bookingNo}` : undefined,
    date: new Date().toLocaleDateString('en-IN'),
    company: options.company,
    siteName: options.siteName,
    siteId: options.siteId ?? ledgerData.booking?.siteId,
    projectLogoUrl: options.projectLogoUrl ?? ledgerData.projectLogoUrl ?? ledgerData.site?.logoUrl,
  });

  const customer = ledgerData.customer || {};
  const booking = ledgerData.booking || {};
  const entries = ledgerData.entries || [];
  const summary = ledgerData.summary || {};

  return `
    ${headerHtml}

    <!-- Customer & Unit Particulars Box -->
    <table style="width: 100%; border-collapse: collapse; margin-bottom: 12px; font-size: 10.5px; border: 1px solid #cbd5e1;">
      <tbody>
        <tr style="background-color: #f8fafc;">
          <td style="padding: 5px 8px; border: 1px solid #cbd5e1; width: 18%; font-weight: 700; color: #475569;">Customer Name:</td>
          <td style="padding: 5px 8px; border: 1px solid #cbd5e1; width: 32%; font-weight: 800; color: #0f172a;">${customer.name || 'Valued Purchaser'}</td>
          <td style="padding: 5px 8px; border: 1px solid #cbd5e1; width: 18%; font-weight: 700; color: #475569;">Booking No:</td>
          <td style="padding: 5px 8px; border: 1px solid #cbd5e1; width: 32%; font-family: monospace; font-weight: 700;">${booking.bookingNo || 'N/A'}</td>
        </tr>
        <tr>
          <td style="padding: 5px 8px; border: 1px solid #cbd5e1; font-weight: 700; color: #475569; background-color: #f8fafc;">Mobile / Email:</td>
          <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">${customer.mobile || '-'} | ${customer.email || '-'}</td>
          <td style="padding: 5px 8px; border: 1px solid #cbd5e1; font-weight: 700; color: #475569; background-color: #f8fafc;">Unit Allotted:</td>
          <td style="padding: 5px 8px; border: 1px solid #cbd5e1; font-weight: 800; color: #0f172a;">Unit No. ${booking.unitNo || 'N/A'}</td>
        </tr>
        <tr style="background-color: #f8fafc;">
          <td style="padding: 5px 8px; border: 1px solid #cbd5e1; font-weight: 700; color: #475569;">PAN No:</td>
          <td style="padding: 5px 8px; border: 1px solid #cbd5e1; font-family: monospace;">${customer.pan || '-'}</td>
          <td style="padding: 5px 8px; border: 1px solid #cbd5e1; font-weight: 700; color: #475569;">Total Consideration:</td>
          <td style="padding: 5px 8px; border: 1px solid #cbd5e1; font-weight: 800; color: #0f172a; font-family: monospace;">${formatINR(booking.grandTotal || booking.agreementValue)}</td>
        </tr>
      </tbody>
    </table>

    <!-- Ledger Transactions Table -->
    <table style="width: 100%; border-collapse: collapse; margin-bottom: 14px; font-size: 10px;">
      <thead>
        <tr style="background-color: #0f172a; color: #ffffff;">
          <th style="padding: 6px 8px; border: 1px solid #0f172a; text-align: left; width: 75px;">Date</th>
          <th style="padding: 6px 8px; border: 1px solid #0f172a; text-align: center; width: 65px;">Type</th>
          <th style="padding: 6px 8px; border: 1px solid #0f172a; text-align: left;">Narration / Milestone Description</th>
          <th style="padding: 6px 8px; border: 1px solid #0f172a; text-align: right; width: 95px;">Debit (₹)</th>
          <th style="padding: 6px 8px; border: 1px solid #0f172a; text-align: right; width: 95px;">Credit (₹)</th>
          <th style="padding: 6px 8px; border: 1px solid #0f172a; text-align: right; width: 105px;">Balance (₹)</th>
        </tr>
      </thead>
      <tbody>
        ${entries.map((e: any, idx: number) => `
          <tr style="background-color: ${idx % 2 === 0 ? '#ffffff' : '#fcfcfc'};">
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1; font-family: monospace;">${e.entryDate ? new Date(e.entryDate).toLocaleDateString('en-IN') : '-'}</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1; text-align: center; font-weight: 700; text-transform: uppercase; font-size: 9px;">${e.docType || 'TXN'}</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">${e.narration || '-'}</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1; text-align: right; font-family: monospace;">${e.debit > 0 ? formatINR(e.debit) : '-'}</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1; text-align: right; font-family: monospace; color: #15803d;">${e.credit > 0 ? formatINR(e.credit) : '-'}</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1; text-align: right; font-family: monospace; font-weight: 700;">${formatINR(e.runningBalance)}</td>
          </tr>
        `).join('')}
        <tr style="background-color: #f1f5f9; font-weight: 800; font-size: 11px;">
          <td colspan="3" style="padding: 6px 8px; border: 1px solid #cbd5e1; text-align: right; color: #0f172a;">
            CLOSING BALANCE OUTSTANDING:
          </td>
          <td style="padding: 6px 8px; border: 1px solid #cbd5e1; text-align: right; font-family: monospace;">${formatINR(summary.totalDebit)}</td>
          <td style="padding: 6px 8px; border: 1px solid #cbd5e1; text-align: right; font-family: monospace; color: #15803d;">${formatINR(summary.totalCredit)}</td>
          <td style="padding: 6px 8px; border: 1px solid #cbd5e1; text-align: right; font-family: monospace; color: ${summary.closingBalance > 0 ? '#b91c1c' : '#15803d'}; font-size: 11.5px;">
            ${formatINR(summary.closingBalance)}
          </td>
        </tr>
      </tbody>
    </table>

    <!-- Footer Signatures -->
    <div style="display: flex; justify-content: space-between; align-items: flex-end; margin-top: 30px; padding-top: 10px;">
      <div style="font-size: 9.5px; color: #64748b;">
        <div>Computer generated Statement of Account.</div>
        <div>Generated on: ${new Date().toLocaleDateString('en-IN')} &nbsp;|&nbsp; BuildERP Financial System</div>
      </div>
      <div style="text-align: center; width: 220px;">
        <div style="border-bottom: 1px dashed #0f172a; margin-bottom: 4px;"></div>
        <div style="font-weight: 700; font-size: 10.5px; color: #0f172a; text-transform: uppercase;">
          For ${getActiveCompanyName(options.company)}
        </div>
        <div style="font-size: 9.5px; color: #64748b;">Accounts &amp; Collections Authorized Signatory</div>
      </div>
    </div>
  `;
}

/**
 * ═════════════════════════════════════════════════════════════════════════
 * 4. DEMAND INTIMATION NOTICE HTML GENERATOR
 * ═════════════════════════════════════════════════════════════════════════
 */
export function generateDemandPrintHtml(options: {
  demand: any;
  company?: RealtyCompanyDetails;
  siteName?: string;
  siteId?: number | null;
  projectLogoUrl?: string | null;
}): string {
  const { demand } = options;
  const effCompany = demand.company || options.company;
  const effSiteName = demand.siteName || options.siteName;
  const headerHtml = buildStandardLetterheadHtml({
    title: 'DEMAND INTIMATION NOTICE',
    subTitle: `Stage Milestone: ${demand.stageName || 'Construction Stage'}`,
    refNo: demand.demandNo || `DM-${demand.id}`,
    date: demand.demandDate ? new Date(demand.demandDate).toLocaleDateString('en-IN') : undefined,
    company: effCompany,
    siteName: effSiteName,
    siteId: options.siteId ?? demand.siteId,
    projectLogoUrl: options.projectLogoUrl ?? demand.projectLogoUrl ?? demand.site?.logoUrl,
  });

  const dueDate = demand.dueDate ? new Date(demand.dueDate).toLocaleDateString('en-IN') : 'Within 15 days';
  const principalAmount = parseFloat(demand.principalAmount || demand.amount || demand.principal || '0') || 0;
  const gstAmount = parseFloat(demand.gstAmount || demand.gstAmt || demand.gst || '0') || 0;
  const totalDue = parseFloat(demand.totalAmount || demand.total || '0') || (principalAmount + gstAmount);
  const paidAmount = parseFloat(demand.paidAmount || '0') || 0;
  const netBalanceDue = Math.max(0, totalDue - paidAmount);

  return `
    ${headerHtml}

    <!-- Notice Particulars Box -->
    <div style="display: flex; justify-content: space-between; gap: 14px; background-color: #f8fafc; border: 1px solid #cbd5e1; border-radius: 6px; padding: 10px 14px; margin-bottom: 14px; font-size: 10.5px;">
      <div style="flex: 1;">
        <div style="font-weight: 700; color: #475569; text-transform: uppercase; font-size: 9.5px;">Allottee Name:</div>
        <div style="font-weight: 800; font-size: 12.5px; color: #0f172a; margin-top: 2px;">${demand.customerName || 'Allottee'}</div>
        <div style="color: #475569; margin-top: 2px;">
          Unit Allotted: <strong>Unit No. ${demand.unitNo || '-'}</strong> &nbsp;|&nbsp; Booking Ref: <strong>${demand.bookingNo || '-'}</strong>
        </div>
      </div>
      <div style="text-align: right; flex-shrink: 0;">
        <div style="font-size: 10px; color: #475569;">Milestone Trigger:</div>
        <div style="font-weight: 800; color: #0f172a; font-size: 11px;">${demand.stageName || 'Slab Completion'}</div>
        <div style="color: #b91c1c; font-weight: 700; margin-top: 2px; font-size: 11px;">
          Due Date: ${dueDate}
        </div>
      </div>
    </div>

    <!-- Letter Body -->
    <div style="font-size: 11px; color: #1e293b; line-height: 1.55; margin-bottom: 14px;">
      <p style="margin-bottom: 8px;">Dear Sir / Madam,</p>
      <p style="margin-bottom: 10px; text-align: justify;">
        We take pleasure in informing you that the milestone of <strong>"${demand.stageName || 'Prescribed Construction Milestone'}"</strong> for your unit in our project has been successfully completed in accordance with the registered Agreement for Sale.
      </p>
      <p style="margin-bottom: 10px; text-align: justify;">
        You are kindly requested to remit the milestone installment payment on or before <strong>${dueDate}</strong> as per the itemized breakdown below:
      </p>
    </div>

    <!-- Demand Amounts Table -->
    <table style="width: 100%; border-collapse: collapse; margin-bottom: 14px; font-size: 11px;">
      <thead>
        <tr style="background-color: #0f172a; color: #ffffff;">
          <th style="padding: 6px 10px; border: 1px solid #0f172a; text-align: left;">Particulars</th>
          <th style="padding: 6px 10px; border: 1px solid #0f172a; text-align: right; width: 140px;">Amount (₹)</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td style="padding: 5px 10px; border: 1px solid #cbd5e1;">Milestone Principal Installment Consideration:</td>
          <td style="padding: 5px 10px; border: 1px solid #cbd5e1; text-align: right; font-family: monospace; font-weight: 600;">${formatINR(principalAmount)}</td>
        </tr>
        <tr>
          <td style="padding: 5px 10px; border: 1px solid #cbd5e1;">Applicable Goods &amp; Services Tax (GST):</td>
          <td style="padding: 5px 10px; border: 1px solid #cbd5e1; text-align: right; font-family: monospace; color: #475569;">${formatINR(gstAmount)}</td>
        </tr>
        <tr style="background-color: #f1f5f9; font-weight: 800;">
          <td style="padding: 7px 10px; border: 1px solid #cbd5e1; color: #0f172a; font-size: 12px;">TOTAL INSTALLMENT DEMAND PAYABLE:</td>
          <td style="padding: 7px 10px; border: 1px solid #cbd5e1; text-align: right; color: #0f172a; font-size: 12.5px; font-family: monospace;">${formatINR(totalDue)}</td>
        </tr>
        ${paidAmount > 0 ? `
          <tr>
            <td style="padding: 5px 10px; border: 1px solid #cbd5e1; color: #15803d; font-weight: 600;">Less: Amount Already Received / Adjusted:</td>
            <td style="padding: 5px 10px; border: 1px solid #cbd5e1; text-align: right; font-family: monospace; font-weight: 700; color: #15803d;">- ${formatINR(paidAmount)}</td>
          </tr>
          <tr style="background-color: #f0fdf4; font-weight: 800;">
            <td style="padding: 7px 10px; border: 1px solid #cbd5e1; color: #166534; font-size: 12px;">NET BALANCE PAYABLE:</td>
            <td style="padding: 7px 10px; border: 1px solid #cbd5e1; text-align: right; color: #166534; font-size: 12.5px; font-family: monospace;">${formatINR(netBalanceDue)}</td>
          </tr>
        ` : ''}
      </tbody>
    </table>

    <!-- Escrow Bank Account Remittance Instructions -->
    <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 10px 14px; margin-bottom: 16px; font-size: 10px;">
      <div style="font-weight: 800; font-size: 10.5px; color: #0f172a; text-transform: uppercase; margin-bottom: 4px;">
        MahaRERA Designated Escrow Bank Account for Remittance:
      </div>
      <div style="display: flex; justify-content: space-between; flex-wrap: wrap; gap: 10px; color: #334155;">
        <div><strong>Beneficiary:</strong> ${options.company?.legalName || options.company?.name || 'Kings Builders & Developers'}</div>
        <div><strong>Bank Name:</strong> ${options.company?.bankName || 'HDFC Bank Ltd.'}</div>
        <div><strong>Account No:</strong> <span style="font-family: monospace; font-weight: 700;">${options.company?.bankAccountNo || '50200012345678'}</span></div>
        <div><strong>IFSC Code:</strong> <span style="font-family: monospace; font-weight: 700;">${options.company?.bankIfsc || 'HDFC0000060'}</span></div>
        <div><strong>Branch:</strong> ${options.company?.bankBranch || 'BKC, Mumbai'}</div>
      </div>
    </div>

    <!-- Signatures -->
    <div style="display: flex; justify-content: space-between; align-items: flex-end; margin-top: 30px;">
      <div style="font-size: 9.5px; color: #64748b;">
        <div>* Cheque/DD should be drawn in favour of the beneficiary name mentioned above.</div>
        <div>* Delayed payment attracts statutory interest as per MahaRERA rules.</div>
      </div>
      <div style="text-align: center; width: 220px;">
        <div style="border-bottom: 1px dashed #0f172a; margin-bottom: 4px;"></div>
        <div style="font-weight: 800; font-size: 10.5px; color: #0f172a; text-transform: uppercase;">
          For ${options.company?.legalName || options.company?.name || 'Kings Builders & Developers'}
        </div>
        <div style="font-size: 9.5px; color: #64748b;">Authorized Signatory</div>
      </div>
    </div>
  `;
}

/**
 * ═════════════════════════════════════════════════════════════════════════
 * 5. COST SHEET QUOTATION HTML GENERATOR (A4 ALIGNED)
 * ═════════════════════════════════════════════════════════════════════════
 */
export function generateCostSheetPrintHtml(options: {
  costSheet: any;
  company?: RealtyCompanyDetails | null;
  site?: { id?: number; name?: string | null; logoUrl?: string | null } | null;
  projectSettings?: { reraNo?: string | null; bankDetailsText?: string | null; logoUrl?: string | null } | null;
  projectLogoUrl?: string | null;
}): string {
  const cs = options.costSheet || {};
  const lines = typeof cs.lines === 'string' ? (() => { try { return JSON.parse(cs.lines); } catch { return {}; } })() : (cs.lines || {});
  const totals = typeof cs.totals === 'string' ? (() => { try { return JSON.parse(cs.totals); } catch { return {}; } })() : (cs.totals || {});

  const effCompany = resolveEffectiveCompany({
    ...(options.company || {}),
    reraNo: options.projectSettings?.reraNo || options.company?.reraNo || undefined,
  });

  const headerHtml = buildStandardLetterheadHtml({
    title: 'OFFICIAL QUOTATION',
    subTitle: `Cost Sheet #${cs.id || ''}`,
    refNo: `CS-${String(cs.id || 0).padStart(4, '0')}`,
    date: cs.createdAt ? new Date(cs.createdAt).toLocaleDateString('en-IN') : undefined,
    company: effCompany,
    siteName: options.site?.name || undefined,
    siteId: options.site?.id ?? cs.unit?.siteId,
    projectLogoUrl: options.projectLogoUrl ?? options.projectSettings?.logoUrl ?? options.site?.logoUrl,
  });

  const unit = cs.unit || {};
  const lead = cs.lead || {};
  const carpetArea = Number(lines.carpetArea ?? parseFloat(unit.carpetArea || '0') ?? 0);
  const baseRate = Number(lines.baseRate ?? parseFloat(cs.rate || '0') ?? 0);
  const basicCost = Number(lines.basicCost ?? totals.basicCost ?? 0);
  const floorRiseAmt = Number(lines.floorRiseAmt ?? totals.floorRiseAmt ?? 0);
  const plcAmt = Number(lines.plcAmt ?? totals.plcAmt ?? 0);
  const discountAmt = Number(lines.discountAmt ?? totals.discountAmt ?? 0);
  const netAgreementValue = Number(lines.netAgreementValue ?? totals.netAgreementValue ?? 0);

  const gstPct = Number(lines.gstPct ?? 5.0);
  const gstAmt = Number(lines.gstAmt ?? 0);
  const stampDutyPct = Number(lines.stampDutyPct ?? 6.0);
  const stampDutyAmt = Number(lines.stampDutyAmt ?? 0);
  const metroCessPct = Number(lines.metroCessPct ?? 1.0);
  const metroCessAmt = Number(lines.metroCessAmt ?? 0);
  const registrationPct = Number(lines.registrationPct ?? 1.0);
  const registrationAmt = Number(lines.registrationAmt ?? 0);
  const statutoryTaxesTotal = Number(lines.statutoryTaxesTotal ?? totals.statutoryTaxesTotal ?? 0);

  const parkingCharges = Number(lines.parkingCharges ?? totals.parkingCharges ?? 0);
  const otherChargesBreakdown: any[] = Array.isArray(lines.otherChargesBreakdown) ? lines.otherChargesBreakdown : [];
  const grandTotalInclGst = Number(lines.grandTotalInclGst ?? totals.grandTotalInclGst ?? 0);

  const validTillStr = cs.validTill
    ? new Date(cs.validTill).toLocaleDateString('en-IN')
    : '15 Days';

  const bankText =
    options.projectSettings?.bankDetailsText ||
    (effCompany.bankAccountNo
      ? `${effCompany.legalName || effCompany.name} - ${effCompany.bankName || 'HDFC Bank'} A/C: ${effCompany.bankAccountNo}, IFSC: ${effCompany.bankIfsc || 'N/A'}, Branch: ${effCompany.bankBranch || 'N/A'}`
      : 'Kings Real Estate LLP - HDFC Bank A/C: 50200084729104, IFSC: HDFC0000128, Branch: Worli Mumbai');

  return `
    ${headerHtml}

    <!-- Unit & Prospect Summary -->
    <div style="display: flex; justify-content: space-between; gap: 16px; border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px 14px; background-color: #f8fafc; margin-bottom: 16px;">
      <div style="flex: 1;">
        <div style="font-size: 9.5px; font-weight: 700; color: #64748b; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 3px;">Property Details</div>
        <div style="font-family: monospace; font-size: 13.5px; font-weight: 800; color: #0f172a;">Unit No: ${unit.unitNo || 'N/A'}</div>
        <div style="font-size: 10.5px; color: #334155; margin-top: 2px;">
          Type: ${unit.unitType?.name || 'Standard'} (Floor ${unit.floor?.levelNo ?? 0})
        </div>
        <div style="font-family: monospace; font-size: 10.5px; color: #1e293b; margin-top: 2px;">
          Carpet Area: ${carpetArea.toFixed(0)} sq ft
        </div>
      </div>
      <div style="flex: 1; border-left: 1px solid #e2e8f0; padding-left: 16px;">
        <div style="font-size: 9.5px; font-weight: 700; color: #64748b; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 3px;">Client &amp; Quotation Term</div>
        <div style="font-size: 12.5px; font-weight: 700; color: #0f172a;">${lead.name || 'Prospective Homebuyer'}</div>
        <div style="font-size: 10.5px; color: #334155; margin-top: 2px;">Mobile: ${lead.mobile || 'N/A'}</div>
        <div style="font-family: monospace; font-size: 10px; color: #b45309; margin-top: 2px; font-weight: 600;">
          Valid Till: ${validTillStr}
        </div>
      </div>
    </div>

    <!-- Section I: Agreement Value -->
    <div style="margin-bottom: 14px;">
      <div style="font-weight: 800; font-size: 10.5px; color: #1e293b; text-transform: uppercase; letter-spacing: 0.4px; margin-bottom: 5px;">
        I. Agreement Value &amp; Components
      </div>
      <table style="width: 100%; border-collapse: collapse;">
        <thead>
          <tr style="background-color: #f1f5f9;">
            <th style="padding: 6px 8px; border: 1px solid #cbd5e1; text-align: left; width: 44%;">Component</th>
            <th style="padding: 6px 8px; border: 1px solid #cbd5e1; text-align: right; width: 32%;">Calculation Basis</th>
            <th style="padding: 6px 8px; border: 1px solid #cbd5e1; text-align: right; width: 24%;">Amount (₹)</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">Base Carpet Cost</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1; text-align: right; font-family: monospace; color: #475569;">
              ${carpetArea.toLocaleString('en-IN')} sqft @ ₹${baseRate.toLocaleString('en-IN')}
            </td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1; text-align: right; font-family: monospace; font-weight: 700;">
              ${formatINR(basicCost)}
            </td>
          </tr>
          ${floorRiseAmt > 0 ? `
            <tr>
              <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">Floor Rise Escalation</td>
              <td style="padding: 5px 8px; border: 1px solid #cbd5e1; text-align: right; font-family: monospace; color: #475569;">
                ${lines.floorRiseApplicableFloors ?? 0} floors @ +₹${Number(lines.floorRiseRate ?? 0).toLocaleString('en-IN')}
              </td>
              <td style="padding: 5px 8px; border: 1px solid #cbd5e1; text-align: right; font-family: monospace; font-weight: 700; color: #1d4ed8;">
                +${formatINR(floorRiseAmt)}
              </td>
            </tr>
          ` : ''}
          ${plcAmt > 0 ? `
            <tr>
              <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">Preferential Location Charge (PLC)</td>
              <td style="padding: 5px 8px; border: 1px solid #cbd5e1; text-align: right; font-family: monospace; color: #475569;">Prime Location / View</td>
              <td style="padding: 5px 8px; border: 1px solid #cbd5e1; text-align: right; font-family: monospace; font-weight: 700;">
                +${formatINR(plcAmt)}
              </td>
            </tr>
          ` : ''}
          ${discountAmt > 0 ? `
            <tr style="background-color: #fffbeb;">
              <td style="padding: 5px 8px; border: 1px solid #cbd5e1; font-weight: 700; color: #92400e;">Special Discount (${lines.discountPct ?? 0}%)</td>
              <td style="padding: 5px 8px; border: 1px solid #cbd5e1; text-align: right; color: #b45309;">Concession</td>
              <td style="padding: 5px 8px; border: 1px solid #cbd5e1; text-align: right; font-family: monospace; font-weight: 700; color: #b45309;">
                -${formatINR(discountAmt)}
              </td>
            </tr>
          ` : ''}
          <tr style="background-color: #f1f5f9; font-weight: 800;">
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1; text-transform: uppercase; color: #0f172a;">Net Agreement Value (A)</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;"></td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1; text-align: right; font-family: monospace; font-size: 11.5px; color: #0f172a;">
              ${formatINR(netAgreementValue)}
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Section II: Statutory Taxes -->
    <div style="margin-bottom: 14px;">
      <div style="font-weight: 800; font-size: 10.5px; color: #1e293b; text-transform: uppercase; letter-spacing: 0.4px; margin-bottom: 5px;">
        II. Statutory Taxes &amp; Registration (Government Levies)
      </div>
      <table style="width: 100%; border-collapse: collapse;">
        <thead>
          <tr style="background-color: #f1f5f9;">
            <th style="padding: 6px 8px; border: 1px solid #cbd5e1; text-align: left; width: 44%;">Levy</th>
            <th style="padding: 6px 8px; border: 1px solid #cbd5e1; text-align: right; width: 32%;">Applicable Rate</th>
            <th style="padding: 6px 8px; border: 1px solid #cbd5e1; text-align: right; width: 24%;">Amount (₹)</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">GST on Under-Construction Property</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1; text-align: right; font-family: monospace; color: #475569;">${gstPct}% on Net Agreement</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1; text-align: right; font-family: monospace; font-weight: 700;">${formatINR(gstAmt)}</td>
          </tr>
          <tr>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">Stamp Duty (Govt of Maharashtra)</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1; text-align: right; font-family: monospace; color: #475569;">${stampDutyPct}% on Net Agreement</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1; text-align: right; font-family: monospace; font-weight: 700;">${formatINR(stampDutyAmt)}</td>
          </tr>
          <tr>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">Metro Cess</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1; text-align: right; font-family: monospace; color: #475569;">${metroCessPct}% on Net Agreement</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1; text-align: right; font-family: monospace; font-weight: 700;">${formatINR(metroCessAmt)}</td>
          </tr>
          <tr>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">Registration Charges</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1; text-align: right; font-family: monospace; color: #475569;">${registrationPct}% capped at ₹30,000</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1; text-align: right; font-family: monospace; font-weight: 700;">${formatINR(registrationAmt)}</td>
          </tr>
          <tr style="background-color: #f1f5f9; font-weight: 800;">
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1; text-transform: uppercase; color: #0f172a;">Total Statutory Levies (B)</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;"></td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1; text-align: right; font-family: monospace; font-size: 11.5px; color: #0f172a;">
              ${formatINR(statutoryTaxesTotal)}
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    ${(parkingCharges > 0 || otherChargesBreakdown.length > 0) ? `
      <!-- Section III: Parking & Extra Charges -->
      <div style="margin-bottom: 14px;">
        <div style="font-weight: 800; font-size: 10.5px; color: #1e293b; text-transform: uppercase; letter-spacing: 0.4px; margin-bottom: 5px;">
          III. Parking &amp; Additional Society / Development Charges
        </div>
        <table style="width: 100%; border-collapse: collapse;">
          <thead>
            <tr style="background-color: #f1f5f9;">
              <th style="padding: 6px 8px; border: 1px solid #cbd5e1; text-align: left; width: 44%;">Charge Head</th>
              <th style="padding: 6px 8px; border: 1px solid #cbd5e1; text-align: right; width: 32%;">GST</th>
              <th style="padding: 6px 8px; border: 1px solid #cbd5e1; text-align: right; width: 24%;">Total (₹)</th>
            </tr>
          </thead>
          <tbody>
            ${parkingCharges > 0 ? `
              <tr>
                <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">Covered / Stilt Car Parking</td>
                <td style="padding: 5px 8px; border: 1px solid #cbd5e1; text-align: right; font-family: monospace; color: #475569;">Included</td>
                <td style="padding: 5px 8px; border: 1px solid #cbd5e1; text-align: right; font-family: monospace; font-weight: 700;">${formatINR(parkingCharges)}</td>
              </tr>
            ` : ''}
            ${otherChargesBreakdown.map((ch: any) => `
              <tr>
                <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">${ch.name}</td>
                <td style="padding: 5px 8px; border: 1px solid #cbd5e1; text-align: right; font-family: monospace; color: #475569;">
                  ${ch.gstAmount > 0 ? `${formatINR(ch.gstAmount)} (${ch.gstRate}%)` : 'Exempt'}
                </td>
                <td style="padding: 5px 8px; border: 1px solid #cbd5e1; text-align: right; font-family: monospace; font-weight: 700;">
                  ${formatINR(ch.totalAmount ?? ch.baseAmount ?? 0)}
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    ` : ''}

    <!-- Grand All-Inclusive Total -->
    <div style="display: flex; justify-content: space-between; align-items: center; background-color: #ecfdf5; border: 2px solid #10b981; border-radius: 8px; padding: 12px 16px; margin-bottom: 16px;">
      <div>
        <div style="font-size: 10.5px; font-weight: 800; color: #064e3b; text-transform: uppercase; letter-spacing: 0.4px;">
          Grand All-Inclusive Total (A + B + Extra Charges)
        </div>
        <div style="font-size: 9.5px; color: #047857; margin-top: 2px;">
          Includes Agreement Value, GST, Stamp Duty, Metro Cess, Registration, and Society Charges.
        </div>
      </div>
      <div style="font-family: monospace; font-size: 18px; font-weight: 800; color: #065f46; flex-shrink: 0; margin-left: 16px;">
        ${formatINR(grandTotalInclGst)}
      </div>
    </div>

    <!-- Bank Details & Terms -->
    <div style="border-top: 1px solid #cbd5e1; padding-top: 10px; font-size: 10px; color: #475569;">
      <div style="font-weight: 700; color: #1e293b; margin-bottom: 2px;">Bank Account Details for Cheques / RTGS / NEFT:</div>
      <div style="font-family: monospace; color: #0f172a; margin-bottom: 6px;">${bankText}</div>
      <div style="font-size: 9px; color: #64748b; line-height: 1.4;">
        * This cost sheet is an estimate and quotation. Final prices, statutory taxes, and charges are subject to the formal Agreement for Sale.
        TDS u/s 194-IA (1%) to be deducted by the buyer and deposited with the Income Tax Department.
      </div>
    </div>
  `;
}

/**
 * ═════════════════════════════════════════════════════════════════════════
 * ISOLATED PURE IFRAME PRINT ENGINE
 * Guarantees that only the clean A4 document is printed (no app UI, no backdrop)
 * ═════════════════════════════════════════════════════════════════════════
 */
export function printHtmlDocument(title: string, bodyHtml: string) {
  // Remove any previously orphaned print iframes
  const existingIframe = document.getElementById('nexbuild-isolated-print-frame');
  if (existingIframe) {
    existingIframe.remove();
  }

  const iframe = document.createElement('iframe');
  iframe.id = 'nexbuild-isolated-print-frame';
  iframe.style.position = 'fixed';
  iframe.style.top = '-10000px';
  iframe.style.left = '-10000px';
  iframe.style.width = '210mm';
  iframe.style.height = '297mm';
  iframe.style.border = 'none';
  iframe.style.zIndex = '-9999';
  document.body.appendChild(iframe);

  const fullHtml = `
    <!DOCTYPE html>
    <html lang="en">
      <head>
        <meta charset="utf-8" />
        <title>${title}</title>
        <style>
          @page {
            size: A4 portrait;
            margin: 0;
          }
          * {
            box-sizing: border-box;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          html {
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
          }
          body {
            background: #ffffff !important;
            color: #0f172a !important;
            margin: 0 !important;
            padding: 8mm 10mm !important;
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
            font-size: 11.5px;
            line-height: 1.45;
          }
          table {
            width: 100%;
            border-collapse: collapse;
          }
          th, td {
            border: 1px solid #cbd5e1;
            padding: 5px 8px;
            font-size: 10.5px;
          }
          th {
            background-color: #f8fafc;
            font-weight: 700;
            text-align: left;
            color: #1e293b;
          }
          p {
            margin: 0 0 6px 0;
          }
          .receipt-a4-sheet {
            display: flex;
            flex-direction: column;
            gap: 14px;
          }
          @media print {
            .receipt-a4-sheet {
              height: 276mm;
              justify-content: space-between;
              gap: 8mm;
            }
            .receipt-copy {
              flex: 1;
            }
          }
        </style>
      </head>
      <body>
        ${bodyHtml}
      </body>
    </html>
  `;

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.write(fullHtml);
      printWindow.document.close();
      printWindow.focus();
      setTimeout(() => {
        printWindow.print();
        printWindow.close();
      }, 500);
    }
    return;
  }

  doc.open();
  doc.write(fullHtml);
  doc.close();

  setTimeout(() => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } catch (e) {
      console.error('Error invoking print dialog:', e);
    } finally {
      setTimeout(() => {
        iframe.remove();
      }, 2000);
    }
  }, 350);
}
