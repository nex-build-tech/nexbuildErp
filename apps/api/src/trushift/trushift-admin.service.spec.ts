import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { computeMonthlyEmployeeSummaries, ShiftRule } from './trushift-muster.util';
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
});
