import { randomUUID } from 'crypto';
import { eq } from 'drizzle-orm';
import type { MySql2Database } from 'drizzle-orm/mysql2';
import * as schema from '../database/schema';
import {
  attendanceShifts,
  holidays,
  leaveTypes,
} from '../database/schema';

export const MAX_PHOTO_BYTES = 5 * 1024 * 1024; // 5 MB

export function detectImageExt(buffer: Buffer): 'jpg' | 'png' | 'webp' | null {
  if (buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'jpg';
  }
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return 'png';
  }
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}

/**
 * Lazily ensures a tenant has baseline Shifts, Leave Types, and Holidays rows
 * so fresh tenants and mobile clients always receive real DB records.
 */
export async function ensureTenantAttendanceDefaults(
  db: MySql2Database<typeof schema>,
  tenantId: number,
): Promise<void> {
  const existingShifts = await db
    .select({ id: attendanceShifts.id })
    .from(attendanceShifts)
    .where(eq(attendanceShifts.tenantId, tenantId))
    .limit(1);

  if (existingShifts.length === 0) {
    await db.insert(attendanceShifts).values([
      {
        uuid: randomUUID(),
        tenantId,
        code: 'GEN',
        name: 'General Shift',
        startTime: '09:00',
        endTime: '18:00',
        gracePeriodMins: 15,
        halfDayAfterMins: 120,
        minWorkHoursFullDay: '8.0',
        minWorkHoursHalfDay: '4.0',
        weeklyOffDay: 7,
        isDefault: true,
        status: 'active',
      },
      {
        uuid: randomUUID(),
        tenantId,
        code: 'MORN',
        name: 'Morning Early Shift',
        startTime: '07:00',
        endTime: '16:00',
        gracePeriodMins: 10,
        halfDayAfterMins: 120,
        minWorkHoursFullDay: '8.0',
        minWorkHoursHalfDay: '4.0',
        weeklyOffDay: 7,
        isDefault: false,
        status: 'active',
      },
    ]);
  }

  const existingLeaves = await db
    .select({ id: leaveTypes.id })
    .from(leaveTypes)
    .where(eq(leaveTypes.tenantId, tenantId))
    .limit(1);

  if (existingLeaves.length === 0) {
    await db.insert(leaveTypes).values([
      {
        uuid: randomUUID(),
        tenantId,
        code: 'CL',
        name: 'Casual Leave',
        annualQuota: 12,
        carryForwardMax: 0,
        isPaid: true,
        minNoticeDays: 1,
        requiresApproval: true,
        encashable: false,
        status: 'active',
      },
      {
        uuid: randomUUID(),
        tenantId,
        code: 'SL',
        name: 'Sick Leave',
        annualQuota: 10,
        carryForwardMax: 5,
        isPaid: true,
        minNoticeDays: 0,
        requiresApproval: true,
        encashable: false,
        status: 'active',
      },
      {
        uuid: randomUUID(),
        tenantId,
        code: 'PL',
        name: 'Privilege Leave',
        annualQuota: 18,
        carryForwardMax: 30,
        isPaid: true,
        minNoticeDays: 7,
        requiresApproval: true,
        encashable: true,
        status: 'active',
      },
      {
        uuid: randomUUID(),
        tenantId,
        code: 'LWP',
        name: 'Leave Without Pay',
        annualQuota: 99,
        carryForwardMax: 0,
        isPaid: false,
        minNoticeDays: 1,
        requiresApproval: true,
        encashable: false,
        status: 'active',
      },
    ]);
  }

  const existingHolidays = await db
    .select({ id: holidays.id })
    .from(holidays)
    .where(eq(holidays.tenantId, tenantId))
    .limit(1);

  if (existingHolidays.length === 0) {
    const currentYear = new Date().getUTCFullYear();
    await db.insert(holidays).values([
      {
        uuid: randomUUID(),
        tenantId,
        holidayDate: `${currentYear}-01-26`,
        name: 'Republic Day',
        category: 'National Holiday',
        applicableSitesLabel: 'All Sites',
        isPaid: true,
        year: currentYear,
      },
      {
        uuid: randomUUID(),
        tenantId,
        holidayDate: `${currentYear}-05-01`,
        name: 'Maharashtra Day / Labour Day',
        category: 'State Holiday',
        applicableSitesLabel: 'All Sites',
        isPaid: true,
        year: currentYear,
      },
      {
        uuid: randomUUID(),
        tenantId,
        holidayDate: `${currentYear}-08-15`,
        name: 'Independence Day',
        category: 'National Holiday',
        applicableSitesLabel: 'All Sites',
        isPaid: true,
        year: currentYear,
      },
      {
        uuid: randomUUID(),
        tenantId,
        holidayDate: `${currentYear}-10-02`,
        name: 'Gandhi Jayanti',
        category: 'National Holiday',
        applicableSitesLabel: 'All Sites',
        isPaid: true,
        year: currentYear,
      },
    ]);
  }
}

export function formatCsvCell(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}
