/* Idempotent Kings Hill View migration seed (runs on production server with plain Node.js) */
const fs = require('fs');
const path = require('path');
const { randomUUID } = require('crypto');
const mysql = require('mysql2/promise');

const apiDir = path.resolve(__dirname, '..');
const rootDir = path.resolve(apiDir, '..', '..');

function readDatabaseUrlFromEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return '';
  const envText = fs.readFileSync(filePath, 'utf8');
  const dbLine = envText.split(/\r?\n/).find((l) => l.startsWith('DATABASE_URL='));
  if (!dbLine) return '';
  return dbLine.slice('DATABASE_URL='.length).trim().replace(/^['"]|['"]$/g, '');
}

let dbUrl =
  process.env.DATABASE_URL ||
  readDatabaseUrlFromEnvFile(path.join(apiDir, '.env')) ||
  readDatabaseUrlFromEnvFile(path.join(rootDir, '.env'));

if (!dbUrl) {
  const ecoPath = path.join(rootDir, 'ecosystem.config.cjs');
  if (fs.existsSync(ecoPath)) {
    try {
      const eco = require(ecoPath);
      const appsList = Array.isArray(eco?.apps) ? eco.apps : [];
      for (const a of appsList) {
        dbUrl = a?.env_production?.DATABASE_URL || a?.env?.DATABASE_URL || '';
        if (dbUrl) break;
      }
    } catch {
      // ignore
    }
  }
}

if (!dbUrl) {
  dbUrl = 'mysql://root:@localhost:3307/builderp';
}

const UNITS_DATA = [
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

function splitCustomerName(fullName) {
  const primary = (fullName || 'Customer').split('/')[0].trim() || 'Customer';
  const parts = primary.split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return { firstName: parts[0] || 'Customer', lastName: '-' };
  return {
    firstName: parts.slice(0, -1).join(' '),
    lastName: parts[parts.length - 1] || '-',
  };
}

async function main() {
  const tenantId = Number(process.env.KINGS_TENANT_ID || 4);
  const requestedSiteId = Number(process.env.KINGS_SITE_ID || 7);

  console.log(`Seeding Kings Hill View for tenantId=${tenantId}, siteId=${requestedSiteId}...`);
  const conn = await mysql.createConnection(dbUrl);

  try {
    // 1. Find Site
    let [siteRows] = await conn.execute(
      'SELECT id, name, code FROM sites WHERE tenant_id = ? AND id = ? LIMIT 1',
      [tenantId, requestedSiteId],
    );
    if (!siteRows.length) {
      [siteRows] = await conn.execute(
        'SELECT id, name, code FROM sites WHERE tenant_id = ? AND code = ? LIMIT 1',
        [tenantId, 'SITE_KHV'],
      );
    }
    if (!siteRows.length) {
      throw new Error(`Site SITE_KHV / id=${requestedSiteId} not found for tenantId=${tenantId}.`);
    }
    const siteId = siteRows[0].id;
    console.log(`Using Site ID=${siteId} (${siteRows[0].name})`);

    // 2. Project Settings
    const [settingsRows] = await conn.execute(
      'SELECT id FROM re_project_settings WHERE tenant_id = ? AND site_id = ? LIMIT 1',
      [tenantId, siteId],
    );
    if (!settingsRows.length) {
      await conn.execute(
        `INSERT INTO re_project_settings (uuid, tenant_id, site_id, rera_no, stamp_duty_pct, registration_pct, registration_cap, interest_rate_pa, gst_rate_under_construction, bank_details_text)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          randomUUID(),
          tenantId,
          siteId,
          'PR1180002601903',
          '6.0000',
          '1.0000',
          '30000.00',
          '24.0000',
          '5.0000',
          'KINGS BUILDERS AND DEVELOPERS (I) PVT. LTD.\nBANK NAME - HDFC BANK\nA/C NUMBER - 57500002120450\nIFSC CODE - HDFC0000425\nMICR CODE - 400240064\nBRANCH - CHEMBUR SION TROMBAY ROAD',
        ],
      );
    }

    // 3. Phase & Wing
    let [phaseRows] = await conn.execute(
      'SELECT id FROM re_phases WHERE tenant_id = ? AND site_id = ? LIMIT 1',
      [tenantId, siteId],
    );
    if (!phaseRows.length) {
      const [res] = await conn.execute(
        'INSERT INTO re_phases (uuid, tenant_id, site_id, name) VALUES (?, ?, ?, ?)',
        [randomUUID(), tenantId, siteId, 'Phase 1'],
      );
      phaseRows = [{ id: res.insertId }];
    }
    const phaseId = phaseRows[0].id;

    let [wingRows] = await conn.execute(
      'SELECT id FROM re_wings WHERE tenant_id = ? AND phase_id = ? LIMIT 1',
      [tenantId, phaseId],
    );
    if (!wingRows.length) {
      const [res] = await conn.execute(
        'INSERT INTO re_wings (uuid, tenant_id, phase_id, name, total_floors) VALUES (?, ?, ?, ?, ?)',
        [randomUUID(), tenantId, phaseId, 'Main Tower', 18],
      );
      wingRows = [{ id: res.insertId }];
    }
    const wingId = wingRows[0].id;

    // 4. Unit Types
    const unitTypeDefs = [
      { code: 'SHOP', name: 'Shop', category: 'COM' },
      { code: 'COM', name: 'Commercial', category: 'COM' },
      { code: '1BHK', name: '1 BHK', category: 'RES' },
      { code: '2BHK', name: '2 BHK', category: 'RES' },
      { code: '3BHK', name: '3 BHK', category: 'RES' },
      { code: 'REFUGE', name: 'Refuge Area', category: 'RES' },
      { code: 'TERRACE', name: 'Terrace', category: 'RES' },
    ];
    const unitTypeMap = new Map();
    for (const def of unitTypeDefs) {
      let [utRows] = await conn.execute(
        'SELECT id FROM re_unit_types WHERE tenant_id = ? AND code = ? LIMIT 1',
        [tenantId, def.code],
      );
      if (!utRows.length) {
        const [res] = await conn.execute(
          'INSERT INTO re_unit_types (uuid, tenant_id, code, name, category) VALUES (?, ?, ?, ?, ?)',
          [randomUUID(), tenantId, def.code, def.name, def.category],
        );
        utRows = [{ id: res.insertId }];
      }
      unitTypeMap.set(def.code, utRows[0].id);
    }

    // 5. Floors
    const floorMap = new Map();
    const uniqueFloors = Array.from(new Map(UNITS_DATA.map((u) => [u.levelNo, u.floorName])).entries());
    for (const [levelNo, floorName] of uniqueFloors) {
      let [flRows] = await conn.execute(
        'SELECT id FROM re_floors WHERE tenant_id = ? AND wing_id = ? AND level_no = ? LIMIT 1',
        [tenantId, wingId, levelNo],
      );
      if (!flRows.length) {
        const [res] = await conn.execute(
          'INSERT INTO re_floors (uuid, tenant_id, wing_id, name, level_no) VALUES (?, ?, ?, ?, ?)',
          [randomUUID(), tenantId, wingId, floorName, levelNo],
        );
        flRows = [{ id: res.insertId }];
      }
      floorMap.set(levelNo, flRows[0].id);
    }

    // 6. Payment Stages & CLP Scheme
    const payStageIds = [];
    for (let i = 0; i < PAYMENT_STAGES.length; i++) {
      const st = PAYMENT_STAGES[i];
      let [stRows] = await conn.execute(
        'SELECT id FROM re_pay_stages WHERE tenant_id = ? AND site_id = ? AND code = ? LIMIT 1',
        [tenantId, siteId, st.code],
      );
      if (!stRows.length) {
        const [res] = await conn.execute(
          `INSERT INTO re_pay_stages (uuid, tenant_id, site_id, code, name, default_pct, sequence, is_construction_linked)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [randomUUID(), tenantId, siteId, st.code, st.name, st.pct.toFixed(4), i + 1, 1],
        );
        stRows = [{ id: res.insertId }];
      }
      payStageIds.push({ id: stRows[0].id, pct: st.pct });
    }

    let [schemeRows] = await conn.execute(
      'SELECT id FROM re_schemes WHERE tenant_id = ? AND site_id = ? AND name = ? LIMIT 1',
      [tenantId, siteId, 'Construction Linked Plan (CLP)'],
    );
    if (!schemeRows.length) {
      const [res] = await conn.execute(
        'INSERT INTO re_schemes (uuid, tenant_id, site_id, name, gst_mode, active) VALUES (?, ?, ?, ?, ?, ?)',
        [randomUUID(), tenantId, siteId, 'Construction Linked Plan (CLP)', 'with', 1],
      );
      schemeRows = [{ id: res.insertId }];
      for (const ps of payStageIds) {
        await conn.execute(
          'INSERT INTO re_scheme_stages (scheme_id, pay_stage_id, pct) VALUES (?, ?, ?)',
          [schemeRows[0].id, ps.id, ps.pct.toFixed(4)],
        );
      }
    }
    const schemeId = schemeRows[0].id;

    // 7. Channel Partners
    const cpMap = new Map();
    for (const firmName of ['Elixir Realty', 'Pan Realty', 'Naveen Punjabi', 'City Space Realty']) {
      let [cpRows] = await conn.execute(
        'SELECT id FROM re_channel_partners WHERE tenant_id = ? AND firm_name = ? LIMIT 1',
        [tenantId, firmName],
      );
      if (!cpRows.length) {
        const [res] = await conn.execute(
          'INSERT INTO re_channel_partners (uuid, tenant_id, firm_name, status, tier) VALUES (?, ?, ?, ?, ?)',
          [randomUUID(), tenantId, firmName, 'active', 'gold'],
        );
        cpRows = [{ id: res.insertId }];
      }
      cpMap.set(firmName, cpRows[0].id);
    }

    // 8. Units, Bookings, Applicants, Receipts
    let createdUnits = 0;
    let createdBookings = 0;
    let bookingCounter = 1;

    for (const row of UNITS_DATA) {
      const floorId = floorMap.get(row.levelNo);
      const unitTypeId = unitTypeMap.get(row.typeCode);
      const status = row.booked ? 'booked' : row.allocation === 'Developer' ? 'available' : 'not_for_sale';

      let [unitRows] = await conn.execute(
        'SELECT id FROM re_units WHERE tenant_id = ? AND wing_id = ? AND unit_no = ? LIMIT 1',
        [tenantId, wingId, row.unitNo],
      );
      if (!unitRows.length) {
        const [res] = await conn.execute(
          `INSERT INTO re_units (uuid, tenant_id, site_id, wing_id, floor_id, unit_no, unit_type_id, carpet_area, status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            randomUUID(),
            tenantId,
            siteId,
            wingId,
            floorId,
            row.unitNo,
            unitTypeId,
            row.carpetAreaSqFt > 0 ? row.carpetAreaSqFt.toFixed(2) : null,
            status,
          ],
        );
        unitRows = [{ id: res.insertId }];
        createdUnits += 1;
      }
      const unitId = unitRows[0].id;

      if (row.booked) {
        const bookingNo = `KHV-${String(bookingCounter++).padStart(4, '0')}`;
        const [bkRows] = await conn.execute(
          'SELECT id FROM re_bookings WHERE tenant_id = ? AND unit_id = ? LIMIT 1',
          [tenantId, unitId],
        );
        if (!bkRows.length) {
          const cpId = row.booked.cpFirm ? cpMap.get(row.booked.cpFirm) ?? null : null;
          const [bkRes] = await conn.execute(
            `INSERT INTO re_bookings (uuid, tenant_id, booking_no, unit_id, cp_id, scheme_id, booking_date, area_basis, agreement_value, gst_pct, gst_amt, grand_total_incl_gst, grand_total_excl_gst, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              randomUUID(),
              tenantId,
              bookingNo,
              unitId,
              cpId,
              schemeId,
              new Date(row.booked.bookingDate),
              'carpet',
              row.booked.agreementAmt.toFixed(2),
              '5.0000',
              row.booked.gstAmt.toFixed(2),
              row.booked.totalCost.toFixed(2),
              row.booked.agreementAmt.toFixed(2),
              'booked',
            ],
          );
          const bookingId = bkRes.insertId;
          createdBookings += 1;

          const { firstName, lastName } = splitCustomerName(row.booked.customerName);
          await conn.execute(
            `INSERT INTO re_booking_applicants (uuid, tenant_id, booking_id, type, first_name, last_name)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [randomUUID(), tenantId, bookingId, 'primary', firstName, lastName],
          );

          if (row.booked.receivedAmt > 0) {
            await conn.execute(
              `INSERT INTO re_receipts (uuid, tenant_id, receipt_no, booking_id, receipt_date, against, mode, amount, status, narration)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
              [
                randomUUID(),
                tenantId,
                `RCPT-${bookingNo}`,
                bookingId,
                new Date(row.booked.bookingDate),
                'booking_token',
                'neft',
                row.booked.receivedAmt.toFixed(2),
                'passed',
                `Migrated initial receipt for ${row.unitNo}`,
              ],
            );
          }
        }
      }
    }

    console.log(`✅ Kings Hill View migration complete! Units created: ${createdUnits}, Bookings created: ${createdBookings}`);
  } finally {
    await conn.end();
  }
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('❌ Migration seed failed:', err);
    process.exit(1);
  });
