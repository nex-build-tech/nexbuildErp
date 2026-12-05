# NexBuild ERP — Client Onboarding Requirements & Checklist

Welcome to **NexBuild ERP**. To configure and launch your dedicated workspace quickly and accurately, please share the details below. Fields marked **(Required)** are needed to provision your portal; remaining items can be shared during setup.

---

## 1. Organization & Workspace Basics

| Item | Details Needed | Example |
|---|---|---|
| **Company / Group Name (Required)** | Official display name for the portal | `Kings Builders & Developers` |
| **Preferred Subdomain Slug (Required)** | 2–50 lowercase letters/numbers/hyphens | `kings` → `kings.nexbuilderp.com` |
| **Custom Domain (Optional)** | If using your own domain | `erp.kingsbuilders.in` |
| **Expected User Seats (Required)** | Total staff/team logins needed | `25 Users` |
| **Plan / Tier** | Starter / Growth / Enterprise | `Enterprise` |
| **Primary Contact Person** | Name, Email, Mobile for onboarding coordination | `Rajesh Sharma / +91 98200 22222` |

> **If using a Custom Domain:** We will provide a DNS `CNAME` / `A` record to add in your domain registrar (GoDaddy, Cloudflare, BigRock, etc.) before SSL and domain verification are activated.

---

## 2. Brand Identity & Login Page Assets

| Asset | Specification |
|---|---|
| **Company Logo (Required)** | High-resolution PNG (transparent background) or SVG, max 2 MB |
| **Favicon (Optional)** | Square PNG or ICO (64×64 or 128×128), max 512 KB |
| **Login Page Background Image (Optional)** | Landscape architectural/project photo (JPG/PNG/WEBP), min 1200px wide, max 5 MB |
| **Brand Colors** | Primary Hex (e.g. `#C5A04E`), Secondary Hex, Accent Hex |
| **Tagline (Optional)** | Short 1-line brand tagline shown on login screen |
| **Login Heading (Optional)** | e.g. `Welcome back` |
| **Location Label (Optional)** | City / State shown on login screen (e.g. `Mumbai, Maharashtra, India`) |

---

## 3. Modules & Security Preferences

Please confirm which modules should be enabled for your workspace:

- [ ] **Realty Pre-Sales & CRM** (Leads, Follow-ups, Site Visits, Cost Sheets)
- [ ] **Realty Post-Sales & Collections** (Bookings, Payment Schedules, Demand Letters, Receipts, Customer Ledger, Cancellations)
- [ ] **TruShift Attendance & Geofencing** (Mobile GPS + Selfie Check-in/out, Shifts, Holidays, Leaves, Muster Roll)
- [ ] **Procurement & Inventory** (Indents, RFQ, PO, GRN, Stock, BOQ Consumption)
- [ ] **Contractors & Billing** (Work Orders, RA Bills)
- [ ] **Site Operations** (DPR, Labour Tracking)
- [ ] **Channel Partner Portal** (Brokerage & Partner Lead Tracking)
- [ ] **Mobile OTP / 2FA Login** (`Enabled` / `Disabled` — requires valid mobile number on each user account)

---

## 4. Initial Leadership & Team Users

Please provide a list (or Excel/CSV) of team members who need portal access:

| Full Name (Required) | Username (Optional) | Work Email (Required) | Mobile Number (Required for OTP) | Role | Assigned Sites / Projects |
|---|---|---|---|---|---|
| *e.g. Vikram Singh* | *boss* | *vikram@company.com* | *+91 98200 11111* | **Boss / Director** (Overview only) | All |
| *e.g. Rajesh Sharma* | *admin* | *admin@company.com* | *+91 98200 22222* | **Admin** (Sales, Post-Sales, Attendance) | All |
| | | | | **Sales Head** | |
| | | | | **Sales Executive** | |
| | | | | **CRM / Collections** | |
| | | | | **Site Manager** | |
| | | | | **Staff / Employee** (Attendance only) | |

---

## 5. Legal Entities (Companies / Firms) & Bank Details

If you sell or operate under multiple companies, LLPs, or SPVs, provide details for **each entity**:

- **Legal Entity Name**
- **GSTIN** (15-character)
- **PAN** (10-character)
- **State & State Code** (e.g. `Maharashtra - 27`)
- **Registered / Billing Address**
- **Collection Bank Account Details** (printed on Demand Letters & Receipts):
  - Bank Name & Branch
  - Account Holder Name
  - Account Number
  - IFSC Code
  - Account Type (Current / Escrow / RERA Collection)
- **Authorized Signatory Name & Signature Image** (optional, for automated letters/receipts)

---

## 6. Project / Scheme & Inventory Master Data

For **each active project**, please share:

1. **Project Overview:**
   - Project Name & Project Code
   - Mapped Legal Entity / Company
   - MahaRERA / RERA Registration Number
   - Site Address & Pin Code
   - Project Status (Pre-Launch / Ongoing / Ready to Move)

2. **Structure & Inventory (Excel/CSV preferred):**
   - **Towers / Wings / Buildings** (e.g. Wing A, Wing B)
   - **Floors** (e.g. 1st to 22nd Floor, Refuge floors if any)
   - **Unit List:**
     - Unit / Flat / Shop No. (e.g. `A-101`)
     - Unit Type / Configuration (`1 BHK`, `2 BHK`, `3 BHK`, `Shop`, `Office`)
     - Facing / View (East, West, Garden, Road, etc.)
     - RERA Carpet Area (sq.ft. / sq.m.)
     - Balcony / Terrace Area (if applicable)
     - Saleable / Super Built-up Area
     - Current Status (`Available`, `Booked`, `Blocked`, `Sold`)

---

## 7. Pricing, Charge Heads & Payment Plans

1. **Base Pricing & Escalation:**
   - Base Rate per sq.ft. (per project / tower / unit type)
   - Floor Rise rules (e.g. ₹50/sq.ft. per floor starting from Floor 3)
   - Preferred Location Charges (PLC) (e.g. Garden Facing, Corner, Road Facing)

2. **Other Charge Heads & Taxes:**
   - Covered / Open Car Parking charges
   - Club House / Development / Infrastructure / Legal / Society Formation charges
   - Applicable GST % rules (e.g. 5% / 1% affordable / 12% commercial / 18% on other charges)
   - Stamp Duty & Registration % (if shown on Cost Sheet)

3. **Payment Plans / Milestones:**
   - Plan Name (e.g. `Construction Linked Plan (CLP)`, `Down Payment`, `Subvention`)
   - Exact Milestone Stages & Percentages (totaling `100%`), e.g.:
     - Booking Token: `10%`
     - On Agreement / Registration: `10%`
     - Plinth Completion: `15%`
     - Slab-wise milestones: `...%`
     - On Possession / OC: `5%`

---

## 8. Document & Letter Formats

Share your existing Word/PDF samples (if you want custom wording/terms) for:
- **Cost Sheet / Quotation** (Terms & Conditions, validity days)
- **Allotment Letter**
- **Demand Letter / Payment Reminder** (interest / late fee policy if applicable)
- **Payment Receipt**
- **NOC / Possession Letter**

---

## 9. TruShift Attendance & Geofencing Setup *(If Attendance Module Enabled)*

For each office or construction site where staff will punch attendance:
- **Site / Office Name & Code**
- **Exact GPS Coordinates (Latitude, Longitude)** or Google Maps Pin link
- **Allowed Geofence Radius** (e.g. `100 meters`, `200 meters`)
- **Shift Timings:** Start Time, End Time, Grace Period (mins), Half-Day / Full-Day hours
- **Weekly Offs** (e.g. Sunday, alternate Saturdays)
- **Annual Holiday List** (Dates & Holiday Names)
- **Leave Types & Annual Quotas** (e.g. CL: 12, SL: 7, PL: 15)

---

## 10. Optional Data Migration & Integrations

If migrating from Excel or another CRM/ERP, please share:
- **Existing Leads Sheet** (Name, Mobile, Email, Source, Project, Stage, Assigned Salesperson)
- **Existing Bookings & Customer Ledger** (Unit No., Customer Name/PAN/Aadhaar/Address, Agreement Value, Payments Received to Date, Pending Demands)
- **WhatsApp Business API / Meta Credentials** (if automated WhatsApp notifications are needed)
- **Custom SMTP Email Server** (if emails should go from `@yourcompany.com` instead of system default)

---

### How to Share These Details
1. Fill out the tables above or share your existing **Project Brochure, Price List, Unit Inventory Excel, and Company Logo** in a single ZIP / Google Drive folder.
2. Once received, we will provision your workspace, configure your branding & masters, and share your **Admin & Boss login credentials** for UAT sign-off.
