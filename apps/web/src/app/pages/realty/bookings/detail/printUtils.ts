/**
 * Robust Enterprise Print Utilities for Realty Bookings
 * Produces crisp, publication-grade A4 printable documents with:
 * - High-resolution Company Logo & official letterhead
 * - Full corporate details (CIN, GSTIN, PAN, Address, MahaRERA)
 * - Complete booking, applicant, unit, financial & milestone breakdown
 * - Isolated iframe rendering to ensure zero stylesheet conflicts and 100% reliable printing
 */

import { getProjectLogo, getProjectDetails, formatDateDDMMYYYY } from "../../_shared/realtyPrintUtils";

export interface PrintBookingData {
  booking: any;
  company?: any;
  tenant?: any;
  site?: any;
  projectLogoUrl?: string | null;
  applicants?: any[];
  schedule?: any[];
  parkings?: any[];
  charges?: any[];
  kpis?: any;
}

/**
 * Gold Crown Architectural Emblem SVG for fallback when no custom image logo is uploaded
 */
export const KINGS_EMBLEM_SVG = `
<svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" style="width: 44px; height: 44px; flex-shrink: 0;">
  <defs>
    <linearGradient id="pGold" x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#f59e0b" />
      <stop offset="50%" stop-color="#d97706" />
      <stop offset="100%" stop-color="#92400e" />
    </linearGradient>
    <linearGradient id="pShine" x1="16" y1="4" x2="16" y2="24" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#fef3c7" />
      <stop offset="60%" stop-color="#fbbf24" />
      <stop offset="100%" stop-color="#d97706" />
    </linearGradient>
  </defs>
  <path d="M16 4.5L21.5 12.5L28.5 7.5L25.5 22.5C25.5 23.33 24.83 24 24 24H8C7.17 24 6.5 23.33 6.5 22.5L3.5 7.5L10.5 12.5L16 4.5Z" fill="url(#pGold)" stroke="#b45309" stroke-width="0.75" stroke-linejoin="round" />
  <path d="M16 7.5L19.5 13L24 9.5L22 21H10L8 9.5L12.5 13L16 7.5Z" fill="url(#pShine)" fill-opacity="0.85" />
  <rect x="7" y="24" width="18" height="3.5" rx="1" fill="#78350f" />
  <circle cx="16" cy="4.5" r="1.5" fill="#fef3c7" stroke="#b45309" stroke-width="0.5" />
  <circle cx="3.5" cy="7.5" r="1.2" fill="#fef3c7" stroke="#b45309" stroke-width="0.5" />
  <circle cx="28.5" cy="7.5" r="1.2" fill="#fef3c7" stroke="#b45309" stroke-width="0.5" />
</svg>
`;

/**
 * Format currency in Indian Rupees notation
 */
export function formatINR(val: number | string | null | undefined): string {
  const num = typeof val === 'number' ? val : parseFloat(val || '0') || 0;
  return '₹' + num.toLocaleString('en-IN', { maximumFractionDigits: 0 });
}

/**
 * Retrieve the active selected company from global storage
 */
export function getSelectedCompanyDetails(): any | null {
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
 * Resolve project-specific logo URL ONLY (never falls back to company or default logos)
 */
export function resolveCompanyLogo(data: PrintBookingData): string | null {
  const siteId = data.site?.id ?? data.booking?.siteId ?? data.booking?.unit?.siteId ?? null;
  const explicitLogo =
    data.projectLogoUrl ||
    data.site?.logoUrl ||
    data.booking?.site?.logoUrl ||
    null;
  return getProjectLogo(siteId, explicitLogo);
}

/**
 * Builds official corporate letterhead HTML
 */
export function buildLetterheadHtml(
  data: PrintBookingData,
  docTitle: string,
  docSubTitle?: string
): string {
  const selectedComp = getSelectedCompanyDetails();
  const siteId = data.site?.id ?? data.booking?.siteId ?? data.booking?.unit?.siteId ?? null;
  const projectDetails = getProjectDetails(siteId);
  const effCompany = {
    ...(data.company || {}),
    ...(selectedComp?.id ? selectedComp : {}),
    ...(projectDetails || {}),
  };
  const logoUrl = resolveCompanyLogo(data);
  const companyName = effCompany?.legalName || effCompany?.name || data.site?.name || data.tenant?.name || 'Kings Builders & Developers';
  const siteName = data.site?.name || data.booking?.unit?.site?.name || (projectDetails as any)?.siteName || 'Kings Heights';
  const cin = effCompany?.cin || 'U45200MH2012PTC234567';
  const gstin = effCompany?.gstin || '27AABCK1234F1Z5';
  const pan = effCompany?.pan || 'AABCK1234F';
  const address = effCompany?.address || 'Kings Corporate Park, BKC Bandra East, Mumbai - 400051';
  const phone = effCompany?.phone || '+91 22 6123 4567';
  const email = effCompany?.email || 'sales@kingsbuilders.com';
  const bookingNo = data.booking?.bookingNo || `BK-${data.booking?.id || '0001'}`;
  const currentDate = formatDateDDMMYYYY();

  const logoHtml = logoUrl
    ? `<img src="${logoUrl}" alt="${siteName}" style="max-height: 52px; max-width: 180px; object-fit: contain; margin-bottom: 4px;" />`
    : '';

  return `
    <div style="border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 16px;">
      <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 16px;">
        <div style="flex: 1;">
          <div style="margin-bottom: 4px;">
            ${logoHtml}
          </div>
          <div style="font-weight: 800; font-size: 14px; color: #0f172a; text-transform: uppercase; letter-spacing: 0.5px;">
            ${companyName}
          </div>
          <div style="font-size: 10px; color: #475569; margin-top: 2px; line-height: 1.4;">
            ${address}
          </div>
          <div style="font-size: 10px; color: #64748b; margin-top: 1px;">
            <strong>Phone:</strong> ${phone} &nbsp;|&nbsp; <strong>Email:</strong> ${email}
          </div>
          <div style="font-size: 9.5px; color: #64748b; margin-top: 2px; font-family: monospace;">
            <strong>CIN:</strong> ${cin} &nbsp;|&nbsp; <strong>GSTIN:</strong> ${gstin} &nbsp;|&nbsp; <strong>PAN:</strong> ${pan}
          </div>
        </div>

        <div style="text-align: right; flex-shrink: 0;">
          <div style="display: inline-block; background-color: #0f172a; color: #ffffff; padding: 5px 12px; border-radius: 4px; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; font-family: monospace;">
            ${docTitle}
          </div>
          ${docSubTitle ? `<div style="font-size: 11.5px; color: #64748b; margin-top: 4px; font-weight: 500;">${docSubTitle}</div>` : ''}
          <div style="font-size: 12px; color: #334155; margin-top: 5px; font-family: monospace;">
            <strong>Ref No:</strong> ${bookingNo}
          </div>
          <div style="font-size: 12px; color: #334155; font-family: monospace; margin-top: 2px;">
            <strong>Date:</strong> ${currentDate}
          </div>
          <div style="font-size: 11.5px; color: #b45309; font-weight: 700; margin-top: 3px;">
            Project: ${siteName}
          </div>
        </div>
      </div>
    </div>
  `;
}

function getApplicantName(app: any, fallback = 'Valued Purchaser'): string {
  if (!app) return fallback;
  if (app.fullName) return app.fullName;
  const parts = [app.title, app.firstName, app.middleName, app.lastName].filter(Boolean);
  return parts.length > 0 ? parts.join(' ') : fallback;
}

function getEffectivePaidAmount(data: PrintBookingData, schedule: any[]): number {
  const booking = data.booking || {};
  const bookingAmt = parseFloat(booking.bookingAmount || '0') || 0;
  if (bookingAmt > 0) return bookingAmt;
  const kpisReceived = Number(data.kpis?.totalReceived || 0) || 0;
  if (kpisReceived > 0) return kpisReceived;
  return schedule.reduce((sum: number, s: any) => sum + (parseFloat(s.paidAmount || '0') || 0), 0);
}

/**
 * Generate Official Allotment Letter HTML
 */
export function generateAllotmentLetterHtml(data: PrintBookingData): string {
  const headerHtml = buildLetterheadHtml(data, 'OFFICIAL ALLOTMENT LETTER', 'Provision of Residential Unit');
  const booking = data.booking || {};
  const applicants = data.applicants || [];
  const primaryApp = applicants.find((a: any) => a.type === 'primary') || applicants[0] || {};
  const coApplicants = applicants.filter((a: any) => a.type && a.type !== 'primary');
  const unit = booking.unit || {};
  const site = data.site || unit.site || {};
  const schedule = data.schedule || [];

  const agreementValue = parseFloat(booking.agreementValue || '0') || 0;
  const gstAmount = parseFloat(booking.grandTotalInclGst || '0') - agreementValue;
  const grandTotal = parseFloat(booking.grandTotalInclGst || '0') || agreementValue;
  const bookingAmount = getEffectivePaidAmount(data, schedule);
  const balancePayable = Math.max(0, grandTotal - bookingAmount);
  const primaryName = getApplicantName(primaryApp, 'Valued Purchaser');
  const primaryAddress = primaryApp.correspondenceAddress || primaryApp.permanentAddress || primaryApp.address;
  const floorLevel = unit.floor?.levelNo ?? unit.floor?.floorNo;
  const carpetArea = unit.carpetArea || unit.carpetAreaSqft || '0';

  return `
    ${headerHtml}

    <!-- Addressee Box -->
    <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 10px 14px; margin-bottom: 14px; font-size: 11px;">
      <div style="font-size: 10px; color: #64748b; text-transform: uppercase; font-weight: 700; margin-bottom: 2px;">To,</div>
      <div style="font-weight: 800; font-size: 12.5px; color: #0f172a;">${primaryName}</div>
      ${primaryAddress ? `<div style="color: #475569; margin-top: 2px;">${primaryAddress}</div>` : ''}
      <div style="color: #475569; margin-top: 2px;">
        <strong>Phone:</strong> ${primaryApp.mobile || primaryApp.phone || 'N/A'} &nbsp;|&nbsp; <strong>Email:</strong> ${primaryApp.email || 'N/A'}
      </div>
      <div style="color: #64748b; font-family: monospace; font-size: 10px; margin-top: 1px;">
        <strong>PAN:</strong> ${primaryApp.pan || primaryApp.panNo || 'N/A'} &nbsp;|&nbsp; <strong>Aadhaar:</strong> ${primaryApp.aadhaarMasked || 'XXXX-XXXX-****'}
      </div>
      ${coApplicants.length > 0 ? `
        <div style="margin-top: 6px; padding-top: 6px; border-top: 1px dashed #cbd5e1; color: #334155;">
          <strong>Co-Applicant(s):</strong> ${coApplicants.map((c: any) => `${getApplicantName(c)} (${c.relationship || 'Co-Owner'})`).join(', ')}
        </div>
      ` : ''}
    </div>

    <!-- Subject -->
    <div style="font-weight: 800; font-size: 11.5px; color: #0f172a; margin-bottom: 12px; text-decoration: underline; line-height: 1.4;">
      SUBJECT: PROVISIONAL ALLOTMENT OF RESIDENTIAL UNIT NO. ${unit.unitNo || 'N/A'} IN "${site.name || 'Our Project'}"
    </div>

    <!-- Letter Body -->
    <p style="margin-bottom: 10px; text-align: justify;">
      Dear Sir / Madam,
    </p>
    <p style="margin-bottom: 10px; text-align: justify;">
      We have the pleasure of acknowledging receipt of your application along with the initial token booking consideration of <strong>${formatINR(bookingAmount)}</strong>. We are pleased to formally allot in your favour the residential unit detailed herein below, subject to the standard terms, statutory approvals, and timely execution of the registered Agreement for Sale.
    </p>

    <!-- Unit Specifications Table -->
    <table style="width: 100%; border-collapse: collapse; margin-bottom: 14px;">
      <thead>
        <tr style="background-color: #f1f5f9;">
          <th colspan="4" style="padding: 6px 10px; border: 1px solid #cbd5e1; font-size: 10.5px; text-transform: uppercase; color: #1e293b; font-weight: 800; text-align: left;">
            SCHEDULE - A: ALLOTTED UNIT SPECIFICATIONS
          </th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td style="padding: 6px 10px; border: 1px solid #cbd5e1; font-weight: 600; width: 25%; background-color: #f8fafc;">Unit / Flat No:</td>
          <td style="padding: 6px 10px; border: 1px solid #cbd5e1; width: 25%; font-weight: 700; color: #0f172a;">${unit.unitNo || 'N/A'}</td>
          <td style="padding: 6px 10px; border: 1px solid #cbd5e1; font-weight: 600; width: 25%; background-color: #f8fafc;">Floor / Wing:</td>
          <td style="padding: 6px 10px; border: 1px solid #cbd5e1; width: 25%;">${floorLevel !== undefined && floorLevel !== null ? `Floor ${floorLevel}` : 'Standard Floor'}</td>
        </tr>
        <tr>
          <td style="padding: 6px 10px; border: 1px solid #cbd5e1; font-weight: 600; background-color: #f8fafc;">Unit Type / Config:</td>
          <td style="padding: 6px 10px; border: 1px solid #cbd5e1;">${unit.unitType?.name || unit.type || 'Residential Apartment'}</td>
          <td style="padding: 6px 10px; border: 1px solid #cbd5e1; font-weight: 600; background-color: #f8fafc;">Carpet Area (RERA):</td>
          <td style="padding: 6px 10px; border: 1px solid #cbd5e1; font-weight: 700;">${carpetArea} Sq. Ft.</td>
        </tr>
        <tr>
          <td style="padding: 6px 10px; border: 1px solid #cbd5e1; font-weight: 600; background-color: #f8fafc;">Allocated Parking:</td>
          <td style="padding: 6px 10px; border: 1px solid #cbd5e1;" colspan="3">
            ${(data.parkings && data.parkings.length > 0)
              ? data.parkings.map((p: any) => `Slot #${p.slotNo} (${p.type || 'Covered'})`).join(', ')
              : 'Standard Covered Stilt Parking (Subject to Allotment)'}
          </td>
        </tr>
      </tbody>
    </table>

    <!-- Commercial Consideration Table -->
    <table style="width: 100%; border-collapse: collapse; margin-bottom: 14px;">
      <thead>
        <tr style="background-color: #f1f5f9;">
          <th colspan="2" style="padding: 6px 10px; border: 1px solid #cbd5e1; font-size: 10.5px; text-transform: uppercase; color: #1e293b; font-weight: 800; text-align: left;">
            SCHEDULE - B: TOTAL FINANCIAL CONSIDERATION
          </th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td style="padding: 5px 10px; border: 1px solid #cbd5e1; width: 65%;">Agreed Base Unit Consideration (Agreement Value):</td>
          <td style="padding: 5px 10px; border: 1px solid #cbd5e1; text-align: right; font-weight: 700; width: 35%; font-family: monospace;">${formatINR(agreementValue)}</td>
        </tr>
        <tr>
          <td style="padding: 5px 10px; border: 1px solid #cbd5e1;">Applicable GST (Goods & Services Tax):</td>
          <td style="padding: 5px 10px; border: 1px solid #cbd5e1; text-align: right; font-weight: 600; font-family: monospace;">${formatINR(gstAmount > 0 ? gstAmount : 0)}</td>
        </tr>
        <tr style="background-color: #f8fafc; font-weight: 800;">
          <td style="padding: 6px 10px; border: 1px solid #cbd5e1; color: #0f172a;">Total Allotment Consideration (Incl. GST):</td>
          <td style="padding: 6px 10px; border: 1px solid #cbd5e1; text-align: right; color: #0f172a; font-size: 12px; font-family: monospace;">${formatINR(grandTotal)}</td>
        </tr>
        <tr>
          <td style="padding: 5px 10px; border: 1px solid #cbd5e1; color: #15803d; font-weight: 600;">Less: Earnest Money / Booking Token Received:</td>
          <td style="padding: 5px 10px; border: 1px solid #cbd5e1; text-align: right; color: #15803d; font-weight: 700; font-family: monospace;">- ${formatINR(bookingAmount)}</td>
        </tr>
        <tr style="background-color: #f0fdf4; font-weight: 800;">
          <td style="padding: 6px 10px; border: 1px solid #cbd5e1; color: #166534;">Net Balance Payable as per Milestone Schedule:</td>
          <td style="padding: 6px 10px; border: 1px solid #cbd5e1; text-align: right; color: #166534; font-size: 12px; font-family: monospace;">${formatINR(balancePayable)}</td>
        </tr>
      </tbody>
    </table>

    <!-- Milestone Summary Preview -->
    ${schedule.length > 0 ? `
      <table style="width: 100%; border-collapse: collapse; margin-bottom: 14px; font-size: 10px;">
        <thead>
          <tr style="background-color: #f1f5f9;">
            <th style="padding: 5px 8px; border: 1px solid #cbd5e1; width: 40px; text-align: center;">#</th>
            <th style="padding: 5px 8px; border: 1px solid #cbd5e1;">Payment Milestone Stage</th>
            <th style="padding: 5px 8px; border: 1px solid #cbd5e1; width: 60px; text-align: center;">% Share</th>
            <th style="padding: 5px 8px; border: 1px solid #cbd5e1; width: 100px; text-align: right;">Amount (₹)</th>
            <th style="padding: 5px 8px; border: 1px solid #cbd5e1; width: 90px; text-align: center;">Due Trigger</th>
          </tr>
        </thead>
        <tbody>
          ${schedule.slice(0, 6).map((s: any, idx: number) => `
            <tr>
              <td style="padding: 4px 8px; border: 1px solid #cbd5e1; text-align: center; color: #64748b;">${idx + 1}</td>
              <td style="padding: 4px 8px; border: 1px solid #cbd5e1; font-weight: 600;">${s.name || `Stage ${idx + 1}`}</td>
              <td style="padding: 4px 8px; border: 1px solid #cbd5e1; text-align: center;">${s.pct || '0'}%</td>
              <td style="padding: 4px 8px; border: 1px solid #cbd5e1; text-align: right; font-family: monospace;">${formatINR(parseFloat(s.amount) + parseFloat(s.gstAmt || 0))}</td>
              <td style="padding: 4px 8px; border: 1px solid #cbd5e1; text-align: center; color: #64748b;">${s.dueDate ? new Date(s.dueDate).toLocaleDateString('en-IN') : 'On Slab Cast'}</td>
            </tr>
          `).join('')}
          ${schedule.length > 6 ? `
            <tr>
              <td colspan="5" style="padding: 4px 8px; border: 1px solid #cbd5e1; text-align: center; color: #64748b; font-style: italic;">
                + ${schedule.length - 6} additional milestones as detailed in the attached Cost Sheet & Milestone Schedule.
              </td>
            </tr>
          ` : ''}
        </tbody>
      </table>
    ` : ''}

    <!-- Terms & Conditions Bullet Points -->
    <div style="font-size: 9.5px; color: #475569; line-height: 1.45; margin-bottom: 18px; border: 1px solid #e2e8f0; border-radius: 4px; padding: 8px 12px; background-color: #fafafa;">
      <div style="font-weight: 700; color: #0f172a; margin-bottom: 3px; text-transform: uppercase;">Essential Allotment Conditions:</div>
      <ol style="margin: 0; padding-left: 14px;">
        <li>This provisional allotment is subject to realization of all instrument payments and compliance with Real Estate (Regulation and Development) Act (RERA).</li>
        <li>The Allottee(s) agree to execute the formal registered Agreement for Sale within 30 days from the date hereof.</li>
        <li>Stamp duty, registration charges, advocate fee, and incidental expenses shall be payable separately by the allottee prior to registration.</li>
        <li>Any delay in payment of milestone dues shall attract interest as prescribed under the applicable RERA guidelines.</li>
      </ol>
    </div>

    <!-- Signatures Block -->
    <div style="display: flex; justify-content: space-between; align-items: flex-end; margin-top: 26px; padding-top: 10px;">
      <div style="width: 40%; text-align: center;">
        <div style="border-top: 1px dashed #0f172a; margin-bottom: 4px; padding-top: 6px;"></div>
        <div style="font-weight: 700; font-size: 10.5px; color: #0f172a;">Confirmed &amp; Accepted by Purchaser(s)</div>
        <div style="font-size: 9.5px; color: #64748b;">Signature of Allottee / Co-Allottee</div>
      </div>

      <div style="width: 40%; text-align: center;">
        <div style="border-top: 1px dashed #0f172a; margin-bottom: 4px; padding-top: 6px;"></div>
        <div style="font-weight: 800; font-size: 10.5px; color: #0f172a; text-transform: uppercase;">
          For ${data.company?.legalName || data.company?.name || 'Kings Builders & Developers'}
        </div>
        <div style="font-size: 9.5px; color: #64748b;">Authorized Signatory &amp; Company Seal</div>
      </div>
    </div>
  `;
}

/**
 * Generate Official Cost Sheet & Payment Schedule HTML
 */
export function generateCostSheetHtml(data: PrintBookingData): string {
  const headerHtml = buildLetterheadHtml(data, 'COST SHEET & PAYMENT SCHEDULE', 'Official Pricing Quotation');
  const booking = data.booking || {};
  const applicants = data.applicants || [];
  const primaryApp = applicants.find((a: any) => a.type === 'primary') || applicants[0] || {};
  const unit = booking.unit || {};
  const site = data.site || unit.site || {};
  const schedule = data.schedule || [];
  const charges = data.charges || [];
  const parkings = data.parkings || [];

  const agreementValue = parseFloat(booking.agreementValue || '0') || 0;
  const grandTotal = parseFloat(booking.grandTotalInclGst || '0') || agreementValue;
  const gstTotal = grandTotal - agreementValue;
  const bookingAmount = getEffectivePaidAmount(data, schedule);
  const primaryName = getApplicantName(primaryApp, 'N/A');
  const carpetArea = unit.carpetArea || unit.carpetAreaSqft || '0';

  let totalScheduleBasic = 0;
  let totalScheduleGst = 0;
  let totalPaid = 0;

  schedule.forEach((s: any) => {
    totalScheduleBasic += parseFloat(s.amount || '0') || 0;
    totalScheduleGst += parseFloat(s.gstAmt || '0') || 0;
    totalPaid += parseFloat(s.paidAmount || '0') || 0;
  });

  return `
    ${headerHtml}

    <!-- Purchaser & Unit Header Box -->
    <table style="width: 100%; border-collapse: collapse; margin-bottom: 12px; font-size: 10.5px;">
      <tbody>
        <tr style="background-color: #f8fafc;">
          <td style="padding: 6px 10px; border: 1px solid #cbd5e1; width: 18%; font-weight: 700; color: #475569;">Purchaser:</td>
          <td style="padding: 6px 10px; border: 1px solid #cbd5e1; width: 32%; font-weight: 800; color: #0f172a;">${primaryName}</td>
          <td style="padding: 6px 10px; border: 1px solid #cbd5e1; width: 18%; font-weight: 700; color: #475569;">Project:</td>
          <td style="padding: 6px 10px; border: 1px solid #cbd5e1; width: 32%; font-weight: 700;">${site.name || 'Kings Heights'}</td>
        </tr>
        <tr>
          <td style="padding: 6px 10px; border: 1px solid #cbd5e1; font-weight: 700; color: #475569; background-color: #f8fafc;">Unit / Flat No:</td>
          <td style="padding: 6px 10px; border: 1px solid #cbd5e1; font-weight: 800; color: #0f172a;">${unit.unitNo || 'N/A'}</td>
          <td style="padding: 6px 10px; border: 1px solid #cbd5e1; font-weight: 700; color: #475569; background-color: #f8fafc;">Carpet Area:</td>
          <td style="padding: 6px 10px; border: 1px solid #cbd5e1; font-weight: 700;">${carpetArea} Sq. Ft.</td>
        </tr>
        <tr style="background-color: #f8fafc;">
          <td style="padding: 6px 10px; border: 1px solid #cbd5e1; font-weight: 700; color: #475569;">Payment Scheme:</td>
          <td style="padding: 6px 10px; border: 1px solid #cbd5e1; font-weight: 600;">${booking.scheme?.name || 'Construction Linked Plan (CLP)'}</td>
          <td style="padding: 6px 10px; border: 1px solid #cbd5e1; font-weight: 700; color: #475569;">Booking Token / Paid:</td>
          <td style="padding: 6px 10px; border: 1px solid #cbd5e1; font-weight: 700; color: #166534; font-family: monospace;">${formatINR(bookingAmount)} (Paid)</td>
        </tr>
      </tbody>
    </table>

    <!-- Commercial Breakdown Summary -->
    <table style="width: 100%; border-collapse: collapse; margin-bottom: 14px; font-size: 11px;">
      <thead>
        <tr style="background-color: #0f172a; color: #ffffff;">
          <th style="padding: 6px 10px; border: 1px solid #0f172a; text-align: left; font-size: 10.5px; text-transform: uppercase;">Commercial Cost Component</th>
          <th style="padding: 6px 10px; border: 1px solid #0f172a; text-align: right; width: 140px; font-size: 10.5px; text-transform: uppercase;">Amount (₹)</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td style="padding: 5px 10px; border: 1px solid #cbd5e1;">Base Flat Consideration (Carpet Area × Rate):</td>
          <td style="padding: 5px 10px; border: 1px solid #cbd5e1; text-align: right; font-family: monospace; font-weight: 600;">${formatINR(booking.baseRate ? parseFloat(booking.baseRate) * parseFloat(carpetArea || '0') : agreementValue * 0.9)}</td>
        </tr>
        ${charges.map((c: any) => `
          <tr>
            <td style="padding: 5px 10px; border: 1px solid #cbd5e1;">${c.name || 'Additional Development / Infrastructure Charge'}:</td>
            <td style="padding: 5px 10px; border: 1px solid #cbd5e1; text-align: right; font-family: monospace;">${formatINR(c.amount)}</td>
          </tr>
        `).join('')}
        ${parkings.map((p: any) => `
          <tr>
            <td style="padding: 5px 10px; border: 1px solid #cbd5e1;">Dedicated Parking (${p.type || 'Covered Slot'} #${p.slotNo}):</td>
            <td style="padding: 5px 10px; border: 1px solid #cbd5e1; text-align: right; font-family: monospace;">${formatINR(p.price || 0)}</td>
          </tr>
        `).join('')}
        <tr style="background-color: #f1f5f9; font-weight: 700;">
          <td style="padding: 6px 10px; border: 1px solid #cbd5e1; color: #0f172a;">Total Net Agreement Consideration:</td>
          <td style="padding: 6px 10px; border: 1px solid #cbd5e1; text-align: right; color: #0f172a; font-family: monospace;">${formatINR(agreementValue)}</td>
        </tr>
        <tr>
          <td style="padding: 5px 10px; border: 1px solid #cbd5e1; color: #475569;">Applicable Goods & Services Tax (GST):</td>
          <td style="padding: 5px 10px; border: 1px solid #cbd5e1; text-align: right; font-family: monospace; color: #475569;">${formatINR(gstTotal > 0 ? gstTotal : 0)}</td>
        </tr>
        <tr style="background-color: #0f172a; color: #ffffff; font-weight: 800;">
          <td style="padding: 7px 10px; border: 1px solid #0f172a; font-size: 11.5px;">GRAND TOTAL CONSIDERATION PAYABLE:</td>
          <td style="padding: 7px 10px; border: 1px solid #0f172a; text-align: right; font-size: 12px; font-family: monospace;">${formatINR(grandTotal)}</td>
        </tr>
      </tbody>
    </table>

    <!-- Milestone-wise Schedule Table -->
    <div style="font-weight: 800; font-size: 11px; text-transform: uppercase; color: #0f172a; margin-bottom: 6px;">
      MILESTONE PAYMENT SCHEDULE BREAKDOWN
    </div>
    <table style="width: 100%; border-collapse: collapse; margin-bottom: 14px; font-size: 10px;">
      <thead>
        <tr style="background-color: #f1f5f9; color: #1e293b;">
          <th style="padding: 6px 8px; border: 1px solid #cbd5e1; text-align: center; width: 30px;">#</th>
          <th style="padding: 6px 8px; border: 1px solid #cbd5e1; text-align: left;">Milestone Stage</th>
          <th style="padding: 6px 8px; border: 1px solid #cbd5e1; text-align: center; width: 50px;">%</th>
          <th style="padding: 6px 8px; border: 1px solid #cbd5e1; text-align: right; width: 85px;">Basic (₹)</th>
          <th style="padding: 6px 8px; border: 1px solid #cbd5e1; text-align: right; width: 70px;">GST (₹)</th>
          <th style="padding: 6px 8px; border: 1px solid #cbd5e1; text-align: right; width: 90px;">Total (₹)</th>
          <th style="padding: 6px 8px; border: 1px solid #cbd5e1; text-align: right; width: 85px;">Paid (₹)</th>
          <th style="padding: 6px 8px; border: 1px solid #cbd5e1; text-align: center; width: 70px;">Status</th>
        </tr>
      </thead>
      <tbody>
        ${schedule.map((s: any, idx: number) => {
          const basic = parseFloat(s.amount || '0') || 0;
          const gst = parseFloat(s.gstAmt || '0') || 0;
          const tot = basic + gst;
          const paid = parseFloat(s.paidAmount || '0') || 0;
          const isPaid = s.status === 'paid' || paid >= tot;
          return `
            <tr style="background-color: ${idx % 2 === 0 ? '#ffffff' : '#fcfcfc'};">
              <td style="padding: 4px 6px; border: 1px solid #cbd5e1; text-align: center; color: #64748b;">${idx + 1}</td>
              <td style="padding: 4px 6px; border: 1px solid #cbd5e1; font-weight: 600;">${s.name || `Stage ${idx + 1}`}</td>
              <td style="padding: 4px 6px; border: 1px solid #cbd5e1; text-align: center; font-weight: 600;">${s.pct || '0'}%</td>
              <td style="padding: 4px 6px; border: 1px solid #cbd5e1; text-align: right; font-family: monospace;">${formatINR(basic)}</td>
              <td style="padding: 4px 6px; border: 1px solid #cbd5e1; text-align: right; font-family: monospace;">${formatINR(gst)}</td>
              <td style="padding: 4px 6px; border: 1px solid #cbd5e1; text-align: right; font-family: monospace; font-weight: 700;">${formatINR(tot)}</td>
              <td style="padding: 4px 6px; border: 1px solid #cbd5e1; text-align: right; font-family: monospace; color: ${paid > 0 ? '#166534' : '#64748b'};">${formatINR(paid)}</td>
              <td style="padding: 4px 6px; border: 1px solid #cbd5e1; text-align: center; font-weight: 700; text-transform: uppercase; font-size: 8.5px; color: ${isPaid ? '#15803d' : s.status === 'demanded' ? '#b45309' : '#64748b'};">
                ${s.status || 'Pending'}
              </td>
            </tr>
          `;
        }).join('')}
        <tr style="background-color: #f1f5f9; font-weight: 800; font-size: 10.5px;">
          <td colspan="3" style="padding: 6px 8px; border: 1px solid #cbd5e1; text-align: center;">SCHEDULE TOTALS:</td>
          <td style="padding: 6px 8px; border: 1px solid #cbd5e1; text-align: right; font-family: monospace;">${formatINR(totalScheduleBasic)}</td>
          <td style="padding: 6px 8px; border: 1px solid #cbd5e1; text-align: right; font-family: monospace;">${formatINR(totalScheduleGst)}</td>
          <td style="padding: 6px 8px; border: 1px solid #cbd5e1; text-align: right; font-family: monospace; color: #0f172a;">${formatINR(totalScheduleBasic + totalScheduleGst)}</td>
          <td style="padding: 6px 8px; border: 1px solid #cbd5e1; text-align: right; font-family: monospace; color: #166534;">${formatINR(totalPaid)}</td>
          <td style="padding: 6px 8px; border: 1px solid #cbd5e1; text-align: center; color: #166534;">${Math.round(((totalPaid) / (grandTotal || 1)) * 100)}% Recd</td>
        </tr>
      </tbody>
    </table>

    <!-- Bank Account Details for Cheque / NEFT / RTGS -->
    <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 10px 14px; margin-bottom: 16px; font-size: 10px;">
      <div style="font-weight: 800; font-size: 10.5px; color: #0f172a; text-transform: uppercase; margin-bottom: 4px;">
        Banking Escrow Account Details for Payment remittance:
      </div>
      <div style="display: flex; justify-content: space-between; flex-wrap: wrap; gap: 10px; color: #334155;">
        <div><strong>Beneficiary:</strong> ${data.company?.legalName || data.company?.name || 'Kings Builders & Developers'}</div>
        <div><strong>Bank Name:</strong> ${data.company?.bankName || 'HDFC Bank Ltd.'}</div>
        <div><strong>Account No:</strong> <span style="font-family: monospace; font-weight: 700;">${data.company?.bankAccountNo || '50200012345678'}</span></div>
        <div><strong>IFSC Code:</strong> <span style="font-family: monospace; font-weight: 700;">${data.company?.bankIfsc || 'HDFC0000060'}</span></div>
        <div><strong>Branch:</strong> ${data.company?.bankBranch || 'BKC, Mumbai'}</div>
      </div>
    </div>

    <!-- Signatures Block -->
    <div style="display: flex; justify-content: space-between; align-items: flex-end; margin-top: 20px;">
      <div style="width: 40%; text-align: center;">
        <div style="border-top: 1px dashed #0f172a; margin-bottom: 4px; padding-top: 6px;"></div>
        <div style="font-weight: 700; font-size: 10.5px; color: #0f172a;">Purchaser Acknowledgement</div>
        <div style="font-size: 9.5px; color: #64748b;">Signature of Allottee</div>
      </div>

      <div style="width: 40%; text-align: center;">
        <div style="border-top: 1px dashed #0f172a; margin-bottom: 4px; padding-top: 6px;"></div>
        <div style="font-weight: 800; font-size: 10.5px; color: #0f172a; text-transform: uppercase;">
          For ${data.company?.legalName || data.company?.name || 'Kings Builders & Developers'}
        </div>
        <div style="font-size: 9.5px; color: #64748b;">Authorized Signatory</div>
      </div>
    </div>
  `;
}

/**
 * Generate Complete Booking Application & Summary Dossier HTML
 */
export function generateBookingDossierHtml(data: PrintBookingData): string {
  const headerHtml = buildLetterheadHtml(data, 'BOOKING APPLICATION DOSSIER', 'Comprehensive Customer & Unit Record');
  const booking = data.booking || {};
  const applicants = data.applicants || [];
  const primaryApp = applicants.find((a: any) => a.type === 'primary') || applicants[0] || {};
  const coApplicants = applicants.filter((a: any) => a.type === 'co_applicant');
  const unit = booking.unit || {};
  const site = data.site || unit.site || {};
  const kpis = data.kpis || {};

  const primaryName = getApplicantName(primaryApp, 'N/A');
  const primaryPan = primaryApp.pan || primaryApp.panNo || 'N/A';
  const primaryAadhaar = primaryApp.aadhaarMasked || (primaryApp.aadhaarLast4 ? `XXXX-XXXX-${primaryApp.aadhaarLast4}` : 'XXXX-XXXX-****');
  const primaryPhone = primaryApp.mobile || primaryApp.phone || 'N/A';
  const primaryEmail = primaryApp.email || 'N/A';
  const primaryAddress = primaryApp.correspondenceAddress || primaryApp.permanentAddress || primaryApp.address || 'N/A';
  const floorLabel = unit.floor?.name || (unit.floor?.levelNo !== undefined && unit.floor?.levelNo !== null ? `Floor ${unit.floor.levelNo}` : (unit.floor?.floorNo ? `Floor ${unit.floor.floorNo}` : 'Floor Std'));
  const carpetArea = unit.carpetArea || unit.carpetAreaSqft || '0';

  return `
    ${headerHtml}

    <!-- 1. Booking & Property Meta -->
    <table style="width: 100%; border-collapse: collapse; margin-bottom: 14px; font-size: 12px;">
      <thead>
        <tr style="background-color: #f1f5f9;">
          <th colspan="4" style="padding: 7px 10px; border: 1px solid #cbd5e1; font-size: 12px; text-transform: uppercase; color: #1e293b; font-weight: 800; text-align: left;">
            SECTION 1: PROPERTY &amp; BOOKING PROFILE
          </th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td style="padding: 6px 10px; border: 1px solid #cbd5e1; width: 22%; font-weight: 600; background-color: #f8fafc;">Booking No:</td>
          <td style="padding: 6px 10px; border: 1px solid #cbd5e1; width: 28%; font-weight: 800; font-family: monospace;">${booking.bookingNo || `BK-${booking.id}`}</td>
          <td style="padding: 6px 10px; border: 1px solid #cbd5e1; width: 22%; font-weight: 600; background-color: #f8fafc;">Booking Date:</td>
          <td style="padding: 6px 10px; border: 1px solid #cbd5e1; width: 28%; font-family: monospace;">${booking.bookingDate ? formatDateDDMMYYYY(booking.bookingDate) : 'N/A'}</td>
        </tr>
        <tr>
          <td style="padding: 6px 10px; border: 1px solid #cbd5e1; font-weight: 600; background-color: #f8fafc;">Project / Site:</td>
          <td style="padding: 6px 10px; border: 1px solid #cbd5e1; font-weight: 700;">${site.name || 'Kings Heights'}</td>
          <td style="padding: 6px 10px; border: 1px solid #cbd5e1; font-weight: 600; background-color: #f8fafc;">Unit / Flat No:</td>
          <td style="padding: 6px 10px; border: 1px solid #cbd5e1; font-weight: 800; color: #0f172a;">${unit.unitNo || 'N/A'} (${floorLabel})</td>
        </tr>
        <tr>
          <td style="padding: 6px 10px; border: 1px solid #cbd5e1; font-weight: 600; background-color: #f8fafc;">Carpet Area:</td>
          <td style="padding: 6px 10px; border: 1px solid #cbd5e1;">${carpetArea} Sq. Ft.</td>
          <td style="padding: 6px 10px; border: 1px solid #cbd5e1; font-weight: 600; background-color: #f8fafc;">Unit Typology:</td>
          <td style="padding: 6px 10px; border: 1px solid #cbd5e1;">${unit.unitType?.name || unit.type || 'Standard Apartment'}</td>
        </tr>
        <tr>
          <td style="padding: 6px 10px; border: 1px solid #cbd5e1; font-weight: 600; background-color: #f8fafc;">Booking Status:</td>
          <td style="padding: 6px 10px; border: 1px solid #cbd5e1; font-weight: 700; text-transform: uppercase; color: #15803d;">${booking.status || 'Active'}</td>
          <td style="padding: 6px 10px; border: 1px solid #cbd5e1; font-weight: 600; background-color: #f8fafc;">Payment Scheme:</td>
          <td style="padding: 6px 10px; border: 1px solid #cbd5e1;">${booking.scheme?.name || 'Standard CLP Scheme'}</td>
        </tr>
      </tbody>
    </table>

    <!-- 2. Applicant & Co-Applicant Particulars -->
    <table style="width: 100%; border-collapse: collapse; margin-bottom: 14px; font-size: 12px;">
      <thead>
        <tr style="background-color: #f1f5f9;">
          <th colspan="4" style="padding: 7px 10px; border: 1px solid #cbd5e1; font-size: 12px; text-transform: uppercase; color: #1e293b; font-weight: 800; text-align: left;">
            SECTION 2: PURCHASER(S) KYC &amp; CONTACT INFORMATION
          </th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td style="padding: 6px 10px; border: 1px solid #cbd5e1; width: 22%; font-weight: 600; background-color: #f8fafc;">Primary Purchaser:</td>
          <td style="padding: 6px 10px; border: 1px solid #cbd5e1; width: 28%; font-weight: 800; color: #0f172a;">${primaryName}</td>
          <td style="padding: 6px 10px; border: 1px solid #cbd5e1; width: 22%; font-weight: 600; background-color: #f8fafc;">PAN &amp; Aadhaar:</td>
          <td style="padding: 6px 10px; border: 1px solid #cbd5e1; width: 28%; font-family: monospace;">${primaryPan} / ${primaryAadhaar}</td>
        </tr>
        <tr>
          <td style="padding: 6px 10px; border: 1px solid #cbd5e1; font-weight: 600; background-color: #f8fafc;">Contact Details:</td>
          <td style="padding: 6px 10px; border: 1px solid #cbd5e1;">${primaryPhone} | ${primaryEmail}</td>
          <td style="padding: 6px 10px; border: 1px solid #cbd5e1; font-weight: 600; background-color: #f8fafc;">Residential Address:</td>
          <td style="padding: 6px 10px; border: 1px solid #cbd5e1;">${primaryAddress}</td>
        </tr>
        ${coApplicants.map((ca: any, i: number) => `
          <tr>
            <td style="padding: 6px 10px; border: 1px solid #cbd5e1; font-weight: 600; background-color: #f8fafc;">Co-Applicant #${i + 1}:</td>
            <td style="padding: 6px 10px; border: 1px solid #cbd5e1; font-weight: 700;">${getApplicantName(ca)} (${ca.relationship || 'Co-Owner'})</td>
            <td style="padding: 6px 10px; border: 1px solid #cbd5e1; font-weight: 600; background-color: #f8fafc;">KYC / Phone:</td>
            <td style="padding: 6px 10px; border: 1px solid #cbd5e1; font-family: monospace;">${ca.pan || ca.panNo || 'N/A'} | ${ca.mobile || ca.phone || 'N/A'}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>

    <!-- 3. Financial Ledger Summary -->
    <table style="width: 100%; border-collapse: collapse; margin-bottom: 18px; font-size: 12px;">
      <thead>
        <tr style="background-color: #f1f5f9;">
          <th colspan="4" style="padding: 7px 10px; border: 1px solid #cbd5e1; font-size: 12px; text-transform: uppercase; color: #1e293b; font-weight: 800; text-align: left;">
            SECTION 3: FINANCIAL RECONCILIATION &amp; ACCOUNT STATUS
          </th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td style="padding: 7px 10px; border: 1px solid #cbd5e1; width: 25%; background-color: #f8fafc; font-weight: 600;">Agreed Consideration:</td>
          <td style="padding: 7px 10px; border: 1px solid #cbd5e1; width: 25%; font-weight: 800; font-family: monospace;">${formatINR(booking.agreementValue)}</td>
          <td style="padding: 7px 10px; border: 1px solid #cbd5e1; width: 25%; background-color: #f8fafc; font-weight: 600;">Grand Total (Incl. GST):</td>
          <td style="padding: 7px 10px; border: 1px solid #cbd5e1; width: 25%; font-weight: 800; font-family: monospace; color: #0f172a;">${formatINR(booking.grandTotalInclGst)}</td>
        </tr>
        <tr>
          <td style="padding: 7px 10px; border: 1px solid #cbd5e1; background-color: #f8fafc; font-weight: 600;">Total Demanded:</td>
          <td style="padding: 7px 10px; border: 1px solid #cbd5e1; font-weight: 700; font-family: monospace; color: #b45309;">${formatINR(kpis.totalDemanded)}</td>
          <td style="padding: 7px 10px; border: 1px solid #cbd5e1; background-color: #f8fafc; font-weight: 600;">Total Collections:</td>
          <td style="padding: 7px 10px; border: 1px solid #cbd5e1; font-weight: 800; font-family: monospace; color: #15803d;">${formatINR(kpis.totalReceived)}</td>
        </tr>
        <tr>
          <td style="padding: 7px 10px; border: 1px solid #cbd5e1; background-color: #f8fafc; font-weight: 600;">Overdue / Outstanding:</td>
          <td style="padding: 7px 10px; border: 1px solid #cbd5e1; font-weight: 700; font-family: monospace; color: ${kpis.totalOutstanding > 0 ? '#b91c1c' : '#15803d'};">
            ${formatINR(kpis.totalOutstanding)}
          </td>
          <td style="padding: 7px 10px; border: 1px solid #cbd5e1; background-color: #f8fafc; font-weight: 600;">Balance Consideration:</td>
          <td style="padding: 7px 10px; border: 1px solid #cbd5e1; font-weight: 700; font-family: monospace;">${formatINR(kpis.balanceAgreementValue)}</td>
        </tr>
      </tbody>
    </table>

    <!-- Terms & Conditions -->
    <div style="border: 1px solid #cbd5e1; border-radius: 6px; padding: 10px 14px; margin-bottom: 22px; background-color: #f8fafc; font-size: 11px; line-height: 1.6; color: #1e293b;">
      <div style="font-weight: 800; font-size: 11.5px; color: #0f172a; text-transform: uppercase; margin-bottom: 4px;">
        * Terms &amp; Conditions *
      </div>
      <ol style="margin: 0; padding-left: 18px;">
        <li>GST Amt Paid by Purchaser</li>
        <li>Promoter will pay behalf of Customer</li>
        <li>Stamp Duty Paid by Purchaser / Promoter</li>
        <li>TDS Paid by Purchaser</li>
        <li>GST 5% / 1% / or Nil</li>
      </ol>
    </div>

    <!-- Footer Signatures -->
    <div style="display: flex; justify-content: space-between; align-items: flex-end; margin-top: 26px;">
      <div style="width: 40%; text-align: center;">
        <div style="border-top: 1px dashed #0f172a; margin-bottom: 4px; padding-top: 6px;"></div>
        <div style="font-weight: 700; font-size: 11.5px; color: #0f172a;">Customer Signature</div>
        <div style="font-size: 10.5px; color: #64748b;">Primary Applicant</div>
      </div>

      <div style="width: 40%; text-align: center;">
        <div style="border-top: 1px dashed #0f172a; margin-bottom: 4px; padding-top: 6px;"></div>
        <div style="font-weight: 800; font-size: 11.5px; color: #0f172a; text-transform: uppercase;">
          For ${data.company?.legalName || data.company?.name || 'Kings Builders & Developers'}
        </div>
        <div style="font-size: 10.5px; color: #64748b;">Authorized Sales Signatory</div>
      </div>
    </div>
  `;
}

/**
 * Executes robust printing using an isolated hidden iframe
 */
export function printHtmlDocument(title: string, bodyHtml: string) {
  // Remove any previously orphaned print iframes
  const existingIframe = document.getElementById('nexbuild-print-iframe');
  if (existingIframe) {
    existingIframe.remove();
  }

  const iframe = document.createElement('iframe');
  iframe.id = 'nexbuild-print-iframe';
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
            margin: 0;
            padding: 0;
            background: #ffffff !important;
          }
          body {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
            color: #0f172a;
            background: #ffffff !important;
            margin: 0;
            padding: 8mm 10mm;
            font-size: 12px;
            line-height: 1.45;
          }
          table {
            width: 100%;
            border-collapse: collapse;
          }
          th, td {
            border: 1px solid #cbd5e1;
            padding: 6px 8px;
            font-size: 11.5px;
          }
          th {
            background-color: #f8fafc;
            font-weight: 700;
            text-align: left;
            color: #1e293b;
          }
          p {
            margin: 0 0 8px 0;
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
    // Fallback: window.open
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

  // Allow DOM & images to settle before triggering print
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
