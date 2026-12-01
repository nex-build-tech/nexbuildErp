export const LETTER_TEMPLATE_TYPES = [
  'demand',
  'allotment',
  'welcome',
  'agreement_intimation',
  'possession',
  'noc',
  'reminder',
  'interest',
  'cancellation',
  'other',
] as const;

export type LetterTemplateType = (typeof LETTER_TEMPLATE_TYPES)[number];

export interface MergeFieldDefinition {
  token: string;
  label: string;
  category: 'Customer' | 'Unit & Project' | 'Financial' | 'Company & Dates';
  sampleValue: string;
}

export const LETTER_MERGE_FIELDS: MergeFieldDefinition[] = [
  // Customer
  { token: '{{customer_name}}', label: 'Primary Customer Name', category: 'Customer', sampleValue: 'Rajesh Kumar Sharma' },
  { token: '{{co_applicant_name}}', label: 'Co-Applicant Name', category: 'Customer', sampleValue: 'Priya Rajesh Sharma' },
  { token: '{{customer_email}}', label: 'Customer Email', category: 'Customer', sampleValue: 'rajesh.sharma@example.com' },
  { token: '{{customer_mobile}}', label: 'Customer Mobile', category: 'Customer', sampleValue: '+91 98201 44556' },
  { token: '{{customer_address}}', label: 'Customer Address', category: 'Customer', sampleValue: 'B-402, Green Park Residency, Andheri West, Mumbai 400053' },

  // Unit & Project
  { token: '{{project_name}}', label: 'Project / Site Name', category: 'Unit & Project', sampleValue: 'Kings Heights' },
  { token: '{{wing_name}}', label: 'Wing / Tower Name', category: 'Unit & Project', sampleValue: 'Tower B' },
  { token: '{{floor_no}}', label: 'Floor Number', category: 'Unit & Project', sampleValue: '14' },
  { token: '{{unit_no}}', label: 'Unit / Flat No.', category: 'Unit & Project', sampleValue: 'B-1402' },
  { token: '{{unit_type}}', label: 'Unit Configuration', category: 'Unit & Project', sampleValue: '3 BHK Luxury' },
  { token: '{{carpet_area}}', label: 'RERA Carpet Area', category: 'Unit & Project', sampleValue: '1,145 sq.ft.' },
  { token: '{{rera_reg_no}}', label: 'MahaRERA Reg. No.', category: 'Unit & Project', sampleValue: 'P51800045678' },

  // Financial
  { token: '{{booking_no}}', label: 'Booking Reference No.', category: 'Financial', sampleValue: 'BK-2026-0142' },
  { token: '{{booking_date}}', label: 'Booking Date', category: 'Financial', sampleValue: '12 May 2026' },
  { token: '{{agreement_value}}', label: 'Agreement Value', category: 'Financial', sampleValue: '2,45,00,000' },
  { token: '{{total_received}}', label: 'Total Amount Received', category: 'Financial', sampleValue: '98,00,000' },
  { token: '{{outstanding_amount}}', label: 'Current Outstanding / Due', category: 'Financial', sampleValue: '14,70,000' },
  { token: '{{stage_name}}', label: 'Payment Stage / Milestone', category: 'Financial', sampleValue: '14th Slab Completion' },
  { token: '{{due_date}}', label: 'Payment Due Date', category: 'Financial', sampleValue: '25 Dec 2026' },
  { token: '{{bank_name}}', label: 'Lending Bank Name', category: 'Financial', sampleValue: 'HDFC Bank Ltd.' },

  // Company & Dates
  { token: '{{company_name}}', label: 'Developer / Company Name', category: 'Company & Dates', sampleValue: 'Kings Builders & Developers' },
  { token: '{{date}}', label: 'Current Issue Date', category: 'Company & Dates', sampleValue: '01 Dec 2026' },
  { token: '{{letter_no}}', label: 'Letter Reference No.', category: 'Company & Dates', sampleValue: 'LTR-00108' },
];

export const DEFAULT_LETTER_TEMPLATES: Array<{
  type: LetterTemplateType;
  name: string;
  subject: string;
  bodyHtml: string;
  isDefault: boolean;
}> = [
  {
    type: 'allotment',
    name: 'Official RERA Allotment Letter',
    subject: 'Provisional Allotment Letter for Unit {{unit_no}} — {{project_name}}',
    isDefault: true,
    bodyHtml: `<p>Dear <strong>{{customer_name}}</strong>,</p>
<p>We take immense pleasure in issuing this Provisional Allotment Letter for Apartment / Unit No. <strong>{{unit_no}}</strong> ({{unit_type}}, RERA Carpet Area: {{carpet_area}}) in <strong>{{wing_name}}</strong> of our project <strong>{{project_name}}</strong> (MahaRERA Reg. No.: <strong>{{rera_reg_no}}</strong>).</p>
<p><strong>Booking Summary:</strong></p>
<ul>
  <li><strong>Booking Reference:</strong> {{booking_no}} (Dated {{booking_date}})</li>
  <li><strong>Total Agreement Value:</strong> ₹{{agreement_value}}</li>
  <li><strong>Amount Received to Date:</strong> ₹{{total_received}}</li>
</ul>
<p>This allotment is subject to the terms and conditions of the Application Form and execution of the registered Agreement for Sale under RERA guidelines.</p>
<p>Warm Regards,<br/><strong>{{company_name}}</strong></p>`,
  },
  {
    type: 'demand',
    name: 'Standard Milestone Demand Letter',
    subject: 'Milestone Demand Intimation ({{stage_name}}) — Unit {{unit_no}}, {{project_name}}',
    isDefault: true,
    bodyHtml: `<p>Dear <strong>{{customer_name}}</strong>,</p>
<p>We are pleased to inform you that construction milestone <strong>{{stage_name}}</strong> for <strong>{{wing_name}}</strong> at <strong>{{project_name}}</strong> has been completed and certified by our project architect.</p>
<p>In accordance with your agreed payment schedule for Unit <strong>{{unit_no}}</strong> (Booking Ref: {{booking_no}}), the current installment due is <strong>₹{{outstanding_amount}}</strong>, payable on or before <strong>{{due_date}}</strong>.</p>
<p>Kindly remit the payment to our designated MahaRERA Escrow Account and share the UTR / cheque details with your CRM executive.</p>
<p>Thank you,<br/><strong>{{company_name}}</strong></p>`,
  },
  {
    type: 'welcome',
    name: 'Homebuyer Welcome & Onboarding Kit',
    subject: 'Welcome to {{project_name}} — Your Homebuyer Onboarding Kit (Unit {{unit_no}})',
    isDefault: true,
    bodyHtml: `<p>Dear <strong>{{customer_name}}</strong>,</p>
<p>Welcome to the <strong>{{company_name}}</strong> family! Thank you for choosing <strong>{{project_name}}</strong> for your new home (Unit <strong>{{unit_no}}</strong>, {{wing_name}}).</p>
<p>Your booking <strong>{{booking_no}}</strong> has been recorded with an Agreement Value of <strong>₹{{agreement_value}}</strong>. Your dedicated CRM team will assist you with milestone updates, agreement registration, and home loan documentation.</p>
<p>Warm Regards,<br/><strong>{{company_name}}</strong></p>`,
  },
  {
    type: 'agreement_intimation',
    name: 'Agreement for Sale Execution Notice',
    subject: 'Intimation for Execution & Registration of Agreement — Unit {{unit_no}}',
    isDefault: true,
    bodyHtml: `<p>Dear <strong>{{customer_name}}</strong>,</p>
<p>With reference to your booking <strong>{{booking_no}}</strong> for Unit <strong>{{unit_no}}</strong> at <strong>{{project_name}}</strong>, please note that the draft Agreement for Sale is ready for execution and registration as per RERA Section 13.</p>
<p>Kindly arrange for stamp duty and registration formalities at the earliest and coordinate with our legal desk for scheduling the Sub-Registrar appointment.</p>
<p>Regards,<br/><strong>{{company_name}}</strong></p>`,
  },
  {
    type: 'possession',
    name: 'Offer of Possession & Key Handover Notice',
    subject: 'Offer of Possession & Key Handover — Unit {{unit_no}}, {{project_name}}',
    isDefault: true,
    bodyHtml: `<p>Dear <strong>{{customer_name}}</strong>,</p>
<p>We are delighted to inform you that <strong>{{project_name}} ({{wing_name}})</strong> has received the Occupancy Certificate (OC) and your Apartment <strong>{{unit_no}}</strong> is ready for handover.</p>
<p>Please clear the final outstanding balance of <strong>₹{{outstanding_amount}}</strong> on or before <strong>{{due_date}}</strong> to schedule your joint flat inspection and key handover.</p>
<p>Congratulations once again!<br/><strong>{{company_name}}</strong></p>`,
  },
  {
    type: 'noc',
    name: 'Tripartite Bank NOC for Housing Loan',
    subject: 'No Objection Certificate (NOC) for Housing Loan — Unit {{unit_no}}',
    isDefault: true,
    bodyHtml: `<p>To,<br/>The Branch Manager,<br/><strong>{{bank_name}}</strong></p>
<p><strong>Subject:</strong> No Objection Certificate for mortgaging Unit No. <strong>{{unit_no}}</strong>, {{wing_name}}, {{project_name}} (MahaRERA: {{rera_reg_no}}).</p>
<p>Dear Sir/Madam,</p>
<p>We confirm that Unit No. <strong>{{unit_no}}</strong> has been allotted to <strong>{{customer_name}}</strong> (Co-Applicant: {{co_applicant_name}}) vide Booking No. <strong>{{booking_no}}</strong> for a total consideration of <strong>₹{{agreement_value}}</strong>, against which <strong>₹{{total_received}}</strong> has been received.</p>
<p>We have no objection to your bank granting a housing loan against the mortgage of the aforesaid unit, subject to disbursement directly into our designated RERA Escrow Account.</p>
<p>For <strong>{{company_name}}</strong></p>`,
  },
  {
    type: 'reminder',
    name: 'Payment Overdue — Gentle Reminder',
    subject: 'Payment Reminder: Overdue Installment for Unit {{unit_no}} ({{booking_no}})',
    isDefault: true,
    bodyHtml: `<p>Dear <strong>{{customer_name}}</strong>,</p>
<p>This is a gentle reminder that an installment of <strong>₹{{outstanding_amount}}</strong> towards <strong>{{stage_name}}</strong> for Unit <strong>{{unit_no}}</strong> at <strong>{{project_name}}</strong> was due on <strong>{{due_date}}</strong>.</p>
<p>Kindly arrange for immediate remittance to avoid statutory delayed-payment interest as per the Agreement for Sale. Please ignore this notice if payment has already been made.</p>
<p>Regards,<br/><strong>{{company_name}}</strong></p>`,
  },
  {
    type: 'interest',
    name: 'Delayed Payment Interest Intimation',
    subject: 'Notice of Statutory Interest Accrued — Unit {{unit_no}} ({{booking_no}})',
    isDefault: true,
    bodyHtml: `<p>Dear <strong>{{customer_name}}</strong>,</p>
<p>Despite earlier reminders, the overdue amount of <strong>₹{{outstanding_amount}}</strong> for Unit <strong>{{unit_no}}</strong> at <strong>{{project_name}}</strong> remains unpaid past the due date (<strong>{{due_date}}</strong>).</p>
<p>As per MahaRERA norms and your Agreement for Sale, statutory interest is accruing on the overdue principal. Kindly clear the dues immediately to regularize your account.</p>
<p>Regards,<br/><strong>{{company_name}}</strong></p>`,
  },
  {
    type: 'cancellation',
    name: 'Final 15-Day Termination / Cancellation Warning',
    subject: 'URGENT: Final 15-Day Notice Prior to Allotment Cancellation — Unit {{unit_no}}',
    isDefault: true,
    bodyHtml: `<p>Dear <strong>{{customer_name}}</strong>,</p>
<p><strong>WITHOUT PREJUDICE</strong></p>
<p>Despite multiple demand notices and reminders, your account for Unit <strong>{{unit_no}}</strong> (Booking Ref: <strong>{{booking_no}}</strong>) at <strong>{{project_name}}</strong> shows an overdue balance of <strong>₹{{outstanding_amount}}</strong>.</p>
<p>You are hereby given a final opportunity of <strong>15 days</strong> from {{date}} to clear all outstanding dues along with applicable interest, failing which we shall be constrained to cancel the allotment and forfeit earnest money as per the Agreement terms.</p>
<p>For <strong>{{company_name}}</strong></p>`,
  },
];

export function resolveLetterMergeFields(
  templateText: string,
  values: Record<string, string>,
): string {
  if (!templateText) return '';
  let output = templateText;

  const aliases: Record<string, string[]> = {
    customer_name: ['customer_name', 'customerName'],
    co_applicant_name: ['co_applicant_name', 'coApplicantName'],
    customer_email: ['customer_email', 'customerEmail'],
    customer_mobile: ['customer_mobile', 'customerMobile'],
    customer_address: ['customer_address', 'customerAddress'],
    project_name: ['project_name', 'projectName'],
    wing_name: ['wing_name', 'wingName'],
    floor_no: ['floor_no', 'floorNo'],
    unit_no: ['unit_no', 'unitNo'],
    unit_type: ['unit_type', 'unitType'],
    carpet_area: ['carpet_area', 'carpetArea'],
    rera_reg_no: ['rera_reg_no', 'reraRegNo'],
    booking_no: ['booking_no', 'bookingNo'],
    booking_date: ['booking_date', 'bookingDate'],
    agreement_value: ['agreement_value', 'agreementValue'],
    total_received: ['total_received', 'totalReceived'],
    outstanding_amount: ['outstanding_amount', 'outstandingAmount', 'amount_due', 'amount'],
    stage_name: ['stage_name', 'stageName'],
    due_date: ['due_date', 'dueDate'],
    bank_name: ['bank_name', 'bankName'],
    company_name: ['company_name', 'companyName'],
    date: ['date', 'issue_date', 'issueDate'],
    letter_no: ['letter_no', 'letterNo'],
  };

  for (const [canonicalKey, keys] of Object.entries(aliases)) {
    const val = values[canonicalKey] ?? '';
    for (const k of keys) {
      output = output.replace(new RegExp(`{{\\s*${k}\\s*}}`, 'g'), val);
    }
  }

  return output;
}
