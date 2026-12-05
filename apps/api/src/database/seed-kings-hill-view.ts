import * as mysql from 'mysql2/promise';
import { drizzle } from 'drizzle-orm/mysql2';
import { v4 as uuidv4 } from 'uuid';
import { and, eq } from 'drizzle-orm';
import * as schema from './schema';

interface UnitSeedRow {
  floorName: string;
  levelNo: number;
  unitNo: string;
  typeCode: 'SHOP' | 'COM' | '1BHK' | '2BHK' | '3BHK' | 'REFUGE' | 'TERRACE';
  carpetAreaSqFt: number;
  allocation: 'Developer' | 'Tenant' | 'Refugee' | 'TERRACE';
  booked?: {
    cpFirm?: string;
    customerName: string;
    bookingDate: string;
    agreementAmt: number;
    gstAmt: number;
    totalCost: number;
    receivedAmt: number;
  };
}

const UNITS_DATA: UnitSeedRow[] = [
  // Ground Floor
  { floorName: 'Ground', levelNo: 0, unitNo: 'Shop 1', typeCode: 'SHOP', carpetAreaSqFt: 238.64, allocation: 'Developer' },
  { floorName: 'Ground', levelNo: 0, unitNo: 'Shop 2', typeCode: 'SHOP', carpetAreaSqFt: 166.84, allocation: 'Developer' },
  { floorName: 'Ground', levelNo: 0, unitNo: 'Shop 3', typeCode: 'SHOP', carpetAreaSqFt: 150.16, allocation: 'Developer' },
  { floorName: 'Ground', levelNo: 0, unitNo: 'Shop 4', typeCode: 'SHOP', carpetAreaSqFt: 183.53, allocation: 'Developer' },
  {
    floorName: 'Ground', levelNo: 0, unitNo: 'Shop 5', typeCode: 'SHOP', carpetAreaSqFt: 183.53, allocation: 'Developer',
    booked: { customerName: 'Bhausaheb Maruti Jadhav', bookingDate: '2026-10-25', agreementAmt: 8762000, gstAmt: 438100, totalCost: 9200100, receivedAmt: 100000 },
  },
  { floorName: 'Ground', levelNo: 0, unitNo: 'Shop 6', typeCode: 'SHOP', carpetAreaSqFt: 150.16, allocation: 'Developer' },
  { floorName: 'Ground', levelNo: 0, unitNo: 'Shop 7', typeCode: 'SHOP', carpetAreaSqFt: 166.95, allocation: 'Developer' },
  {
    floorName: 'Ground', levelNo: 0, unitNo: 'Shop 8', typeCode: 'SHOP', carpetAreaSqFt: 238.75, allocation: 'Developer',
    booked: { cpFirm: 'Elixir Realty', customerName: 'Sanjaykumar Gupta / Rahul Gupta', bookingDate: '2026-10-31', agreementAmt: 9523810, gstAmt: 476190.5, totalCost: 10000000.5, receivedAmt: 300000 },
  },

  // 1st Floor
  { floorName: '1st', levelNo: 1, unitNo: '101', typeCode: 'COM', carpetAreaSqFt: 1663.79, allocation: 'Developer' },
  { floorName: '1st', levelNo: 1, unitNo: '102', typeCode: 'COM', carpetAreaSqFt: 0, allocation: 'Developer' },
  { floorName: '1st', levelNo: 1, unitNo: '103', typeCode: 'COM', carpetAreaSqFt: 0, allocation: 'Developer' },
  { floorName: '1st', levelNo: 1, unitNo: '104', typeCode: 'COM', carpetAreaSqFt: 0, allocation: 'Developer' },
  { floorName: '1st', levelNo: 1, unitNo: '105', typeCode: 'COM', carpetAreaSqFt: 0, allocation: 'Developer' },

  // 2nd Floor
  { floorName: '2nd', levelNo: 2, unitNo: '201', typeCode: '3BHK', carpetAreaSqFt: 674.47, allocation: 'Tenant' },
  { floorName: '2nd', levelNo: 2, unitNo: '202', typeCode: '3BHK', carpetAreaSqFt: 674.47, allocation: 'Tenant' },
  { floorName: '2nd', levelNo: 2, unitNo: '203', typeCode: '2BHK', carpetAreaSqFt: 453.38, allocation: 'Tenant' },
  { floorName: '2nd', levelNo: 2, unitNo: '204', typeCode: '2BHK', carpetAreaSqFt: 453.38, allocation: 'Tenant' },
  { floorName: '2nd', levelNo: 2, unitNo: '205', typeCode: '1BHK', carpetAreaSqFt: 410.75, allocation: 'Developer' },

  // 3rd Floor
  { floorName: '3rd', levelNo: 3, unitNo: '301', typeCode: '3BHK', carpetAreaSqFt: 674.47, allocation: 'Tenant' },
  { floorName: '3rd', levelNo: 3, unitNo: '302', typeCode: '3BHK', carpetAreaSqFt: 674.47, allocation: 'Tenant' },
  { floorName: '3rd', levelNo: 3, unitNo: '303', typeCode: '2BHK', carpetAreaSqFt: 453.38, allocation: 'Tenant' },
  { floorName: '3rd', levelNo: 3, unitNo: '304', typeCode: '2BHK', carpetAreaSqFt: 453.38, allocation: 'Tenant' },
  { floorName: '3rd', levelNo: 3, unitNo: '305', typeCode: '1BHK', carpetAreaSqFt: 410.75, allocation: 'Developer' },

  // 4th Floor
  { floorName: '4th', levelNo: 4, unitNo: '401', typeCode: '3BHK', carpetAreaSqFt: 674.47, allocation: 'Developer' },
  { floorName: '4th', levelNo: 4, unitNo: '402', typeCode: '3BHK', carpetAreaSqFt: 674.47, allocation: 'Tenant' },
  { floorName: '4th', levelNo: 4, unitNo: '403', typeCode: '2BHK', carpetAreaSqFt: 453.38, allocation: 'Tenant' },
  { floorName: '4th', levelNo: 4, unitNo: '404', typeCode: '2BHK', carpetAreaSqFt: 453.38, allocation: 'Tenant' },
  { floorName: '4th', levelNo: 4, unitNo: '405', typeCode: '1BHK', carpetAreaSqFt: 410.75, allocation: 'Developer' },

  // 5th Floor
  { floorName: '5th', levelNo: 5, unitNo: '501', typeCode: '3BHK', carpetAreaSqFt: 674.47, allocation: 'Tenant' },
  { floorName: '5th', levelNo: 5, unitNo: '502', typeCode: '3BHK', carpetAreaSqFt: 674.47, allocation: 'Tenant' },
  { floorName: '5th', levelNo: 5, unitNo: '503', typeCode: '2BHK', carpetAreaSqFt: 453.38, allocation: 'Tenant' },
  { floorName: '5th', levelNo: 5, unitNo: '504', typeCode: '2BHK', carpetAreaSqFt: 453.38, allocation: 'Tenant' },
  { floorName: '5th', levelNo: 5, unitNo: '505', typeCode: '1BHK', carpetAreaSqFt: 410.75, allocation: 'Developer' },

  // 6th Floor
  { floorName: '6th', levelNo: 6, unitNo: '601', typeCode: '3BHK', carpetAreaSqFt: 674.47, allocation: 'Tenant' },
  { floorName: '6th', levelNo: 6, unitNo: '602', typeCode: '3BHK', carpetAreaSqFt: 674.47, allocation: 'Tenant' },
  { floorName: '6th', levelNo: 6, unitNo: '603', typeCode: '2BHK', carpetAreaSqFt: 453.38, allocation: 'Tenant' },
  { floorName: '6th', levelNo: 6, unitNo: '604', typeCode: '2BHK', carpetAreaSqFt: 453.38, allocation: 'Tenant' },
  { floorName: '6th', levelNo: 6, unitNo: '605', typeCode: '1BHK', carpetAreaSqFt: 410.75, allocation: 'Developer' },

  // 7th Floor
  { floorName: '7th', levelNo: 7, unitNo: '701', typeCode: 'REFUGE', carpetAreaSqFt: 0, allocation: 'Refugee' },
  { floorName: '7th', levelNo: 7, unitNo: '702', typeCode: '2BHK', carpetAreaSqFt: 537.55, allocation: 'Developer' },
  { floorName: '7th', levelNo: 7, unitNo: '703', typeCode: '1BHK', carpetAreaSqFt: 378.68, allocation: 'Developer' },
  { floorName: '7th', levelNo: 7, unitNo: '704', typeCode: '1BHK', carpetAreaSqFt: 378.68, allocation: 'Developer' },
  { floorName: '7th', levelNo: 7, unitNo: '705', typeCode: '1BHK', carpetAreaSqFt: 410.75, allocation: 'Developer' },

  // 8th Floor
  { floorName: '8th', levelNo: 8, unitNo: '801', typeCode: '2BHK', carpetAreaSqFt: 517.75, allocation: 'Developer' },
  {
    floorName: '8th', levelNo: 8, unitNo: '802', typeCode: '2BHK', carpetAreaSqFt: 517.75, allocation: 'Developer',
    booked: { customerName: 'Mugdha Parab / Ankita Parab', bookingDate: '2026-05-16', agreementAmt: 12096000, gstAmt: 604800, totalCost: 12700800, receivedAmt: 4000010 },
  },
  { floorName: '8th', levelNo: 8, unitNo: '803', typeCode: '1BHK', carpetAreaSqFt: 378.68, allocation: 'Developer' },
  { floorName: '8th', levelNo: 8, unitNo: '804', typeCode: '1BHK', carpetAreaSqFt: 378.68, allocation: 'Developer' },
  { floorName: '8th', levelNo: 8, unitNo: '805', typeCode: '1BHK', carpetAreaSqFt: 410.75, allocation: 'Developer' },

  // 9th Floor
  {
    floorName: '9th', levelNo: 9, unitNo: '901', typeCode: '2BHK', carpetAreaSqFt: 517.75, allocation: 'Developer',
    booked: { cpFirm: 'Elixir Realty', customerName: 'Adesh Anant Kadam', bookingDate: '2026-11-14', agreementAmt: 12381000, gstAmt: 619050, totalCost: 13000050, receivedAmt: 100000 },
  },
  { floorName: '9th', levelNo: 9, unitNo: '902', typeCode: '2BHK', carpetAreaSqFt: 517.75, allocation: 'Developer' },
  { floorName: '9th', levelNo: 9, unitNo: '903', typeCode: '1BHK', carpetAreaSqFt: 378.68, allocation: 'Developer' },
  { floorName: '9th', levelNo: 9, unitNo: '904', typeCode: '1BHK', carpetAreaSqFt: 378.68, allocation: 'Developer' },
  { floorName: '9th', levelNo: 9, unitNo: '905', typeCode: '1BHK', carpetAreaSqFt: 410.75, allocation: 'Developer' },

  // 10th Floor
  { floorName: '10th', levelNo: 10, unitNo: '1001', typeCode: '2BHK', carpetAreaSqFt: 517.75, allocation: 'Developer' },
  { floorName: '10th', levelNo: 10, unitNo: '1002', typeCode: '2BHK', carpetAreaSqFt: 517.75, allocation: 'Developer' },
  { floorName: '10th', levelNo: 10, unitNo: '1003', typeCode: '1BHK', carpetAreaSqFt: 378.68, allocation: 'Developer' },
  { floorName: '10th', levelNo: 10, unitNo: '1004', typeCode: '1BHK', carpetAreaSqFt: 378.68, allocation: 'Developer' },
  { floorName: '10th', levelNo: 10, unitNo: '1005', typeCode: '1BHK', carpetAreaSqFt: 410.75, allocation: 'Developer' },

  // 11th Floor
  {
    floorName: '11th', levelNo: 11, unitNo: '1101', typeCode: '2BHK', carpetAreaSqFt: 517.75, allocation: 'Developer',
    booked: { customerName: 'Omkar Dinesh Naik', bookingDate: '2026-06-30', agreementAmt: 11715000, gstAmt: 585750, totalCost: 12300750, receivedAmt: 300000 },
  },
  { floorName: '11th', levelNo: 11, unitNo: '1102', typeCode: '2BHK', carpetAreaSqFt: 517.75, allocation: 'Developer' },
  {
    floorName: '11th', levelNo: 11, unitNo: '1103', typeCode: '1BHK', carpetAreaSqFt: 378.68, allocation: 'Developer',
    booked: { cpFirm: 'Pan Realty', customerName: 'Anilkumar Rajnarayan Pal', bookingDate: '2026-11-01', agreementAmt: 8761905, gstAmt: 438095.25, totalCost: 9200000.25, receivedAmt: 100000 },
  },
  { floorName: '11th', levelNo: 11, unitNo: '1104', typeCode: '1BHK', carpetAreaSqFt: 378.68, allocation: 'Developer' },
  { floorName: '11th', levelNo: 11, unitNo: '1105', typeCode: '1BHK', carpetAreaSqFt: 410.75, allocation: 'Developer' },

  // 12th Floor
  { floorName: '12th', levelNo: 12, unitNo: '1201', typeCode: '2BHK', carpetAreaSqFt: 517.75, allocation: 'Developer' },
  { floorName: '12th', levelNo: 12, unitNo: '1202', typeCode: '2BHK', carpetAreaSqFt: 517.75, allocation: 'Developer' },
  {
    floorName: '12th', levelNo: 12, unitNo: '1203', typeCode: '1BHK', carpetAreaSqFt: 378.68, allocation: 'Developer',
    booked: { cpFirm: 'Naveen Punjabi', customerName: 'Deepak Saswade / Jayesh Saswade', bookingDate: '2026-10-19', agreementAmt: 8857150, gstAmt: 442857.5, totalCost: 9300007.5, receivedAmt: 2250000 },
  },
  { floorName: '12th', levelNo: 12, unitNo: '1204', typeCode: '1BHK', carpetAreaSqFt: 378.68, allocation: 'Developer' },
  {
    floorName: '12th', levelNo: 12, unitNo: '1205', typeCode: '1BHK', carpetAreaSqFt: 410.75, allocation: 'Developer',
    booked: { customerName: 'Nilesh Bangar / Sunil Bangar', bookingDate: '2026-11-18', agreementAmt: 9524000, gstAmt: 476200, totalCost: 10000200, receivedAmt: 50000 },
  },

  // 13th Floor
  { floorName: '13th', levelNo: 13, unitNo: '1301', typeCode: '2BHK', carpetAreaSqFt: 517.75, allocation: 'Developer' },
  { floorName: '13th', levelNo: 13, unitNo: '1302', typeCode: '2BHK', carpetAreaSqFt: 517.75, allocation: 'Developer' },
  {
    floorName: '13th', levelNo: 13, unitNo: '1303', typeCode: '1BHK', carpetAreaSqFt: 378.68, allocation: 'Developer',
    booked: { customerName: 'Jyotsna Gire / Umesh Gire', bookingDate: '2026-09-05', agreementAmt: 8761904.76, gstAmt: 438095.24, totalCost: 9200000, receivedAmt: 1800000 },
  },
  { floorName: '13th', levelNo: 13, unitNo: '1304', typeCode: '1BHK', carpetAreaSqFt: 378.68, allocation: 'Developer' },
  { floorName: '13th', levelNo: 13, unitNo: '1305', typeCode: '1BHK', carpetAreaSqFt: 410.75, allocation: 'Developer' },

  // 14th Floor
  { floorName: '14th', levelNo: 14, unitNo: '1401', typeCode: 'REFUGE', carpetAreaSqFt: 0, allocation: 'Refugee' },
  {
    floorName: '14th', levelNo: 14, unitNo: '1402', typeCode: '2BHK', carpetAreaSqFt: 621.51, allocation: 'Developer',
    booked: { customerName: 'Pending Customer (1402)', bookingDate: '2026-11-01', agreementAmt: 8809524, gstAmt: 440476.2, totalCost: 9250000.2, receivedAmt: 100000 },
  },
  {
    floorName: '14th', levelNo: 14, unitNo: '1403', typeCode: '1BHK', carpetAreaSqFt: 378.68, allocation: 'Developer',
    booked: { cpFirm: 'Naveen Punjabi', customerName: 'Pooja Bhagde', bookingDate: '2026-10-11', agreementAmt: 0, gstAmt: 0, totalCost: 0, receivedAmt: 100000 },
  },
  { floorName: '14th', levelNo: 14, unitNo: '1404', typeCode: '1BHK', carpetAreaSqFt: 378.68, allocation: 'Developer' },
  {
    floorName: '14th', levelNo: 14, unitNo: '1405', typeCode: '1BHK', carpetAreaSqFt: 410.75, allocation: 'Developer',
    booked: { cpFirm: 'Elixir Realty', customerName: 'Amey Murkar / Aditi Jadhav', bookingDate: '2026-11-14', agreementAmt: 9333334, gstAmt: 466666.7, totalCost: 9800000.7, receivedAmt: 100000 },
  },

  // 15th Floor
  {
    floorName: '15th', levelNo: 15, unitNo: '1501', typeCode: '2BHK', carpetAreaSqFt: 517.75, allocation: 'Developer',
    booked: { cpFirm: 'Elixir Realty', customerName: 'Kranti Ravikant Patil', bookingDate: '2026-10-06', agreementAmt: 12523800, gstAmt: 476200, totalCost: 13000000, receivedAmt: 500000 },
  },
  { floorName: '15th', levelNo: 15, unitNo: '1502', typeCode: '2BHK', carpetAreaSqFt: 517.75, allocation: 'Developer' },
  {
    floorName: '15th', levelNo: 15, unitNo: '1503', typeCode: '1BHK', carpetAreaSqFt: 378.68, allocation: 'Developer',
    booked: { cpFirm: 'City Space Realty', customerName: 'Simon Bhaskar Hosahali', bookingDate: '2026-09-14', agreementAmt: 8761904.76, gstAmt: 438095.24, totalCost: 9200000, receivedAmt: 1550000 },
  },
  { floorName: '15th', levelNo: 15, unitNo: '1504', typeCode: '1BHK', carpetAreaSqFt: 378.68, allocation: 'Developer' },
  { floorName: '15th', levelNo: 15, unitNo: '1505', typeCode: '1BHK', carpetAreaSqFt: 410.75, allocation: 'Developer' },

  // 16th Floor
  { floorName: '16th', levelNo: 16, unitNo: '1601', typeCode: '2BHK', carpetAreaSqFt: 517.75, allocation: 'Developer' },
  { floorName: '16th', levelNo: 16, unitNo: '1602', typeCode: '2BHK', carpetAreaSqFt: 517.75, allocation: 'Developer' },
  { floorName: '16th', levelNo: 16, unitNo: '1603', typeCode: '1BHK', carpetAreaSqFt: 378.68, allocation: 'Developer' },
  { floorName: '16th', levelNo: 16, unitNo: '1604', typeCode: '1BHK', carpetAreaSqFt: 378.68, allocation: 'Developer' },
  { floorName: '16th', levelNo: 16, unitNo: '1605', typeCode: '1BHK', carpetAreaSqFt: 410.75, allocation: 'Developer' },

  // 17th Floor
  { floorName: '17th', levelNo: 17, unitNo: '1701', typeCode: 'TERRACE', carpetAreaSqFt: 0, allocation: 'TERRACE' },
  { floorName: '17th', levelNo: 17, unitNo: '1702', typeCode: 'TERRACE', carpetAreaSqFt: 0, allocation: 'TERRACE' },
  { floorName: '17th', levelNo: 17, unitNo: '1703', typeCode: '1BHK', carpetAreaSqFt: 378.68, allocation: 'Tenant' },
  { floorName: '17th', levelNo: 17, unitNo: '1704', typeCode: '1BHK', carpetAreaSqFt: 378.68, allocation: 'Tenant' },
  { floorName: '17th', levelNo: 17, unitNo: '1705', typeCode: '1BHK', carpetAreaSqFt: 385.67, allocation: 'Developer' },
];

const PAYMENT_STAGES = [
  { code: 'ST01', name: 'Call Money', pct: 13 },
  { code: 'ST02', name: 'On Registration', pct: 10 },
  { code: 'ST03', name: 'Commencement of Plinth', pct: 17 },
  { code: 'ST04', name: 'On Commencement of 1st Slab', pct: 4 },
  { code: 'ST05', name: 'On Commencement of 3rd Slab', pct: 4 },
  { code: 'ST06', name: 'On Commencement of 5th Slab', pct: 4 },
  { code: 'ST07', name: 'On Commencement of 7th Slab', pct: 4 },
  { code: 'ST08', name: 'On Commencement of 9th Slab', pct: 4 },
  { code: 'ST09', name: 'On Commencement of 11th Slab', pct: 4 },
  { code: 'ST10', name: 'On Commencement of 13th Slab', pct: 4 },
  { code: 'ST11', name: 'On Commencement of 15th Slab', pct: 4 },
  { code: 'ST12', name: 'On Commencement of 17th Slab', pct: 4 },
  { code: 'ST13', name: 'On Commencement of 19th Slab', pct: 4 },
  { code: 'ST14', name: 'On Commencement of 21st Slab', pct: 4 },
  { code: 'ST15', name: 'On Commencement of 23rd Slab', pct: 4 },
  { code: 'ST16', name: 'Internal Masonry', pct: 2 },
  { code: 'ST17', name: 'External Masonry', pct: 2 },
  { code: 'ST18', name: 'Internal Plaster', pct: 2 },
  { code: 'ST19', name: 'External Plaster', pct: 2 },
  { code: 'ST20', name: 'On Installation of Lift', pct: 2 },
  { code: 'ST21', name: 'Possession', pct: 2 },
];

function splitCustomerName(fullName: string): { firstName: string; lastName: string } {
  const primary = (fullName || 'Customer').split('/')[0]?.trim() || 'Customer';
  const parts = primary.split(/\s+/).filter(Boolean);
  if (parts.length <= 1) {
    return { firstName: parts[0] || 'Customer', lastName: '-' };
  }
  return {
    firstName: parts.slice(0, -1).join(' '),
    lastName: parts[parts.length - 1] || '-',
  };
}

export async function seedKingsHillView() {
  const connectionUrl = process.env['DATABASE_URL'] || 'mysql://root:@localhost:3307/builderp';
  const tenantId = Number(process.env['KINGS_TENANT_ID'] || 4);
  const requestedSiteId = Number(process.env['KINGS_SITE_ID'] || 7);

  console.log(`Seeding Kings Hill View for tenantId=${tenantId}, siteId=${requestedSiteId}...`);
  const pool = mysql.createPool({ uri: connectionUrl });
  const db = drizzle(pool, { schema, mode: 'default' });

  try {
    // 1. Verify Site exists
    let site = await db.query.sites.findFirst({
      where: and(eq(schema.sites.tenantId, tenantId), eq(schema.sites.id, requestedSiteId)),
    });
    if (!site) {
      site = await db.query.sites.findFirst({
        where: and(eq(schema.sites.tenantId, tenantId), eq(schema.sites.code, 'SITE_KHV')),
      });
    }
    if (!site) {
      throw new Error(`Site SITE_KHV / id=${requestedSiteId} not found for tenantId=${tenantId}.`);
    }
    const siteId = site.id;
    console.log(`Using Site ID=${siteId} (${site.name})`);

    // 2. Project Settings
    const existingSettings = await db.query.reProjectSettings.findFirst({
      where: and(
        eq(schema.reProjectSettings.tenantId, tenantId),
        eq(schema.reProjectSettings.siteId, siteId),
      ),
    });
    if (!existingSettings) {
      await db.insert(schema.reProjectSettings).values({
        uuid: uuidv4(),
        tenantId,
        siteId,
        reraNo: 'PR1180002601903',
        stampDutyPct: '6.0000',
        registrationPct: '1.0000',
        registrationCap: '30000.00',
        interestRatePa: '24.0000',
        gstRateUnderConstruction: '5.0000',
        bankDetailsText:
          'KINGS BUILDERS AND DEVELOPERS (I) PVT. LTD.\nBANK NAME - HDFC BANK\nA/C NUMBER - 57500002120450\nIFSC CODE - HDFC0000425\nMICR CODE - 400240064\nBRANCH - CHEMBUR SION TROMBAY ROAD',
      });
    }

    // 3. Phase & Wing
    let phase = await db.query.rePhases.findFirst({
      where: and(eq(schema.rePhases.tenantId, tenantId), eq(schema.rePhases.siteId, siteId)),
    });
    if (!phase) {
      await db.insert(schema.rePhases).values({
        uuid: uuidv4(),
        tenantId,
        siteId,
        name: 'Phase 1',
      });
      phase = (await db.query.rePhases.findFirst({
        where: and(eq(schema.rePhases.tenantId, tenantId), eq(schema.rePhases.siteId, siteId)),
      }))!;
    }

    let wing = await db.query.reWings.findFirst({
      where: and(eq(schema.reWings.tenantId, tenantId), eq(schema.reWings.phaseId, phase.id)),
    });
    if (!wing) {
      await db.insert(schema.reWings).values({
        uuid: uuidv4(),
        tenantId,
        phaseId: phase.id,
        name: 'Main Tower',
        totalFloors: 18,
      });
      wing = (await db.query.reWings.findFirst({
        where: and(eq(schema.reWings.tenantId, tenantId), eq(schema.reWings.phaseId, phase.id)),
      }))!;
    }

    // 4. Unit Types
    const unitTypeDefs: Array<{ code: UnitSeedRow['typeCode']; name: string; category: 'RES' | 'COM' }> = [
      { code: 'SHOP', name: 'Shop', category: 'COM' },
      { code: 'COM', name: 'Commercial', category: 'COM' },
      { code: '1BHK', name: '1 BHK', category: 'RES' },
      { code: '2BHK', name: '2 BHK', category: 'RES' },
      { code: '3BHK', name: '3 BHK', category: 'RES' },
      { code: 'REFUGE', name: 'Refuge Area', category: 'RES' },
      { code: 'TERRACE', name: 'Terrace', category: 'RES' },
    ];
    const unitTypeMap = new Map<string, number>();
    for (const def of unitTypeDefs) {
      let ut = await db.query.reUnitTypes.findFirst({
        where: and(eq(schema.reUnitTypes.tenantId, tenantId), eq(schema.reUnitTypes.code, def.code)),
      });
      if (!ut) {
        await db.insert(schema.reUnitTypes).values({
          uuid: uuidv4(),
          tenantId,
          code: def.code,
          name: def.name,
          category: def.category,
        });
        ut = (await db.query.reUnitTypes.findFirst({
          where: and(eq(schema.reUnitTypes.tenantId, tenantId), eq(schema.reUnitTypes.code, def.code)),
        }))!;
      }
      unitTypeMap.set(def.code, ut.id);
    }

    // 5. Floors
    const floorMap = new Map<number, number>();
    const uniqueFloors = Array.from(
      new Map(UNITS_DATA.map((u) => [u.levelNo, u.floorName])).entries(),
    );
    for (const [levelNo, floorName] of uniqueFloors) {
      let floor = await db.query.reFloors.findFirst({
        where: and(
          eq(schema.reFloors.tenantId, tenantId),
          eq(schema.reFloors.wingId, wing.id),
          eq(schema.reFloors.levelNo, levelNo),
        ),
      });
      if (!floor) {
        await db.insert(schema.reFloors).values({
          uuid: uuidv4(),
          tenantId,
          wingId: wing.id,
          name: floorName,
          levelNo,
        });
        floor = (await db.query.reFloors.findFirst({
          where: and(
            eq(schema.reFloors.tenantId, tenantId),
            eq(schema.reFloors.wingId, wing.id),
            eq(schema.reFloors.levelNo, levelNo),
          ),
        }))!;
      }
      floorMap.set(levelNo, floor.id);
    }

    // 6. Payment Stages & CLP Scheme
    const payStageIds: Array<{ id: number; pct: number }> = [];
    for (let i = 0; i < PAYMENT_STAGES.length; i++) {
      const st = PAYMENT_STAGES[i]!;
      let existingStage = await db.query.rePayStages.findFirst({
        where: and(
          eq(schema.rePayStages.tenantId, tenantId),
          eq(schema.rePayStages.siteId, siteId),
          eq(schema.rePayStages.code, st.code),
        ),
      });
      if (!existingStage) {
        await db.insert(schema.rePayStages).values({
          uuid: uuidv4(),
          tenantId,
          siteId,
          code: st.code,
          name: st.name,
          defaultPct: st.pct.toFixed(4),
          sequence: i + 1,
          isConstructionLinked: true,
        });
        existingStage = (await db.query.rePayStages.findFirst({
          where: and(
            eq(schema.rePayStages.tenantId, tenantId),
            eq(schema.rePayStages.siteId, siteId),
            eq(schema.rePayStages.code, st.code),
          ),
        }))!;
      }
      payStageIds.push({ id: existingStage.id, pct: st.pct });
    }

    let scheme = await db.query.reSchemes.findFirst({
      where: and(
        eq(schema.reSchemes.tenantId, tenantId),
        eq(schema.reSchemes.siteId, siteId),
        eq(schema.reSchemes.name, 'Construction Linked Plan (CLP)'),
      ),
    });
    if (!scheme) {
      await db.insert(schema.reSchemes).values({
        uuid: uuidv4(),
        tenantId,
        siteId,
        name: 'Construction Linked Plan (CLP)',
        gstMode: 'with',
        active: true,
      });
      scheme = (await db.query.reSchemes.findFirst({
        where: and(
          eq(schema.reSchemes.tenantId, tenantId),
          eq(schema.reSchemes.siteId, siteId),
          eq(schema.reSchemes.name, 'Construction Linked Plan (CLP)'),
        ),
      }))!;
      for (const ps of payStageIds) {
        await db.insert(schema.reSchemeStages).values({
          schemeId: scheme.id,
          payStageId: ps.id,
          pct: ps.pct.toFixed(4),
        });
      }
    }

    // 7. Channel Partners
    const cpFirms = ['Elixir Realty', 'Pan Realty', 'Naveen Punjabi', 'City Space Realty'];
    const cpMap = new Map<string, number>();
    for (const firmName of cpFirms) {
      let cp = await db.query.reChannelPartners.findFirst({
        where: and(
          eq(schema.reChannelPartners.tenantId, tenantId),
          eq(schema.reChannelPartners.firmName, firmName),
        ),
      });
      if (!cp) {
        await db.insert(schema.reChannelPartners).values({
          uuid: uuidv4(),
          tenantId,
          firmName,
          status: 'active',
          tier: 'gold',
        });
        cp = (await db.query.reChannelPartners.findFirst({
          where: and(
            eq(schema.reChannelPartners.tenantId, tenantId),
            eq(schema.reChannelPartners.firmName, firmName),
          ),
        }))!;
      }
      cpMap.set(firmName, cp.id);
    }

    // 8. Units + Bookings + Receipts
    let createdUnits = 0;
    let createdBookings = 0;
    let bookingCounter = 1;

    for (const row of UNITS_DATA) {
      const floorId = floorMap.get(row.levelNo)!;
      const unitTypeId = unitTypeMap.get(row.typeCode)!;
      const status = row.booked
        ? 'booked'
        : row.allocation === 'Developer'
          ? 'available'
          : 'not_for_sale';

      let unit = await db.query.reUnits.findFirst({
        where: and(
          eq(schema.reUnits.tenantId, tenantId),
          eq(schema.reUnits.wingId, wing.id),
          eq(schema.reUnits.unitNo, row.unitNo),
        ),
      });

      if (!unit) {
        await db.insert(schema.reUnits).values({
          uuid: uuidv4(),
          tenantId,
          siteId,
          wingId: wing.id,
          floorId,
          unitNo: row.unitNo,
          unitTypeId,
          carpetArea: row.carpetAreaSqFt > 0 ? row.carpetAreaSqFt.toFixed(2) : null,
          status,
        });
        unit = (await db.query.reUnits.findFirst({
          where: and(
            eq(schema.reUnits.tenantId, tenantId),
            eq(schema.reUnits.wingId, wing.id),
            eq(schema.reUnits.unitNo, row.unitNo),
          ),
        }))!;
        createdUnits += 1;
      }

      if (row.booked) {
        const bookingNo = `KHV-${String(bookingCounter++).padStart(4, '0')}`;
        let booking = await db.query.reBookings.findFirst({
          where: and(
            eq(schema.reBookings.tenantId, tenantId),
            eq(schema.reBookings.unitId, unit.id),
          ),
        });

        if (!booking) {
          const cpId = row.booked.cpFirm ? cpMap.get(row.booked.cpFirm) ?? null : null;
          await db.insert(schema.reBookings).values({
            uuid: uuidv4(),
            tenantId,
            bookingNo,
            unitId: unit.id,
            cpId,
            schemeId: scheme.id,
            bookingDate: new Date(row.booked.bookingDate),
            areaBasis: 'carpet',
            agreementValue: row.booked.agreementAmt.toFixed(2),
            gstPct: '5.0000',
            gstAmt: row.booked.gstAmt.toFixed(2),
            grandTotalInclGst: row.booked.totalCost.toFixed(2),
            grandTotalExclGst: row.booked.agreementAmt.toFixed(2),
            status: 'booked',
          });
          booking = (await db.query.reBookings.findFirst({
            where: and(
              eq(schema.reBookings.tenantId, tenantId),
              eq(schema.reBookings.bookingNo, bookingNo),
            ),
          }))!;
          createdBookings += 1;

          const { firstName, lastName } = splitCustomerName(row.booked.customerName);
          await db.insert(schema.reBookingApplicants).values({
            uuid: uuidv4(),
            tenantId,
            bookingId: booking.id,
            type: 'primary',
            firstName,
            lastName,
          });

          if (row.booked.receivedAmt > 0) {
            await db.insert(schema.reReceipts).values({
              uuid: uuidv4(),
              tenantId,
              receiptNo: `RCPT-${bookingNo}`,
              bookingId: booking.id,
              receiptDate: new Date(row.booked.bookingDate),
              against: 'booking_token',
              mode: 'neft',
              amount: row.booked.receivedAmt.toFixed(2),
              status: 'passed',
              narration: `Migrated initial receipt for ${row.unitNo}`,
            });
          }
        }
      }
    }

    console.log(
      `✅ Kings Hill View migration complete! Units created: ${createdUnits}, Bookings created: ${createdBookings}`,
    );
  } finally {
    await pool.end();
  }
}

if (require.main === module) {
  seedKingsHillView()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('❌ Migration seed failed:', err);
      process.exit(1);
    });
}
