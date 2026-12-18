import { BadRequestException, ForbiddenException } from '@nestjs/common';
import {
  computeMonthlyEmployeeSummaries,
  parseWeeklyOffDays,
  serializeWeeklyOffDays,
  ShiftRule,
} from './trushift-muster.util';
import { TrushiftAdminService } from './trushift-admin.service';
import { TenantContext } from '../common/middleware/tenant.middleware';

const DEFAULT_SHIFT: ShiftRule = {
  id: 1,
  code: 'GEN',
  name: 'General Site Shift',
  startTime: '09:00',
  endTime: '18:00',
  gracePeriodMins: 15,
  halfDayAfterMins: 120,
  minWorkHoursFullDay: 8,
  minWorkHoursHalfDay: 4,
  weeklyOffDay: 7,
};

const TENANT: TenantContext = {
  id: 1,
  uuid: 'tenant-1',
  name: 'Kings Builders',
  slug: 'kings',
  status: 'active',
  plan: 'enterprise',
  mfaEnabled: false,
  primaryColor: '#c5a04e',
  logoUrl: null,
};

describe('TrushiftAdminService & Muster Calculations', () => {
  it('calculates Present, Late, Half Day, Paid Leave, Holiday, and Weekly Off day statuses accurately', () => {
    const days = computeMonthlyEmployeeSummaries({
      monthKey: '2026-12',
      shift: DEFAULT_SHIFT,
      punches: [
        // 2026-12-01 (Tue): On-time 09:05 IST -> 18:10 IST (Present)
        {
          uuid: 'u1',
          userId: 6,
          siteId: 1,
          punchType: 'check_in',
          punchedAt: new Date('2026-12-01T09:05:00+05:30'),
          distanceMeters: 12,
          geofenceVerified: true,
          photoUrl: 'https://res.cloudinary.com/demo/image/upload/p1.jpg',
          remarks: null,
        },
        {
          uuid: 'u2',
          userId: 6,
          siteId: 1,
          punchType: 'check_out',
          punchedAt: new Date('2026-12-01T18:10:00+05:30'),
          distanceMeters: 14,
          geofenceVerified: true,
          photoUrl: 'https://res.cloudinary.com/demo/image/upload/p2.jpg',
          remarks: null,
        },
        // 2026-12-02 (Wed): Late 09:40 IST -> 18:00 IST (Late)
        {
          uuid: 'u3',
          userId: 6,
          siteId: 1,
          punchType: 'check_in',
          punchedAt: new Date('2026-12-02T09:40:00+05:30'),
          distanceMeters: 10,
          geofenceVerified: true,
          photoUrl: 'https://res.cloudinary.com/demo/image/upload/p3.jpg',
          remarks: null,
        },
        {
          uuid: 'u4',
          userId: 6,
          siteId: 1,
          punchType: 'check_out',
          punchedAt: new Date('2026-12-02T18:00:00+05:30'),
          distanceMeters: 10,
          geofenceVerified: true,
          photoUrl: 'https://res.cloudinary.com/demo/image/upload/p4.jpg',
          remarks: null,
        },
        // 2026-12-03 (Thu): 09:00 -> 13:30 IST (4.5h = Half Day)
        {
          uuid: 'u5',
          userId: 6,
          siteId: 1,
          punchType: 'check_in',
          punchedAt: new Date('2026-12-03T09:00:00+05:30'),
          distanceMeters: 10,
          geofenceVerified: true,
          photoUrl: 'https://res.cloudinary.com/demo/image/upload/p5.jpg',
          remarks: null,
        },
        {
          uuid: 'u6',
          userId: 6,
          siteId: 1,
          punchType: 'check_out',
          punchedAt: new Date('2026-12-03T13:30:00+05:30'),
          distanceMeters: 10,
          geofenceVerified: true,
          photoUrl: 'https://res.cloudinary.com/demo/image/upload/p6.jpg',
          remarks: null,
        },
      ],
      holidays: [{ holidayDate: '2026-12-25', name: 'Christmas', siteId: null, isPaid: true }],
      approvedLeaves: [
        {
          fromDate: '2026-12-04',
          toDate: '2026-12-04',
          daysCount: 1,
          halfDayPart: null,
          leaveCode: 'CL',
          isPaid: true,
        },
      ],
      userSiteIds: [1],
      now: new Date('2026-12-26T18:00:00+05:30'),
    });

    const byDate = new Map(days.map((d) => [d.date, d]));
    expect(byDate.get('2026-12-01')?.status).toBe('present');
    expect(byDate.get('2026-12-01')?.code).toBe('P');
    expect(byDate.get('2026-12-02')?.status).toBe('late');
    expect(byDate.get('2026-12-02')?.code).toBe('LT');
    expect(byDate.get('2026-12-03')?.status).toBe('half_day');
    expect(byDate.get('2026-12-03')?.code).toBe('HD');
    expect(byDate.get('2026-12-04')?.status).toBe('leave');
    expect(byDate.get('2026-12-04')?.code).toBe('L');
    expect(byDate.get('2026-12-06')?.status).toBe('weekly_off');
    expect(byDate.get('2026-12-06')?.code).toBe('WO');
    expect(byDate.get('2026-12-25')?.status).toBe('holiday');
    expect(byDate.get('2026-12-25')?.code).toBe('H');
  });

  it('blocks new regularization when the target month muster roll is locked', async () => {
    const chain: any = {
      from: jest.fn(() => chain),
      where: jest.fn(async () => [{ id: 11, siteId: 0, monthKey: '2026-11' }]),
    };
    const service = new TrushiftAdminService({ db: { select: jest.fn(() => chain) } } as any);

    await expect(
      service.createRegularization(TENANT, 6, {
        siteId: 1,
        attendanceDate: '2026-11-15',
        requestedInTime: '09:00',
        requestedOutTime: '18:00',
        reason: 'Forgot check-out',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('does NOT auto-mark Sunday as WO when weeklyOffDays is empty, and honors Admin-decided recurring and date-specific WO overrides', () => {
    // 1. User with no recurring WO assigned (weeklyOffDays: []): Sundays remain A (past) / - (future)
    const noWoDays = computeMonthlyEmployeeSummaries({
      monthKey: '2026-12',
      shift: DEFAULT_SHIFT,
      weeklyOffDays: [],
      punches: [],
      holidays: [],
      approvedLeaves: [],
      now: new Date('2026-12-10T18:00:00+05:30'),
    });
    const noWoMap = new Map(noWoDays.map((d) => [d.date, d]));
    expect(noWoMap.get('2026-12-06')?.code).toBe('A'); // Sunday past -> Absent, NOT WO
    expect(noWoMap.get('2026-12-13')?.code).toBe('-'); // Sunday future -> Upcoming, NOT WO

    // 2. Admin assigns Wednesday (3) recurring + date override WO on 2026-12-14 + cancels 2026-12-09 to Working
    const customDays = computeMonthlyEmployeeSummaries({
      monthKey: '2026-12',
      shift: DEFAULT_SHIFT,
      weeklyOffDays: [3],
      weekOffOverrides: [
        { offDate: '2026-12-09', overrideType: 'working', note: 'Urgent slab pour' },
        { offDate: '2026-12-14', overrideType: 'wo', note: 'Compensatory off' },
      ],
      punches: [
        // Worked full shift on Dec 2 (Wed, normally WO) -> stays Present with note
        {
          uuid: 'wo-work-in',
          userId: 6,
          siteId: 1,
          punchType: 'check_in',
          punchedAt: new Date('2026-12-02T09:00:00+05:30'),
          distanceMeters: 10,
          geofenceVerified: true,
          photoUrl: 'https://example.com/in.jpg',
          remarks: null,
        },
        {
          uuid: 'wo-work-out',
          userId: 6,
          siteId: 1,
          punchType: 'check_out',
          punchedAt: new Date('2026-12-02T18:00:00+05:30'),
          distanceMeters: 10,
          geofenceVerified: true,
          photoUrl: 'https://example.com/out.jpg',
          remarks: null,
        },
      ],
      holidays: [],
      approvedLeaves: [],
      now: new Date('2026-12-10T18:00:00+05:30'),
    });
    const customMap = new Map(customDays.map((d) => [d.date, d]));
    expect(customMap.get('2026-12-02')?.code).toBe('P');
    expect(customMap.get('2026-12-02')?.note).toBe('Worked on Week Off');
    expect(customMap.get('2026-12-06')?.code).toBe('A'); // Sunday is working day
    expect(customMap.get('2026-12-09')?.code).toBe('A'); // Overridden Wed -> working (past absent)
    expect(customMap.get('2026-12-14')?.code).toBe('WO'); // Explicit Admin date override
    expect(customMap.get('2026-12-14')?.note).toBe('Compensatory off');
    expect(customMap.get('2026-12-16')?.code).toBe('WO'); // Future recurring Wed
  });

  it('normalizes weeklyOffDays parsing/serialization and blocks locked-month or invalid-date WO edits', async () => {
    expect(parseWeeklyOffDays('7, 3, 7, 9, 0')).toEqual([3, 7]);
    expect(parseWeeklyOffDays(null)).toEqual([]);
    expect(serializeWeeklyOffDays([7, 6, 7])).toBe('6,7');
    expect(serializeWeeklyOffDays([])).toBeNull();

    // Locked month test for upsertUserWeekOffDates
    let selectCall = 0;
    const selectChain: any = {
      from: jest.fn(() => selectChain),
      where: jest.fn(async () => {
        selectCall += 1;
        if (selectCall === 1) return [{ id: 6 }]; // validUsers
        if (selectCall === 2) return [{ id: 11, siteId: 0, monthKey: '2026-11' }]; // musterRollLocks
        return []; // userSites / userShiftAssignments
      }),
    };
    const service = new TrushiftAdminService({ db: { select: jest.fn(() => selectChain) } } as any);

    await expect(
      service.upsertUserWeekOffDates(TENANT, 1, {
        userId: 6,
        dates: ['2026-02-30'],
        mode: 'wo',
      }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.upsertUserWeekOffDates(TENANT, 1, {
        userId: 6,
        dates: ['2026-11-15'],
        mode: 'wo',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('unlockMusterRoll deletes an active period lock and records an audit entry', async () => {
    const deleteWhere = jest.fn(async () => ({ affectedRows: 1 }));
    const deleteFn = jest.fn(() => ({ where: deleteWhere }));
    const insertValues = jest.fn(async () => ({ insertId: 1 }));
    const insertFn = jest.fn(() => ({ values: insertValues }));
    const selectChain: any = {
      from: jest.fn(() => selectChain),
      where: jest.fn(() => selectChain),
      limit: jest.fn(async () => [{ id: 19, tenantId: 1, monthKey: '2026-12', siteId: 0 }]),
    };

    const service = new TrushiftAdminService({
      db: {
        select: jest.fn(() => selectChain),
        delete: deleteFn,
        insert: insertFn,
      },
    } as any);

    const res = await service.unlockMusterRoll(TENANT, 1, {
      monthKey: '2026-12',
      siteId: 0,
      notes: 'Reopened to fix Week Offs',
    });

    expect(res).toEqual({ success: true, monthKey: '2026-12', siteId: 0 });
    expect(deleteFn).toHaveBeenCalledTimes(1);
    expect(insertFn).toHaveBeenCalledTimes(1);
    expect(insertValues).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'trushift.muster_roll_unlock',
        entityId: '2026-12:0',
      }),
    );
  });

  it('deactivates user immediately when requesting account deletion and notifies admin', async () => {
    const selectResults: any[] = [
      [{ user: { id: 6, uuid: 'u-6', username: 'sahil', fullName: 'Sahil', status: 'active' }, roleCode: 'employee' }],
      [],
    ];
    const updatePayloads: any[] = [];
    const insertPayloads: any[] = [];

    const db: any = {
      select: jest.fn(() => {
        const next = selectResults.shift() ?? [];
        const chain: any = {
          from: jest.fn(() => chain),
          innerJoin: jest.fn(() => chain),
          where: jest.fn(() => chain),
          limit: jest.fn(async () => next),
        };
        return chain;
      }),
      update: jest.fn(() => ({
        set: jest.fn((values: any) => {
          updatePayloads.push(values);
          return { where: jest.fn(async () => ({})) };
        }),
      })),
      insert: jest.fn(() => ({
        values: jest.fn(async (values: any) => {
          insertPayloads.push(values);
          return {};
        }),
      })),
    };

    const notifications = { createNotification: jest.fn(async () => ({})) };
    const service = new TrushiftAdminService({ db } as any, notifications as any);

    const res = await service.requestAccountDeletion(TENANT, 6, { reason: 'Leaving company' });

    expect(res.status).toBe('pending');
    expect(res.accountStatus).toBe('inactive');
    expect(updatePayloads.some((p) => p.status === 'inactive')).toBe(true);
    expect(insertPayloads.some((p) => p.status === 'pending' && p.userId === 6)).toBe(true);
    expect(notifications.createNotification).toHaveBeenCalledWith(
      TENANT.id,
      expect.objectContaining({
        roleCode: 'admin',
        type: 'TRUSHIFT_ACCOUNT_DELETION',
      }),
    );
  });

  it('soft-deletes user ID on admin approval and reactivates on admin rejection', async () => {
    const buildDb = (reqRow: any, userRow: any) => {
      const selectResults = [[reqRow], [userRow]];
      const updatePayloads: any[] = [];
      const db: any = {
        select: jest.fn(() => {
          const next = selectResults.shift() ?? [];
          const chain: any = {
            from: jest.fn(() => chain),
            where: jest.fn(() => chain),
            limit: jest.fn(async () => next),
          };
          return chain;
        }),
        update: jest.fn(() => ({
          set: jest.fn((values: any) => {
            updatePayloads.push(values);
            return { where: jest.fn(async () => ({})) };
          }),
        })),
        delete: jest.fn(() => ({ where: jest.fn(async () => ({})) })),
        insert: jest.fn(() => ({ values: jest.fn(async () => ({})) })),
      };
      return { db, updatePayloads };
    };

    // Approve case
    const approveDb = buildDb(
      { id: 4, uuid: 'del-1', tenantId: 1, userId: 6, status: 'pending' },
      { id: 6, uuid: 'u-6', tenantId: 1, deletedAt: null, status: 'inactive' },
    );
    const approveService = new TrushiftAdminService({ db: approveDb.db } as any);
    const approved = await approveService.decideAccountDeletionRequest(TENANT, 4, 1, {
      status: 'approved',
      reviewerNote: 'Verified offboarding',
    });
    expect(approved.status).toBe('approved');
    expect(approved.accountStatus).toBe('deleted');
    expect(
      approveDb.updatePayloads.some((p) => p.deletedAt instanceof Date && p.status === 'inactive'),
    ).toBe(true);

    // Reject case
    const rejectDb = buildDb(
      { id: 5, uuid: 'del-2', tenantId: 1, userId: 6, status: 'pending' },
      { id: 6, uuid: 'u-6', tenantId: 1, deletedAt: null, status: 'inactive' },
    );
    const rejectService = new TrushiftAdminService({ db: rejectDb.db } as any);
    const rejected = await rejectService.decideAccountDeletionRequest(TENANT, 5, 1, {
      status: 'rejected',
      reviewerNote: 'Active employee',
    });
    expect(rejected.status).toBe('rejected');
    expect(rejected.accountStatus).toBe('active');
    expect(rejectDb.updatePayloads.some((p) => p.status === 'active')).toBe(true);

    // Self-decision guard
    const selfDb = buildDb(
      { id: 6, uuid: 'del-3', tenantId: 1, userId: 6, status: 'pending' },
      { id: 6, uuid: 'u-6', tenantId: 1, deletedAt: null, status: 'inactive' },
    );
    const selfService = new TrushiftAdminService({ db: selfDb.db } as any);
    await expect(
      selfService.decideAccountDeletionRequest(TENANT, 6, 6, { status: 'approved' }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('marks attendance as Present (not Late or Half Day) in free hours-based mode when configured full-day hours are completed', () => {
    const freeShift: ShiftRule = {
      ...DEFAULT_SHIFT,
      attendanceMode: 'free',
    };

    const days = computeMonthlyEmployeeSummaries({
      monthKey: '2026-12',
      shift: freeShift,
      punches: [
        // 2026-12-01: Checked in at 13:00 IST (4h after 09:00), worked 8.5h -> Present, not Late
        {
          uuid: 'f1',
          userId: 10,
          siteId: 1,
          punchType: 'check_in',
          punchedAt: new Date('2026-12-01T13:00:00+05:30'),
          distanceMeters: 5,
          geofenceVerified: true,
          photoUrl: 'https://res.cloudinary.com/demo/image/upload/f1.jpg',
          remarks: null,
        },
        {
          uuid: 'f2',
          userId: 10,
          siteId: 1,
          punchType: 'check_out',
          punchedAt: new Date('2026-12-01T21:30:00+05:30'),
          distanceMeters: 5,
          geofenceVerified: true,
          photoUrl: 'https://res.cloudinary.com/demo/image/upload/f2.jpg',
          remarks: null,
        },
        // 2026-12-02: Checked in at 11:00 IST, worked 5h (< 8h full day, >= 4h half day) -> Half Day, not Late
        {
          uuid: 'f3',
          userId: 10,
          siteId: 1,
          punchType: 'check_in',
          punchedAt: new Date('2026-12-02T11:00:00+05:30'),
          distanceMeters: 5,
          geofenceVerified: true,
          photoUrl: 'https://res.cloudinary.com/demo/image/upload/f3.jpg',
          remarks: null,
        },
        {
          uuid: 'f4',
          userId: 10,
          siteId: 1,
          punchType: 'check_out',
          punchedAt: new Date('2026-12-02T16:00:00+05:30'),
          distanceMeters: 5,
          geofenceVerified: true,
          photoUrl: 'https://res.cloudinary.com/demo/image/upload/f4.jpg',
          remarks: null,
        },
      ],
      holidays: [],
      approvedLeaves: [],
      weeklyOffDays: [],
      now: new Date('2026-12-10T10:00:00+05:30'),
    });

    const day1 = days.find((d) => d.date === '2026-12-01');
    expect(day1?.code).toBe('P');
    expect(day1?.status).toBe('present');
    expect(day1?.isLate).toBe(false);
    expect(day1?.workedMinutes).toBe(510);
    expect(day1?.overtimeMinutes).toBe(30);

    const day2 = days.find((d) => d.date === '2026-12-02');
    expect(day2?.code).toBe('HD');
    expect(day2?.status).toBe('half_day');
    expect(day2?.isLate).toBe(false);
  });
});
