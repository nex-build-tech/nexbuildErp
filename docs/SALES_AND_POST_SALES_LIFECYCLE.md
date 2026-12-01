# End-to-End Sales & Post-Sales Lifecycle: From Company Onboarding to Possession
> **A Comprehensive, Simple-Language Operational Guide for Real Estate Teams**

---

## 🧭 Executive Summary

This document describes the complete lifecycle of a real estate organization in **BuildERP (Realty Sales & CRM)**. It covers **only the Commercial, Sales, and Post-Sales journey**—from setting up a real estate company in the system to capturing leads, closing bookings, managing demands/receipts, and handing over the flat keys.

```mermaid
flowchart LR
    A["🏢 Phase 1\nCompany & Project\nOnboarding"] --> B["📢 Phase 2\nPre-Sales\n(Lead to Site Visit)"]
    B --> C["🤝 Phase 3\nSales & Booking\n(Cost Sheet to Allotment)"]
    C --> D["⚖️ Phase 4\nPost-Sales: Legal\n(Loan & Registration)"]
    D --> E["💰 Phase 5\nPost-Sales: Billing\n(Demands & Receipts)"]
    E --> F["🔑 Phase 6\nPost-Sales: Handover\n(Snagging to Possession)"]
```

---

## 👥 Department & Roles Overview (Sales & Post-Sales)

| Department | System Role | What They Do in Plain Words |
|---|---|---|
| **Administration** | `admin` / `boss` | Sets up the company, projects, pricing rules, and user accounts. |
| **Pre-Sales** | `presales_exec` | Handles incoming inquiries, calls buyers, answers questions, and books site visits. |
| **Sales** | `sales_exec` / `sales_head` | Meets customers on site, demonstrates sample flats, prepares cost sheets, negotiates, and books flats. |
| **Channel Partner** | `channel_partner` | External brokers who bring clients under an anti-collision protection system. |
| **CRM / Post-Sales** | `crm_exec` / `crm_manager` | Primary contact after booking: manages agreements, drafts demand notices, handles customer queries, and conducts key handover. |
| **Accounts / Collections** | `collections_exec` / `crm_accounts` | Verifies payments, reconciles bank accounts, checks 1% TDS (194-IA), issues receipts, and pays broker commissions. |

---

## 🏢 Phase 1: Company & Project Onboarding (System Setup)

Before selling a single flat, the company, projects, inventory, and pricing rules must be configured in the ERP system.

```mermaid
flowchart TD
    S1["1. Company Setup\n(Name, Logo, GSTIN, Letterhead, Bank Escrow Account)"] --> S2["2. Team & Role Setup\n(Sales Head, Pre-Sales, Sales Reps, CRM, Accounts)"]
    S2 --> S3["3. Project & Inventory Setup\n(Phases, Wings, Floors, Unit Types, 1BHK/2BHK, Parking)"]
    S3 --> S4["4. Pricing & Payment Schemes\n(Base Rate, Floor Rise, PLC, Taxes, CLP 10:90 Milestone Schemes)"]
    S4 --> S5["5. Channel Partner (Broker) Network\n(CP registration, RERA number, Brokerage slabs, 60-day client protection)"]
```

### 1. Company Profile & Escrow Bank Accounts
- **Company Identity**: Company legal name, registered office, logo, GSTIN, and official letterhead format.
- **RERA Escrow Account**: Each project has a designated RERA bank account where customer funds are deposited.

### 2. User Roles & Permissions
- User accounts are created for sales and post-sales employees.
- Security rules guarantee that sales executives only view their own leads, while the Sales Head has full visibility, and Accounts controls money approvals.

### 3. Project & Inventory Modeling
- **Project Details**: Project name, MahaRERA registration number, launch date, and target possession date.
- **Towers & Wings**: Creating wings (e.g., Wing A, Wing B) and number of floors.
- **Unit Configuration**: Defining 1BHK, 2BHK, 3BHK, Penthouses, or Shops with exact RERA carpet area.
- **Bulk Unit Generation**: The ERP generates the full inventory grid (e.g., Unit 101 to 1404) with default statuses (`Available`).
- **Parking Inventory**: Adding stilt, open, podium, or puzzle parking slots.

### 4. Pricing Engine & Payment Schemes
- **Price Components**:
  - *Base Rate*: ₹/sq.ft. on carpet area.
  - *Floor Rise*: Extra ₹/sq.ft. for higher floors (e.g., from 5th floor upwards).
  - *Preferred Location Charges (PLC)*: Extra charge for garden, pool, or clubhouse facing.
  - *Other Charges*: Clubhouse membership, development charges, society formation, electric/water meter.
  - *Government Taxes*: GST (5% residential or 1% affordable), Stamp Duty (5-6%), Registration fee (1% capped at ₹30,000).
- **Payment Schemes**: Defining milestone-based payment plans (e.g., Construction-Linked Plan 10:90), ensuring all stages total exactly **100%**.

### 5. Channel Partner (CP) Onboarding
- Registration of broker agencies with their MahaRERA certificate, PAN, and bank details.
- Configuration of tiered brokerage slabs (e.g., 2% to 3.5%) and the **60-day Anti-Collision Rule** (protecting a broker's tagged client from being poached).

---

## 📢 Phase 2: Pre-Sales (From Lead Inflow to Site Visit)

This phase turns unknown inquiries into qualified buyers visiting the site.

```mermaid
flowchart TD
    L1["Inbound Lead Captured\n(Portals, Ads, Social Media, CP Referral, Walk-in)"] --> L2["Automated Deduplication\n(Checks phone number against existing database)"]
    L2 --> L3["Smart Lead Assignment\n(Round-Robin routing to Pre-Sales Executive)"]
    L3 --> L4["Qualification Call (SLA < 2 hrs)\n(Budget, 2BHK/3BHK, Location, Timeframe)"]
    L4 --> L5["Site Visit Scheduled\n(Confirmation sent via SMS/WhatsApp)"]
    L5 --> L6["Site Visit Completed\n(Customer tours project & sample flat with Sales Exec)"]
```

1. **Lead Inflow**: Leads arrive automatically via website integrations, Facebook/Meta ads, Google ads, 99acres/Housing portals, or Channel Partners.
2. **Deduplication**: The system checks the phone number. If the person has contacted before, it appends the new activity to their existing file instead of creating duplicate records.
3. **Round-Robin Assignment**: Leads are instantly assigned to active telecallers with strict SLA timers (must call within 2 hours).
4. **Qualification**: Pre-sales calls the customer, logs their preferences (budget, configuration, purchase timeline), and assigns a score (**Hot / Warm / Cold**).
5. **Site Visit Booking**: An appointment is booked. An automated WhatsApp/SMS confirmation with Google Maps location is sent to the customer.
6. **Site Visit Experience**: The customer arrives at the site sales office, gets registered at reception, and a Sales Executive takes them through the 3D project model and the sample flat.

---

## 🤝 Phase 3: Sales (Unit Selection, Negotiation & Booking)

This phase converts an interested visitor into an official buyer.

```mermaid
flowchart TD
    B1["Unit Selection\n(Customer selects specific flat e.g. Wing A - 502)"] --> B2["Temporary 48-Hour Hold\n(Prevents other executives from selling the same flat)"]
    B2 --> B3["Cost Sheet Generation\n(Itemized breakup of Flat Value + Parking + Taxes)"]
    B3 --> B4["Discount Approval (if applicable)\n(Sales Head approves any special price discount)"]
    B4 --> B5["Token Advance Payment & KYC\n(Customer pays booking token & submits PAN/Aadhaar)"]
    B5 --> B6["Booking Approval & Allotment Letter\n(Unit marked 'Booked', formal Allotment Letter generated)"]
```

1. **Unit Selection & Inventory Grid**: The salesperson opens the live inventory grid. Available flats show in green; held flats in yellow; booked flats in red. The customer selects a unit (e.g., Flat 502).
2. **Temporary Hold**: The salesperson locks the unit for 48 hours. If the customer does not finalize within 48 hours, the system automatically releases it back to available inventory.
3. **Cost Sheet Generation**: The salesperson clicks "Generate Cost Sheet". The system calculates:
   - Agreement Value = `(Carpet Area × Base Rate) + Floor Rise + PLC`.
   - Other Charges = Clubhouse + Infrastructure + Development + Society.
   - Taxes = GST (5%) + Stamp Duty (6%) + Registration (1%).
4. **Discount Workflow**: If the customer negotiates, discounts above the sales rep's allowed threshold automatically trigger an approval request to the **Sales Head**.
5. **Token Payment & KYC**:
   - The buyer pays the booking token amount (e.g., ₹1,00,000) via Cheque, UPI, or Bank Transfer.
   - Buyer submits PAN card, Aadhaar card (stored encrypted), and passport photographs.
6. **Booking Confirmation**: Once the Accounts team approves the token payment, the unit status turns to **Booked**, and the system issues the official **Booking Allotment Letter**.

---

## ⚖️ Phase 4: Post-Sales — Legal, Home Loan & Registration

Once booked, the customer is handed over from the Sales Team to the **Post-Sales / CRM Team**.

```mermaid
flowchart TD
    R1["Customer Handover to CRM\n(Dedicated CRM Executive assigned to buyer)"] --> R2["Home Loan Coordination\n(Bank sanction letter + Tripartite agreement)"]
    R2 --> R3["10% Threshold Reached\n(Buyer completes initial 10% payment)"]
    R3 --> R4["Draft Agreement for Sale\n(Prepared as per standard RERA format)"]
    R4 --> R5["Stamp Duty & Registration\n(Challan generated, Sub-Registrar registration completed)"]
    R5 --> R6["Unit Status: Registered\n(Registered deed uploaded to customer record)"]
```

1. **Dedicated CRM Assignment**: A Post-Sales CRM executive becomes the single point of contact for the buyer throughout the construction period.
2. **Bank Loan Assistance**:
   - The CRM team provides the project approval documents, legal title report, and builder NOC to the buyer’s home loan bank.
   - The bank issues a **Home Loan Sanction Letter**.
   - A Tripartite Agreement is signed between Builder, Buyer, and Bank.
3. **RERA Agreement for Sale**:
   - As mandated by RERA, once the buyer pays 10% of the flat value, the formal **Agreement for Sale** is prepared.
   - It legally locks the carpet area, apartment boundaries, payment schedule, and completion deadline.
4. **Stamp Duty & Registration**:
   - The buyer pays the state government stamp duty and registration fees.
   - Both parties execute the registration at the Sub-Registrar office (or via digital e-registration).
   - The registration number is recorded in the system, and the flat status updates to **Registered**.

---

## 💰 Phase 5: Post-Sales — Construction Milestones, Billing & Collections

During the construction period, billing and collections run automatically based on progress milestones.

```mermaid
flowchart TD
    D1["Civil Milestone Completed\n(Site reports e.g. '8th Floor Slab Cast')"] --> D2["Demand Run Generated\n(CRM reviews all eligible bookings on that scheme)"]
    D2 --> D3["Demand Letter Dispatched\n(Itemized demand + Architect certificate via WhatsApp/Email)"]
    D3 --> D4["Customer / Bank Payment\n(NEFT / Cheque / Bank Loan disbursement)"]
    D4 --> D5["Maker-Checker Receipt Verification\n(Accounts team approves payment & checks 1% TDS)"]
    D5 --> D6["Customer Ledger Updated\n(FIFO allocation, running balance updated, Tally synced)"]
```

1. **Milestone Completion Notice**: When the site completes a structural stage (e.g., Plinth, Slab 5, Brickwork), the milestone is marked ready for billing.
2. **Automated Demand Generation**: The CRM system identifies every registered customer on the Construction-Linked Plan and generates a **Demand Notice**.
3. **Demand Notice Contents**:
   - Milestone name and percentage due (e.g., *Slab 8 casting — 4% of Agreement Value*).
   - GST calculation.
   - Due date (usually 15–21 days).
   - Bank escrow account details.
   - Attached copy of the **Architect’s Completion Certificate**.
4. **Collection & 1% TDS (Section 194-IA)**:
   - For properties valued at ₹50 Lakhs or more, Indian tax law requires the buyer to deduct 1% TDS and pay 99% to the builder.
   - The buyer submits Form 26QB (TDS challan), which the accounts team credits to the customer’s ledger.
5. **Maker-Checker Receipt Approval**:
   - A collections executive drafts the receipt upon seeing bank credit (*Maker*).
   - The Accounts Manager verifies the bank statement and clicks **Approve** (*Checker*).
   - An official stamped money receipt is emailed to the customer.
6. **Brokerage Payout to Channel Partner**:
   - Once the milestone condition for broker commission is met (e.g., booking registered + 10% received), the system calculates the broker fee.
   - Deducts mandatory 5% TDS (Section 194-H) and issues payment.

---

## 🔑 Phase 6: Post-Sales — Snagging, Final Settlement & Possession

The final phase brings the customer to the moment of key handover.

```mermaid
flowchart TD
    P1["Occupancy Certificate (OC) Received\n(Local municipal authority approves building)"] --> P2["Notice of Possession Issued\n(CRM invites customer for inspection)"]
    P2 --> P3["Joint Snagging Inspection\n(Customer + Engineer inspect flat & create defect list)"]
    P3 --> P4["De-Snagging (Repairs)\n(Contractor fixes all issues within 7-14 days)"]
    P4 --> P5["Final Statement of Account (SOA)\n(Final installment + maintenance + corpus fund settled)"]
    P5 --> P6["No Dues Certificate (NOC) Issued"]
    P6 --> P7["Key Handover & Possession Ceremony\n(Keys handed over, welcome kit, warranty cards)"]
```

### 1. Occupancy Certificate (OC) Intimation
- The developer receives the official **Occupancy Certificate (OC)** from the municipal corporation.
- CRM sends the formal **Notice of Possession** to the buyer.

### 2. Snagging Walkthrough (Defect Check)
- The customer and the CRM/Site team walk through the completed apartment.
- They inspect:
  - Wall paint & plaster finish.
  - Tiles, grouting, and marble polish.
  - Window sliding, balcony railings, and door locks.
  - Electrical switches, MCB box, and light points.
  - Plumbing lines, sanitary ware, and drainage slopes.
- Any defects found are recorded in a **Snag List**.

### 3. De-Snagging (Rectification)
- The engineering maintenance team rectifies every item on the snag list within 7 to 14 days.
- The customer re-inspects the flat and signs the **Snag Clearance Form**.

### 4. Final Statement of Account (SOA) & Clearance
- The Accounts team produces the final settlement bill:
  - Final 5% possession installment.
  - Advance society maintenance (usually 1–2 years).
  - Sinking / Corpus fund contribution.
  - Electricity, water, and gas meter connection deposits.
  - Reconciliation of interest or delayed payment charges (if any).

### 5. Key Handover Ceremony
- Once the **No Dues Certificate (NOC)** is signed by Accounts:
  - The customer signs the **Possession Letter** acknowledging physical receipt of the property.
  - The team hands over the **Possession Kit**:
    - Complete set of keys (Main entrance, bedrooms, bathrooms, letterbox).
    - Appliance warranties and user manuals (geysers, intercom, video door phone).
    - As-built electrical and plumbing layout diagrams.
    - Resident society contact handbook.
  - **The journey is complete: the customer is now officially living in their home! 🏡**

---

## 📋 Comprehensive Stage-by-Stage Reference Table

| Phase | Milestone | Key Input / Trigger | Output / Document Produced | Primary Owner |
|---|---|---|---|---|
| **Phase 1: Setup** | Company Setup | Company registration documents | Tenant Profile & RERA Bank Accounts | Super Admin |
| | Inventory Setup | Architectural floor plans | Live Inventory Grid & Parking Slots | Admin / Project Head |
| | Pricing Setup | Rate schedule & business rules | Price Lists, Charge Heads & Payment Schemes | Sales Head |
| | CP Onboarding | Broker RERA & PAN | CP Portal Login & Brokerage Slabs | CP Manager |
| **Phase 2: Pre-Sales** | Lead Inflow | Marketing campaigns & portals | New Lead in CRM (with dedupe check) | Marketing / System |
| | Qualification | Customer phone conversation | Lead Score (Hot/Warm/Cold), Notes | Pre-Sales Exec |
| | Site Visit | Customer visit to site gallery | Site Visit Feedback & Rating | Sales Exec |
| **Phase 3: Sales** | Unit Hold | Customer shows buying intent | 48-Hour Temporary Unit Hold | Sales Exec |
| | Cost Sheet | Unit selection & discount negotiation | Approved Cost Sheet PDF | Sales Exec / Sales Head |
| | Booking | Token payment + KYC submission | Booking Record, Allotment Letter | Sales Exec & Accounts |
| **Phase 4: Legal** | Home Loan | Allotment letter submission to bank | Bank Sanction Letter, Builder NOC | Bank, Buyer & CRM |
| | Registration | 10% payment completed | Registered Agreement for Sale | Legal, Sub-Registrar & Buyer |
| **Phase 5: Billing** | Milestone Demands | Site completes structural slab | Demand Notice + Architect Certificate | Site Eng & CRM |
| | Collections | Customer pays demand notice | Approved Receipt, Updated Ledger (SOA) | Accounts Team |
| | Brokerage Payout | Booking milestone achieved | CP Commission Voucher (less 5% TDS) | Accounts Manager |
| **Phase 6: Possession** | OC Intimation | Civic authority grants OC | Notice of Possession | CRM Manager |
| | Snagging | Customer flat inspection | Snag List & De-snagging Sign-off | Civil Team, CRM & Buyer |
| | Final Settlement | Final balance & maintenance paid | No Dues Certificate (NOC) | Accounts Manager |
| | Key Handover | NOC submitted | Keys, Possession Letter & Welcome Kit | CRM & Customer |

---
*Created for BuildERP / Realty Sales & CRM System.*
