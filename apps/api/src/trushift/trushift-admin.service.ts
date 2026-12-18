import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { and, asc, desc, eq, gte, inArray, isNull, lte, ne, or } from 'drizzle-orm';
import { DatabaseService } from '../database/database.service';
import { NotificationsService } from '../notifications/notifications.service';
import {
  accountDeletionRequests,
  attendanceRegularizations,
  attendanceShifts,
  auditLogs,
  companies,
  geofenceOverrideRequests,
  holidays,
  leaveRequests,
  leaveTypes,
  musterRollLocks,
  refreshTokens,
  roles,
  sites,
  staffAttendanceLogs,
  userFcmTokens,
  userShiftAssignments,
  users,
  userSites,
  userWeekOffOverrides,
} from '../database/schema';
import { TenantContext } from '../common/middleware/tenant.middleware';
import {
  AssignStaffPolicyDto,
  BulkAssignWeeklyOffDto,
  CreateHolidayDto,
  CreateLeaveRequestDto,
  CreateOverrideRequestDto,
  CreateRegularizationDto,
  LockMusterRollDto,
  RequestAccountDeletionDto,
  RequestDecisionDto,
  UpsertLeaveTypeDto,
  UpsertShiftDto,
  UpsertUserWeekOffDatesDto,
} from './dto/trushift-workflows.dto';
import { calculateHaversineDistanceMeters, hasValidCoordinates } from './geofence.util';
import {
  ensureTenantAttendanceDefaults,
  formatCsvCell,
} from './trushift-defaults.util';
import {
  computeMonthlyEmployeeSummaries,
  getIsoWeekdayForDateKey,
  isValidIsoDateKey,
  parseWeeklyOffDays,
  serializeWeeklyOffDays,
  ShiftRule,
  toIstDateKey,
} from './trushift-muster.util';

const IST_OFFSET_MS = 330 * 60 * 1000;
const ADMIN_ROLES = new Set(['super_admin', 'admin', 'boss', 'projects_head', 'project_head']);

@Injectable()
export class TrushiftAdminService {
  constructor(
    private readonly databaseService: DatabaseService,
    @Optional() private readonly notificationsService?: NotificationsService,
  ) {}

  private getCurrentIstMonthKey(): string {
    return toIstDateKey(new Date()).slice(0, 7);
  }

  private getMonthUtcWindow(monthKey: string): { start: Date; end: Date } {
    const [y, m] = monthKey.split('-').map(Number);
    const start = new Date(Date.UTC(y!, m! - 1, 1, 0, 0, 0) - IST_OFFSET_MS);
    const end = new Date(Date.UTC(y!, m!, 0, 23, 59, 59, 999) - IST_OFFSET_MS);
    return { start, end };
  }

  private async resolveShiftForUser(tenantId: number, userId: number): Promise<ShiftRule> {
    await ensureTenantAttendanceDefaults(this.databaseService.db, tenantId);

    const [assigned] = await this.databaseService.db
      .select({
        id: attendanceShifts.id,
        code: attendanceShifts.code,
        name: attendanceShifts.name,
        startTime: attendanceShifts.startTime,
        endTime: attendanceShifts.endTime,
        gracePeriodMins: attendanceShifts.gracePeriodMins,
        halfDayAfterMins: attendanceShifts.halfDayAfterMins,
        minWorkHoursFullDay: attendanceShifts.minWorkHoursFullDay,
        minWorkHoursHalfDay: attendanceShifts.minWorkHoursHalfDay,
        weeklyOffDay: attendanceShifts.weeklyOffDay,
        attendanceMode: attendanceShifts.attendanceMode,
        userAttendanceMode: userShiftAssignments.attendanceMode,
      })
      .from(userShiftAssignments)
      .innerJoin(attendanceShifts, eq(userShiftAssignments.shiftId, attendanceShifts.id))
      .where(eq(userShiftAssignments.userId, userId))
      .limit(1);

    const [fallback] = assigned
      ? [assigned]
      : await this.databaseService.db
          .select({
            id: attendanceShifts.id,
            code: attendanceShifts.code,
            name: attendanceShifts.name,
            startTime: attendanceShifts.startTime,
            endTime: attendanceShifts.endTime,
            gracePeriodMins: attendanceShifts.gracePeriodMins,
            halfDayAfterMins: attendanceShifts.halfDayAfterMins,
            minWorkHoursFullDay: attendanceShifts.minWorkHoursFullDay,
            minWorkHoursHalfDay: attendanceShifts.minWorkHoursHalfDay,
            weeklyOffDay: attendanceShifts.weeklyOffDay,
            attendanceMode: attendanceShifts.attendanceMode,
          })
          .from(attendanceShifts)
          .where(and(eq(attendanceShifts.tenantId, tenantId), eq(attendanceShifts.status, 'active')))
          .orderBy(desc(attendanceShifts.isDefault), asc(attendanceShifts.id))
          .limit(1);

    return {
      id: fallback?.id ?? 1,
      code: fallback?.code ?? 'GEN',
      name: fallback?.name ?? 'General Shift',
      startTime: fallback?.startTime ?? '09:00',
      endTime: fallback?.endTime ?? '18:00',
      gracePeriodMins: Number(fallback?.gracePeriodMins ?? 15),
      halfDayAfterMins: Number(fallback?.halfDayAfterMins ?? 120),
      minWorkHoursFullDay: Number(fallback?.minWorkHoursFullDay ?? 8),
      minWorkHoursHalfDay: Number(fallback?.minWorkHoursHalfDay ?? 4),
      weeklyOffDay: Number(fallback?.weeklyOffDay ?? 7),
      attendanceMode: assigned?.userAttendanceMode ?? fallback?.attendanceMode ?? 'shift_wise',
    };
  }

  private async ensureMonthNotLocked(tenantId: number, dateOrMonthKey: string, siteId?: number) {
    const monthKey = dateOrMonthKey.slice(0, 7);
    const locks = await this.databaseService.db
      .select()
      .from(musterRollLocks)
      .where(and(eq(musterRollLocks.tenantId, tenantId), eq(musterRollLocks.monthKey, monthKey)));

    const blocked = locks.find((l) => l.siteId === 0 || (siteId !== undefined && l.siteId === siteId));
    if (blocked) {
      throw new BadRequestException(
        `Attendance period ${monthKey} is locked for payroll and cannot be modified.`,
      );
    }
  }

  // ── EMPLOYEE SELF-SERVICE SUMMARY (MOBILE) ─────────────────────────────────
  async getMySummary(tenant: TenantContext, userId: number, monthParam?: string) {
    const monthKey =
      monthParam && /^\d{4}-\d{2}$/.test(monthParam)
        ? monthParam
        : this.getCurrentIstMonthKey();

    await ensureTenantAttendanceDefaults(this.databaseService.db, tenant.id);
    const shift = await this.resolveShiftForUser(tenant.id, userId);
    const { start, end } = this.getMonthUtcWindow(monthKey);
    const year = Number(monthKey.slice(0, 4));
    const monthStartKey = `${monthKey}-01`;
    const monthEndKey = `${monthKey}-31`;

    const [
      siteRows,
      punchRows,
      holidayRows,
      approvedLeaveRows,
      regRows,
      overrideRows,
      policyRow,
      weekOffOverrideRows,
    ] = await Promise.all([
        this.databaseService.db
          .select({ siteId: userSites.siteId })
          .from(userSites)
          .where(eq(userSites.userId, userId)),
        this.databaseService.db
          .select({
            uuid: staffAttendanceLogs.uuid,
            userId: staffAttendanceLogs.userId,
            siteId: staffAttendanceLogs.siteId,
            punchType: staffAttendanceLogs.punchType,
            punchedAt: staffAttendanceLogs.punchedAt,
            latitude: staffAttendanceLogs.latitude,
            longitude: staffAttendanceLogs.longitude,
            distanceMeters: staffAttendanceLogs.distanceMeters,
            geofenceVerified: staffAttendanceLogs.geofenceVerified,
            photoUrl: staffAttendanceLogs.photoUrl,
            remarks: staffAttendanceLogs.remarks,
          })
          .from(staffAttendanceLogs)
          .where(
            and(
              eq(staffAttendanceLogs.tenantId, tenant.id),
              eq(staffAttendanceLogs.userId, userId),
              gte(staffAttendanceLogs.punchedAt, start),
              lte(staffAttendanceLogs.punchedAt, end),
            ),
          )
          .orderBy(asc(staffAttendanceLogs.punchedAt)),
        this.databaseService.db
          .select({
            id: holidays.id,
            holidayDate: holidays.holidayDate,
            name: holidays.name,
            category: holidays.category,
            siteId: holidays.siteId,
            isPaid: holidays.isPaid,
          })
          .from(holidays)
          .where(and(eq(holidays.tenantId, tenant.id), eq(holidays.year, year)))
          .orderBy(asc(holidays.holidayDate)),
        this.databaseService.db
          .select({
            fromDate: leaveRequests.fromDate,
            toDate: leaveRequests.toDate,
            daysCount: leaveRequests.daysCount,
            halfDayPart: leaveRequests.halfDayPart,
            leaveCode: leaveTypes.code,
            isPaid: leaveTypes.isPaid,
          })
          .from(leaveRequests)
          .innerJoin(leaveTypes, eq(leaveRequests.leaveTypeId, leaveTypes.id))
          .where(
            and(
              eq(leaveRequests.tenantId, tenant.id),
              eq(leaveRequests.userId, userId),
              eq(leaveRequests.status, 'approved'),
            ),
          ),
        this.databaseService.db
          .select({
            id: attendanceRegularizations.id,
            uuid: attendanceRegularizations.uuid,
            attendanceDate: attendanceRegularizations.attendanceDate,
            requestedInTime: attendanceRegularizations.requestedInTime,
            requestedOutTime: attendanceRegularizations.requestedOutTime,
            reason: attendanceRegularizations.reason,
            status: attendanceRegularizations.status,
            reviewerNote: attendanceRegularizations.reviewerNote,
            createdAt: attendanceRegularizations.createdAt,
          })
          .from(attendanceRegularizations)
          .where(
            and(
              eq(attendanceRegularizations.tenantId, tenant.id),
              eq(attendanceRegularizations.userId, userId),
            ),
          )
          .orderBy(desc(attendanceRegularizations.createdAt))
          .limit(20),
        this.databaseService.db
          .select({
            id: geofenceOverrideRequests.id,
            uuid: geofenceOverrideRequests.uuid,
            siteId: geofenceOverrideRequests.siteId,
            punchType: geofenceOverrideRequests.punchType,
            distanceMeters: geofenceOverrideRequests.distanceMeters,
            reason: geofenceOverrideRequests.reason,
            status: geofenceOverrideRequests.status,
            validUntil: geofenceOverrideRequests.validUntil,
            createdAt: geofenceOverrideRequests.createdAt,
          })
          .from(geofenceOverrideRequests)
          .where(
            and(
              eq(geofenceOverrideRequests.tenantId, tenant.id),
              eq(geofenceOverrideRequests.userId, userId),
            ),
          )
          .orderBy(desc(geofenceOverrideRequests.createdAt))
          .limit(10),
        this.databaseService.db
          .select({ weeklyOffDays: userShiftAssignments.weeklyOffDays })
          .from(userShiftAssignments)
          .where(eq(userShiftAssignments.userId, userId))
          .limit(1),
        this.databaseService.db
          .select({
            offDate: userWeekOffOverrides.offDate,
            overrideType: userWeekOffOverrides.overrideType,
            note: userWeekOffOverrides.note,
          })
          .from(userWeekOffOverrides)
          .where(
            and(
              eq(userWeekOffOverrides.tenantId, tenant.id),
              eq(userWeekOffOverrides.userId, userId),
              gte(userWeekOffOverrides.offDate, monthStartKey),
              lte(userWeekOffOverrides.offDate, monthEndKey),
            ),
          )
          .orderBy(asc(userWeekOffOverrides.offDate)),
      ]);

    const weeklyOffDays = parseWeeklyOffDays(policyRow[0]?.weeklyOffDays);

    const days = computeMonthlyEmployeeSummaries({
      monthKey,
      shift,
      userSiteIds: siteRows.map((s) => s.siteId),
      weeklyOffDays,
      weekOffOverrides: weekOffOverrideRows,
      punches: punchRows.map((p) => ({
        uuid: p.uuid,
        userId: p.userId,
        siteId: p.siteId,
        punchType: p.punchType,
        punchedAt: new Date(p.punchedAt),
        latitude: p.latitude !== undefined && p.latitude !== null ? Number(p.latitude) : null,
        longitude: p.longitude !== undefined && p.longitude !== null ? Number(p.longitude) : null,
        distanceMeters: Number(p.distanceMeters),
        geofenceVerified: Boolean(p.geofenceVerified),
        photoUrl: p.photoUrl,
        remarks: p.remarks,
      })),
      holidays: holidayRows.map((h) => ({
        holidayDate: h.holidayDate,
        name: h.name,
        siteId: h.siteId,
        isPaid: Boolean(h.isPaid),
      })),
      approvedLeaves: approvedLeaveRows.map((l) => ({
        fromDate: l.fromDate,
        toDate: l.toDate,
        daysCount: Number(l.daysCount),
        halfDayPart: l.halfDayPart,
        leaveCode: l.leaveCode,
        isPaid: Boolean(l.isPaid),
      })),
    });

    const activeOverride = overrideRows.find(
      (o) =>
        o.status === 'approved' &&
        (!o.validUntil || new Date(o.validUntil).getTime() >= Date.now()),
    );

    return {
      monthKey,
      shift: {
        ...shift,
        weeklyOffDays,
      },
      weekOffOverrides: weekOffOverrideRows,
      days,
      holidays: holidayRows,
      regularizations: regRows,
      overrideRequests: overrideRows,
      activeOverride: activeOverride || null,
      counts: {
        present: days.filter((d) => d.status === 'present').length,
        late: days.filter((d) => d.status === 'late').length,
        halfDay: days.filter((d) => d.status === 'half_day').length,
        absent: days.filter((d) => d.status === 'absent').length,
        leave: days.filter((d) => d.status === 'leave').length,
        holiday: days.filter((d) => d.status === 'holiday').length,
        weeklyOff: days.filter((d) => d.status === 'weekly_off').length,
        totalWorkedMinutes: days.reduce((acc, d) => acc + d.workedMinutes, 0),
        overtimeMinutes: days.reduce((acc, d) => acc + d.overtimeMinutes, 0),
      },
    };
  }

  // ── REGULARIZATIONS ────────────────────────────────────────────────────────
  async createRegularization(tenant: TenantContext, userId: number, dto: CreateRegularizationDto) {
    await this.ensureMonthNotLocked(tenant.id, dto.attendanceDate, dto.siteId);

    if (!dto.requestedInTime && !dto.requestedOutTime) {
      throw new BadRequestException('Provide requestedInTime and/or requestedOutTime.');
    }

    const [site] = await this.databaseService.db
      .select({ id: sites.id, name: sites.name })
      .from(sites)
      .where(and(eq(sites.id, dto.siteId), eq(sites.tenantId, tenant.id), isNull(sites.deletedAt)))
      .limit(1);
    if (!site) throw new NotFoundException('Site not found.');

    const [requester] = await this.databaseService.db
      .select({ fullName: users.fullName })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    const uuid = randomUUID();
    await this.databaseService.db.insert(attendanceRegularizations).values({
      uuid,
      tenantId: tenant.id,
      userId,
      siteId: dto.siteId,
      attendanceDate: dto.attendanceDate,
      requestedInTime: dto.requestedInTime || null,
      requestedOutTime: dto.requestedOutTime || null,
      reason: dto.reason.trim(),
      remarks: dto.remarks?.trim() || null,
      status: 'pending',
    });

    void this.notificationsService?.createNotification(tenant.id, {
      roleCode: 'admin',
      type: 'TRUSHIFT_REGULARIZATION',
      title: `Regularization Request: ${requester?.fullName || 'Staff'}`,
      message: `${requester?.fullName || 'Staff'} requested attendance correction for ${dto.attendanceDate} (${dto.reason}).`,
      data: { uuid, attendanceDate: dto.attendanceDate, link: '/trushift/muster-roll' },
    });

    return { uuid, status: 'pending', attendanceDate: dto.attendanceDate };
  }

  async getRegularizations(
    tenant: TenantContext,
    caller: { id: number; roleCode?: string },
    statusFilter?: string,
  ) {
    const isAdmin = ADMIN_ROLES.has((caller.roleCode || '').toLowerCase());
    const conditions = [eq(attendanceRegularizations.tenantId, tenant.id)];
    if (!isAdmin) {
      conditions.push(eq(attendanceRegularizations.userId, caller.id));
    }
    if (statusFilter && ['pending', 'approved', 'rejected', 'cancelled'].includes(statusFilter)) {
      conditions.push(eq(attendanceRegularizations.status, statusFilter as any));
    }

    return this.databaseService.db
      .select({
        id: attendanceRegularizations.id,
        uuid: attendanceRegularizations.uuid,
        userId: attendanceRegularizations.userId,
        staffName: users.fullName,
        username: users.username,
        siteId: attendanceRegularizations.siteId,
        siteName: sites.name,
        attendanceDate: attendanceRegularizations.attendanceDate,
        requestedInTime: attendanceRegularizations.requestedInTime,
        requestedOutTime: attendanceRegularizations.requestedOutTime,
        reason: attendanceRegularizations.reason,
        remarks: attendanceRegularizations.remarks,
        status: attendanceRegularizations.status,
        reviewerNote: attendanceRegularizations.reviewerNote,
        reviewedAt: attendanceRegularizations.reviewedAt,
        createdAt: attendanceRegularizations.createdAt,
      })
      .from(attendanceRegularizations)
      .innerJoin(users, eq(attendanceRegularizations.userId, users.id))
      .innerJoin(sites, eq(attendanceRegularizations.siteId, sites.id))
      .where(and(...conditions))
      .orderBy(desc(attendanceRegularizations.createdAt))
      .limit(200);
  }

  async decideRegularization(
    tenant: TenantContext,
    id: number,
    reviewerId: number,
    dto: RequestDecisionDto,
  ) {
    const [reqRow] = await this.databaseService.db
      .select()
      .from(attendanceRegularizations)
      .where(and(eq(attendanceRegularizations.id, id), eq(attendanceRegularizations.tenantId, tenant.id)))
      .limit(1);

    if (!reqRow) throw new NotFoundException('Regularization request not found.');
    if (reqRow.status !== 'pending') {
      throw new BadRequestException(`Request is already ${reqRow.status}.`);
    }

    await this.ensureMonthNotLocked(tenant.id, reqRow.attendanceDate, reqRow.siteId);

    const now = new Date();
    await this.databaseService.db
      .update(attendanceRegularizations)
      .set({
        status: dto.status,
        reviewedById: reviewerId,
        reviewedAt: now,
        reviewerNote: dto.reviewerNote?.trim() || null,
      })
      .where(eq(attendanceRegularizations.id, id));

    if (dto.status === 'approved') {
      const [site] = await this.databaseService.db
        .select({
          latitude: sites.latitude,
          longitude: sites.longitude,
          geofenceRadius: sites.geofenceRadius,
        })
        .from(sites)
        .where(eq(sites.id, reqRow.siteId))
        .limit(1);

      const lat = site?.latitude || '0.0000000';
      const lng = site?.longitude || '0.0000000';
      const radius = Number(site?.geofenceRadius || 200);

      const insertPunchForTime = async (timeStr: string, punchType: 'check_in' | 'check_out') => {
        const punchedAt = new Date(`${reqRow.attendanceDate}T${timeStr}:00+05:30`);
        if (Number.isNaN(punchedAt.getTime())) return;
        await this.databaseService.db.insert(staffAttendanceLogs).values({
          uuid: randomUUID(),
          tenantId: tenant.id,
          userId: reqRow.userId,
          siteId: reqRow.siteId,
          punchType,
          latitude: lat,
          longitude: lng,
          distanceMeters: '0.00',
          geofenceRadiusMeters: radius,
          geofenceVerified: true,
          photoUrl: '/regularized',
          syncSource: 'regularization',
          remarks: `[Regularized] ${reqRow.reason}`,
          punchedAt,
        });
      };

      if (reqRow.requestedInTime) await insertPunchForTime(reqRow.requestedInTime, 'check_in');
      if (reqRow.requestedOutTime) await insertPunchForTime(reqRow.requestedOutTime, 'check_out');
    }

    void this.notificationsService?.createNotification(tenant.id, {
      userId: reqRow.userId,
      type: 'TRUSHIFT_REGULARIZATION',
      title: `Regularization ${dto.status === 'approved' ? 'Approved' : 'Rejected'}`,
      message: `Your attendance regularization for ${reqRow.attendanceDate} was ${dto.status}.${dto.reviewerNote ? ` Note: ${dto.reviewerNote}` : ''}`,
      data: { id, attendanceDate: reqRow.attendanceDate, route: '/history' },
    });

    return { id, status: dto.status };
  }

  // ── GEOFENCE OVERRIDE APPROVALS ────────────────────────────────────────────
  async createOverrideRequest(tenant: TenantContext, userId: number, dto: CreateOverrideRequestDto) {
    const [assigned] = await this.databaseService.db
      .select({
        siteId: sites.id,
        siteName: sites.name,
        latitude: sites.latitude,
        longitude: sites.longitude,
      })
      .from(userSites)
      .innerJoin(sites, eq(userSites.siteId, sites.id))
      .where(
        and(
          eq(userSites.userId, userId),
          eq(userSites.siteId, dto.siteId),
          eq(sites.tenantId, tenant.id),
          isNull(sites.deletedAt),
        ),
      )
      .limit(1);

    if (!assigned) {
      throw new ForbiddenException('You are not assigned to this site.');
    }

    const distanceMeters = hasValidCoordinates(assigned.latitude, assigned.longitude)
      ? calculateHaversineDistanceMeters(
          dto.latitude,
          dto.longitude,
          Number(assigned.latitude),
          Number(assigned.longitude),
        )
      : 0;

    const [requester] = await this.databaseService.db
      .select({ fullName: users.fullName })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    const uuid = randomUUID();
    await this.databaseService.db.insert(geofenceOverrideRequests).values({
      uuid,
      tenantId: tenant.id,
      userId,
      siteId: dto.siteId,
      punchType: dto.punchType || 'check_in',
      latitude: dto.latitude.toFixed(7),
      longitude: dto.longitude.toFixed(7),
      distanceMeters: distanceMeters.toFixed(2),
      gpsAccuracyMeters:
        dto.gpsAccuracyMeters !== undefined ? dto.gpsAccuracyMeters.toFixed(2) : null,
      reason: dto.reason.trim(),
      status: 'pending',
    });

    void this.notificationsService?.createNotification(tenant.id, {
      roleCode: 'admin',
      type: 'TRUSHIFT_OVERRIDE',
      title: `Outside-Geofence Request: ${requester?.fullName || 'Staff'}`,
      message: `${requester?.fullName || 'Staff'} is ${Math.round(distanceMeters)}m from ${assigned.siteName} and requested attendance approval: ${dto.reason}`,
      data: { uuid, siteId: dto.siteId, link: '/trushift/logs' },
    });

    return {
      uuid,
      status: 'pending',
      distanceMeters: Number(distanceMeters.toFixed(2)),
    };
  }

  async getOverrideRequests(
    tenant: TenantContext,
    caller: { id: number; roleCode?: string },
    statusFilter?: string,
  ) {
    const isAdmin = ADMIN_ROLES.has((caller.roleCode || '').toLowerCase());
    const conditions = [eq(geofenceOverrideRequests.tenantId, tenant.id)];
    if (!isAdmin) {
      conditions.push(eq(geofenceOverrideRequests.userId, caller.id));
    }
    if (statusFilter && ['pending', 'approved', 'rejected', 'used'].includes(statusFilter)) {
      conditions.push(eq(geofenceOverrideRequests.status, statusFilter as any));
    }

    return this.databaseService.db
      .select({
        id: geofenceOverrideRequests.id,
        uuid: geofenceOverrideRequests.uuid,
        userId: geofenceOverrideRequests.userId,
        staffName: users.fullName,
        siteId: geofenceOverrideRequests.siteId,
        siteName: sites.name,
        punchType: geofenceOverrideRequests.punchType,
        distanceMeters: geofenceOverrideRequests.distanceMeters,
        reason: geofenceOverrideRequests.reason,
        status: geofenceOverrideRequests.status,
        validUntil: geofenceOverrideRequests.validUntil,
        reviewerNote: geofenceOverrideRequests.reviewerNote,
        createdAt: geofenceOverrideRequests.createdAt,
      })
      .from(geofenceOverrideRequests)
      .innerJoin(users, eq(geofenceOverrideRequests.userId, users.id))
      .innerJoin(sites, eq(geofenceOverrideRequests.siteId, sites.id))
      .where(and(...conditions))
      .orderBy(desc(geofenceOverrideRequests.createdAt))
      .limit(200);
  }

  async decideOverrideRequest(
    tenant: TenantContext,
    id: number,
    reviewerId: number,
    dto: RequestDecisionDto,
  ) {
    const [row] = await this.databaseService.db
      .select()
      .from(geofenceOverrideRequests)
      .where(and(eq(geofenceOverrideRequests.id, id), eq(geofenceOverrideRequests.tenantId, tenant.id)))
      .limit(1);

    if (!row) throw new NotFoundException('Override request not found.');
    if (row.status !== 'pending') {
      throw new BadRequestException(`Override request is already ${row.status}.`);
    }

    const validUntil =
      dto.status === 'approved' ? new Date(Date.now() + 2 * 3600 * 1000) : null;

    await this.databaseService.db
      .update(geofenceOverrideRequests)
      .set({
        status: dto.status,
        validUntil,
        reviewedById: reviewerId,
        reviewedAt: new Date(),
        reviewerNote: dto.reviewerNote?.trim() || null,
      })
      .where(eq(geofenceOverrideRequests.id, id));

    void this.notificationsService?.createNotification(tenant.id, {
      userId: row.userId,
      type: 'TRUSHIFT_OVERRIDE',
      title: `Outside-Site Punch ${dto.status === 'approved' ? 'Approved' : 'Rejected'}`,
      message:
        dto.status === 'approved'
          ? 'Your supervisor approved your outside-geofence punch. Capture your selfie within 2 hours.'
          : `Your outside-geofence request was rejected.${dto.reviewerNote ? ` Reason: ${dto.reviewerNote}` : ''}`,
      data: { uuid: row.uuid, route: '/home' },
    });

    return { id, uuid: row.uuid, status: dto.status, validUntil };
  }

  // ── LEAVES & BALANCES ──────────────────────────────────────────────────────
  async getLeaveBalances(tenant: TenantContext, userId: number, yearParam?: number) {
    await ensureTenantAttendanceDefaults(this.databaseService.db, tenant.id);
    const year = yearParam || new Date().getUTCFullYear();
    const yearStart = `${year}-01-01`;
    const yearEnd = `${year}-12-31`;

    const types = await this.databaseService.db
      .select()
      .from(leaveTypes)
      .where(and(eq(leaveTypes.tenantId, tenant.id), eq(leaveTypes.status, 'active')))
      .orderBy(asc(leaveTypes.id));

    const requests = await this.databaseService.db
      .select({
        leaveTypeId: leaveRequests.leaveTypeId,
        daysCount: leaveRequests.daysCount,
        status: leaveRequests.status,
        fromDate: leaveRequests.fromDate,
      })
      .from(leaveRequests)
      .where(
        and(
          eq(leaveRequests.tenantId, tenant.id),
          eq(leaveRequests.userId, userId),
          gte(leaveRequests.fromDate, yearStart),
          lte(leaveRequests.fromDate, yearEnd),
        ),
      );

    return types.map((lt) => {
      const usedDays = requests
        .filter((r) => r.leaveTypeId === lt.id && r.status === 'approved')
        .reduce((sum, r) => sum + Number(r.daysCount), 0);
      const pendingDays = requests
        .filter((r) => r.leaveTypeId === lt.id && r.status === 'pending')
        .reduce((sum, r) => sum + Number(r.daysCount), 0);
      return {
        leaveTypeId: lt.id,
        code: lt.code,
        name: lt.name,
        annualQuota: lt.annualQuota,
        usedDays,
        pendingDays,
        remainingDays: Math.max(0, lt.annualQuota - usedDays - pendingDays),
        isPaid: Boolean(lt.isPaid),
        minNoticeDays: lt.minNoticeDays,
      };
    });
  }

  async createLeaveRequest(tenant: TenantContext, userId: number, dto: CreateLeaveRequestDto) {
    await ensureTenantAttendanceDefaults(this.databaseService.db, tenant.id);

    if (dto.toDate < dto.fromDate) {
      throw new BadRequestException('toDate must be on or after fromDate.');
    }

    await this.ensureMonthNotLocked(tenant.id, dto.fromDate);

    const [lt] = await this.databaseService.db
      .select()
      .from(leaveTypes)
      .where(and(eq(leaveTypes.id, dto.leaveTypeId), eq(leaveTypes.tenantId, tenant.id)))
      .limit(1);

    if (!lt || lt.status !== 'active') {
      throw new NotFoundException('Active leave type not found.');
    }

    const fromMs = new Date(`${dto.fromDate}T00:00:00Z`).getTime();
    const toMs = new Date(`${dto.toDate}T00:00:00Z`).getTime();
    const calendarDays = Math.floor((toMs - fromMs) / 86400000) + 1;
    const daysCount =
      dto.halfDayPart && calendarDays === 1 ? 0.5 : calendarDays;

    const year = Number(dto.fromDate.slice(0, 4));
    const balances = await this.getLeaveBalances(tenant, userId, year);
    const matchingBalance = balances.find((b) => b.leaveTypeId === lt.id);
    if (lt.annualQuota < 90 && matchingBalance && daysCount > matchingBalance.remainingDays) {
      throw new BadRequestException(
        `Insufficient ${lt.code} balance (${matchingBalance.remainingDays} day(s) remaining).`,
      );
    }

    const [requester] = await this.databaseService.db
      .select({ fullName: users.fullName })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    const uuid = randomUUID();
    const initialStatus = lt.requiresApproval ? 'pending' : 'approved';
    await this.databaseService.db.insert(leaveRequests).values({
      uuid,
      tenantId: tenant.id,
      userId,
      leaveTypeId: lt.id,
      fromDate: dto.fromDate,
      toDate: dto.toDate,
      daysCount: daysCount.toFixed(1),
      halfDayPart: dto.halfDayPart || null,
      reason: dto.reason.trim(),
      status: initialStatus,
    });

    void this.notificationsService?.createNotification(tenant.id, {
      roleCode: 'admin',
      type: 'TRUSHIFT_LEAVE',
      title: `Leave Request (${lt.code}): ${requester?.fullName || 'Staff'}`,
      message: `${requester?.fullName || 'Staff'} applied for ${daysCount} day(s) ${lt.name} (${dto.fromDate} to ${dto.toDate}).`,
      data: { uuid, leaveType: lt.code, link: '/trushift/masters/leaves' },
    });

    return { uuid, status: initialStatus, daysCount };
  }

  async getLeaveRequests(
    tenant: TenantContext,
    caller: { id: number; roleCode?: string },
    statusFilter?: string,
  ) {
    const isAdmin = ADMIN_ROLES.has((caller.roleCode || '').toLowerCase());
    const conditions = [eq(leaveRequests.tenantId, tenant.id)];
    if (!isAdmin) {
      conditions.push(eq(leaveRequests.userId, caller.id));
    }
    if (statusFilter && ['pending', 'approved', 'rejected', 'cancelled'].includes(statusFilter)) {
      conditions.push(eq(leaveRequests.status, statusFilter as any));
    }

    return this.databaseService.db
      .select({
        id: leaveRequests.id,
        uuid: leaveRequests.uuid,
        userId: leaveRequests.userId,
        staffName: users.fullName,
        leaveTypeId: leaveRequests.leaveTypeId,
        leaveCode: leaveTypes.code,
        leaveName: leaveTypes.name,
        fromDate: leaveRequests.fromDate,
        toDate: leaveRequests.toDate,
        daysCount: leaveRequests.daysCount,
        halfDayPart: leaveRequests.halfDayPart,
        reason: leaveRequests.reason,
        status: leaveRequests.status,
        reviewerNote: leaveRequests.reviewerNote,
        createdAt: leaveRequests.createdAt,
      })
      .from(leaveRequests)
      .innerJoin(users, eq(leaveRequests.userId, users.id))
      .innerJoin(leaveTypes, eq(leaveRequests.leaveTypeId, leaveTypes.id))
      .where(and(...conditions))
      .orderBy(desc(leaveRequests.createdAt))
      .limit(200);
  }

  async decideLeaveRequest(
    tenant: TenantContext,
    id: number,
    reviewerId: number,
    dto: RequestDecisionDto,
  ) {
    const [row] = await this.databaseService.db
      .select()
      .from(leaveRequests)
      .where(and(eq(leaveRequests.id, id), eq(leaveRequests.tenantId, tenant.id)))
      .limit(1);

    if (!row) throw new NotFoundException('Leave request not found.');
    if (row.status !== 'pending') {
      throw new BadRequestException(`Leave request is already ${row.status}.`);
    }

    await this.ensureMonthNotLocked(tenant.id, row.fromDate);

    await this.databaseService.db
      .update(leaveRequests)
      .set({
        status: dto.status,
        reviewedById: reviewerId,
        reviewedAt: new Date(),
        reviewerNote: dto.reviewerNote?.trim() || null,
      })
      .where(eq(leaveRequests.id, id));

    void this.notificationsService?.createNotification(tenant.id, {
      userId: row.userId,
      type: 'TRUSHIFT_LEAVE',
      title: `Leave ${dto.status === 'approved' ? 'Approved' : 'Rejected'}`,
      message: `Your leave request (${row.fromDate} to ${row.toDate}) has been ${dto.status}.${dto.reviewerNote ? ` Note: ${dto.reviewerNote}` : ''}`,
      data: { id, route: '/leaves' },
    });

    return { id, status: dto.status };
  }

  // ── SHIFTS, HOLIDAYS & LEAVE TYPES MASTERS ─────────────────────────────────
  async getShifts(tenant: TenantContext) {
    await ensureTenantAttendanceDefaults(this.databaseService.db, tenant.id);
    const shiftRows = await this.databaseService.db
      .select()
      .from(attendanceShifts)
      .where(eq(attendanceShifts.tenantId, tenant.id))
      .orderBy(desc(attendanceShifts.isDefault), asc(attendanceShifts.id));

    const assignments = await this.databaseService.db
      .select({ shiftId: userShiftAssignments.shiftId })
      .from(userShiftAssignments)
      .where(eq(userShiftAssignments.tenantId, tenant.id));

    const counts = new Map<number, number>();
    for (const a of assignments) {
      counts.set(a.shiftId, (counts.get(a.shiftId) || 0) + 1);
    }

    return shiftRows.map((s) => ({
      ...s,
      minWorkHoursFullDay: Number(s.minWorkHoursFullDay),
      minWorkHoursHalfDay: Number(s.minWorkHoursHalfDay),
      activeStaffCount: counts.get(s.id) || 0,
    }));
  }

  async upsertShift(tenant: TenantContext, dto: UpsertShiftDto, shiftId?: number) {
    await ensureTenantAttendanceDefaults(this.databaseService.db, tenant.id);
    const code = dto.code.trim().toUpperCase();

    if (dto.isDefault) {
      await this.databaseService.db
        .update(attendanceShifts)
        .set({ isDefault: false })
        .where(eq(attendanceShifts.tenantId, tenant.id));
    }

    if (shiftId) {
      await this.databaseService.db
        .update(attendanceShifts)
        .set({
          code,
          name: dto.name.trim(),
          startTime: dto.startTime,
          endTime: dto.endTime,
          ...(dto.gracePeriodMins !== undefined ? { gracePeriodMins: dto.gracePeriodMins } : {}),
          ...(dto.halfDayAfterMins !== undefined ? { halfDayAfterMins: dto.halfDayAfterMins } : {}),
          ...(dto.minWorkHoursFullDay !== undefined
            ? { minWorkHoursFullDay: dto.minWorkHoursFullDay.toFixed(1) }
            : {}),
          ...(dto.minWorkHoursHalfDay !== undefined
            ? { minWorkHoursHalfDay: dto.minWorkHoursHalfDay.toFixed(1) }
            : {}),
          ...(dto.weeklyOffDay !== undefined ? { weeklyOffDay: dto.weeklyOffDay } : {}),
          ...(dto.attendanceMode !== undefined ? { attendanceMode: dto.attendanceMode } : {}),
          ...(dto.isDefault !== undefined ? { isDefault: dto.isDefault } : {}),
          ...(dto.status ? { status: dto.status } : {}),
        })
        .where(and(eq(attendanceShifts.id, shiftId), eq(attendanceShifts.tenantId, tenant.id)));
      return this.getShifts(tenant);
    }

    await this.databaseService.db.insert(attendanceShifts).values({
      uuid: randomUUID(),
      tenantId: tenant.id,
      code,
      name: dto.name.trim(),
      startTime: dto.startTime,
      endTime: dto.endTime,
      gracePeriodMins: dto.gracePeriodMins ?? 15,
      halfDayAfterMins: dto.halfDayAfterMins ?? 120,
      minWorkHoursFullDay: (dto.minWorkHoursFullDay ?? 8).toFixed(1),
      minWorkHoursHalfDay: (dto.minWorkHoursHalfDay ?? 4).toFixed(1),
      weeklyOffDay: dto.weeklyOffDay ?? 7,
      attendanceMode: dto.attendanceMode ?? 'shift_wise',
      isDefault: Boolean(dto.isDefault),
      status: dto.status ?? 'active',
    });

    return this.getShifts(tenant);
  }

  async deleteShift(tenant: TenantContext, shiftId: number) {
    const existing = await this.databaseService.db
      .select()
      .from(attendanceShifts)
      .where(and(eq(attendanceShifts.id, shiftId), eq(attendanceShifts.tenantId, tenant.id)))
      .limit(1);
    if (!existing[0]) throw new NotFoundException('Shift not found.');
    if (existing[0].isDefault) {
      throw new BadRequestException('Cannot delete the default shift.');
    }
    await this.databaseService.db
      .delete(attendanceShifts)
      .where(and(eq(attendanceShifts.id, shiftId), eq(attendanceShifts.tenantId, tenant.id)));
    return { success: true };
  }

  async getHolidays(tenant: TenantContext, year?: number) {
    await ensureTenantAttendanceDefaults(this.databaseService.db, tenant.id);
    const conditions = [eq(holidays.tenantId, tenant.id)];
    if (year) {
      conditions.push(eq(holidays.year, year));
    }
    return this.databaseService.db
      .select()
      .from(holidays)
      .where(and(...conditions))
      .orderBy(asc(holidays.holidayDate));
  }

  async createHoliday(tenant: TenantContext, dto: CreateHolidayDto) {
    const year = Number(dto.holidayDate.slice(0, 4));
    await this.databaseService.db.insert(holidays).values({
      uuid: randomUUID(),
      tenantId: tenant.id,
      siteId: dto.siteId || null,
      holidayDate: dto.holidayDate,
      name: dto.name.trim(),
      category: dto.category?.trim() || 'Public Holiday',
      applicableSitesLabel: dto.applicableSitesLabel?.trim() || 'All Sites',
      isPaid: dto.isPaid ?? true,
      year,
    });
    return this.getHolidays(tenant, year);
  }

  async deleteHoliday(tenant: TenantContext, holidayId: number) {
    await this.databaseService.db
      .delete(holidays)
      .where(and(eq(holidays.id, holidayId), eq(holidays.tenantId, tenant.id)));
    return { success: true };
  }

  async getLeaveTypes(tenant: TenantContext) {
    await ensureTenantAttendanceDefaults(this.databaseService.db, tenant.id);
    return this.databaseService.db
      .select()
      .from(leaveTypes)
      .where(eq(leaveTypes.tenantId, tenant.id))
      .orderBy(asc(leaveTypes.id));
  }

  async upsertLeaveType(tenant: TenantContext, dto: UpsertLeaveTypeDto, leaveTypeId?: number) {
    await ensureTenantAttendanceDefaults(this.databaseService.db, tenant.id);
    const code = dto.code.trim().toUpperCase();

    if (leaveTypeId) {
      await this.databaseService.db
        .update(leaveTypes)
        .set({
          code,
          name: dto.name.trim(),
          ...(dto.annualQuota !== undefined ? { annualQuota: dto.annualQuota } : {}),
          ...(dto.carryForwardMax !== undefined ? { carryForwardMax: dto.carryForwardMax } : {}),
          ...(dto.isPaid !== undefined ? { isPaid: dto.isPaid } : {}),
          ...(dto.minNoticeDays !== undefined ? { minNoticeDays: dto.minNoticeDays } : {}),
          ...(dto.requiresApproval !== undefined ? { requiresApproval: dto.requiresApproval } : {}),
          ...(dto.encashable !== undefined ? { encashable: dto.encashable } : {}),
          ...(dto.status ? { status: dto.status } : {}),
        })
        .where(and(eq(leaveTypes.id, leaveTypeId), eq(leaveTypes.tenantId, tenant.id)));
      return this.getLeaveTypes(tenant);
    }

    await this.databaseService.db.insert(leaveTypes).values({
      uuid: randomUUID(),
      tenantId: tenant.id,
      code,
      name: dto.name.trim(),
      annualQuota: dto.annualQuota ?? 12,
      carryForwardMax: dto.carryForwardMax ?? 0,
      isPaid: dto.isPaid ?? true,
      minNoticeDays: dto.minNoticeDays ?? 0,
      requiresApproval: dto.requiresApproval ?? true,
      encashable: dto.encashable ?? false,
      status: dto.status ?? 'active',
    });

    return this.getLeaveTypes(tenant);
  }

  async deleteLeaveType(tenant: TenantContext, leaveTypeId: number) {
    await this.databaseService.db
      .delete(leaveTypes)
      .where(and(eq(leaveTypes.id, leaveTypeId), eq(leaveTypes.tenantId, tenant.id)));
    return { success: true };
  }

  // ── STAFF DIRECTORY, USER SITES & POLICY ASSIGNMENT ────────────────────────
  async getStaffDirectory(tenant: TenantContext, siteId?: number, search?: string) {
    await ensureTenantAttendanceDefaults(this.databaseService.db, tenant.id);

    const staffRows = await this.databaseService.db
      .select({
        id: users.id,
        uuid: users.uuid,
        username: users.username,
        fullName: users.fullName,
        email: users.email,
        phone: users.phone,
        status: users.status,
        profileCompleted: users.profileCompleted,
        roleCode: roles.code,
        roleName: roles.name,
      })
      .from(users)
      .innerJoin(roles, eq(users.roleId, roles.id))
      .where(
        and(
          eq(users.tenantId, tenant.id),
          isNull(users.deletedAt),
          ne(roles.code, 'super_admin'),
        ),
      )
      .orderBy(asc(users.fullName));

    const userIds = staffRows.map((u) => u.id);
    const siteAssignments = userIds.length
      ? await this.databaseService.db
          .select({
            userId: userSites.userId,
            siteId: sites.id,
            siteCode: sites.code,
            siteName: sites.name,
            companyName: companies.name,
          })
          .from(userSites)
          .innerJoin(sites, eq(userSites.siteId, sites.id))
          .leftJoin(companies, eq(sites.companyId, companies.id))
          .where(and(inArray(userSites.userId, userIds), eq(sites.tenantId, tenant.id), isNull(sites.deletedAt)))
      : [];

    const policyRows = userIds.length
      ? await this.databaseService.db
          .select({
            userId: userShiftAssignments.userId,
            shiftId: userShiftAssignments.shiftId,
            shiftCode: attendanceShifts.code,
            shiftName: attendanceShifts.name,
            startTime: attendanceShifts.startTime,
            endTime: attendanceShifts.endTime,
            shiftAttendanceMode: attendanceShifts.attendanceMode,
            userAttendanceMode: userShiftAssignments.attendanceMode,
            weeklyOffDays: userShiftAssignments.weeklyOffDays,
            geofenceEnforced: userShiftAssignments.geofenceEnforced,
            dailyWageRate: userShiftAssignments.dailyWageRate,
            overtimeHourlyRate: userShiftAssignments.overtimeHourlyRate,
          })
          .from(userShiftAssignments)
          .innerJoin(attendanceShifts, eq(userShiftAssignments.shiftId, attendanceShifts.id))
          .where(inArray(userShiftAssignments.userId, userIds))
      : [];

    const [defaultShift] = await this.databaseService.db
      .select()
      .from(attendanceShifts)
      .where(and(eq(attendanceShifts.tenantId, tenant.id), eq(attendanceShifts.status, 'active')))
      .orderBy(desc(attendanceShifts.isDefault), asc(attendanceShifts.id))
      .limit(1);

    const sitesByUser = new Map<number, typeof siteAssignments>();
    for (const sa of siteAssignments) {
      const list = sitesByUser.get(sa.userId) ?? [];
      list.push(sa);
      sitesByUser.set(sa.userId, list);
    }

    const policyByUser = new Map<number, (typeof policyRows)[number]>();
    for (const p of policyRows) {
      policyByUser.set(p.userId, p);
    }

    return staffRows
      .map((u) => {
        const assignedSites = sitesByUser.get(u.id) ?? [];
        const policy = policyByUser.get(u.id);
        return {
          ...u,
          assignedSites,
          shiftId: policy?.shiftId ?? defaultShift?.id ?? null,
          shiftLabel: policy
            ? `${policy.shiftName} (${policy.startTime} - ${policy.endTime})`
            : defaultShift
              ? `${defaultShift.name} (${defaultShift.startTime} - ${defaultShift.endTime})`
              : 'General Shift (09:00 - 18:00)',
          geofenceEnforced: policy?.geofenceEnforced ?? true,
          attendanceMode: policy?.userAttendanceMode ?? null,
          effectiveAttendanceMode:
            policy?.userAttendanceMode ??
            policy?.shiftAttendanceMode ??
            defaultShift?.attendanceMode ??
            'shift_wise',
          weeklyOffDays: parseWeeklyOffDays(policy?.weeklyOffDays),
          dailyWageRate: Number(policy?.dailyWageRate ?? 0),
          overtimeHourlyRate: Number(policy?.overtimeHourlyRate ?? 0),
        };
      })
      .filter((u) => {
        if (siteId && !u.assignedSites.some((s) => s.siteId === siteId)) return false;
        if (search?.trim()) {
          const q = search.trim().toLowerCase();
          return (
            u.fullName.toLowerCase().includes(q) ||
            u.username.toLowerCase().includes(q) ||
            (u.email || '').toLowerCase().includes(q)
          );
        }
        return true;
      });
  }

  async assignStaffPolicy(
    tenant: TenantContext,
    userId: number,
    dto: AssignStaffPolicyDto,
    callerId: number,
  ) {
    const [targetUser] = await this.databaseService.db
      .select({ id: users.id, tenantId: users.tenantId })
      .from(users)
      .where(and(eq(users.id, userId), eq(users.tenantId, tenant.id), isNull(users.deletedAt)))
      .limit(1);

    if (!targetUser) {
      throw new NotFoundException('Staff member not found in this workspace.');
    }

    if (
      dto.fullName !== undefined ||
      dto.email !== undefined ||
      dto.phone !== undefined ||
      dto.roleId !== undefined ||
      dto.status !== undefined
    ) {
      if (dto.roleId !== undefined) {
        const [validRole] = await this.databaseService.db
          .select({ id: roles.id })
          .from(roles)
          .where(and(eq(roles.id, dto.roleId), or(eq(roles.tenantId, tenant.id), isNull(roles.tenantId))))
          .limit(1);
        if (!validRole) {
          throw new BadRequestException('Selected role does not belong to this workspace.');
        }
      }

      await this.databaseService.db
        .update(users)
        .set({
          ...(dto.fullName !== undefined ? { fullName: dto.fullName.trim() } : {}),
          ...(dto.email !== undefined ? { email: dto.email.trim() } : {}),
          ...(dto.phone !== undefined ? { phone: dto.phone.trim() || null } : {}),
          ...(dto.roleId !== undefined ? { roleId: dto.roleId } : {}),
          ...(dto.status !== undefined
            ? { status: dto.status.trim() as 'active' | 'inactive' | 'locked' }
            : {}),
          updatedAt: new Date(),
        })
        .where(eq(users.id, userId));
    }

    if (dto.siteIds !== undefined) {
      const uniqueIds = Array.from(new Set(dto.siteIds.filter((id) => id > 0)));
      if (uniqueIds.length > 0) {
        const validSites = await this.databaseService.db
          .select({ id: sites.id })
          .from(sites)
          .where(
            and(
              inArray(sites.id, uniqueIds),
              eq(sites.tenantId, tenant.id),
              isNull(sites.deletedAt),
            ),
          );
        if (validSites.length !== uniqueIds.length) {
          throw new BadRequestException('One or more selected sites do not belong to this tenant.');
        }
      }

      await this.databaseService.db.delete(userSites).where(eq(userSites.userId, userId));
      if (uniqueIds.length > 0) {
        await this.databaseService.db
          .insert(userSites)
          .values(uniqueIds.map((siteId) => ({ userId, siteId })));
      }
    }

    if (
      dto.shiftId !== undefined ||
      dto.attendanceMode !== undefined ||
      dto.geofenceEnforced !== undefined ||
      dto.dailyWageRate !== undefined ||
      dto.overtimeHourlyRate !== undefined ||
      dto.weeklyOffDays !== undefined
    ) {
      const currentShift = await this.resolveShiftForUser(tenant.id, userId);
      const targetShiftId = dto.shiftId ?? currentShift.id;
      const weeklyOffStr =
        dto.weeklyOffDays !== undefined ? serializeWeeklyOffDays(dto.weeklyOffDays) : undefined;
      const targetAttendanceMode =
        dto.attendanceMode === undefined
          ? undefined
          : dto.attendanceMode === 'inherit'
            ? null
            : dto.attendanceMode;

      const [existingPolicy] = await this.databaseService.db
        .select()
        .from(userShiftAssignments)
        .where(eq(userShiftAssignments.userId, userId))
        .limit(1);

      if (existingPolicy) {
        await this.databaseService.db
          .update(userShiftAssignments)
          .set({
            shiftId: targetShiftId,
            ...(targetAttendanceMode !== undefined ? { attendanceMode: targetAttendanceMode } : {}),
            ...(weeklyOffStr !== undefined ? { weeklyOffDays: weeklyOffStr } : {}),
            ...(dto.geofenceEnforced !== undefined ? { geofenceEnforced: dto.geofenceEnforced } : {}),
            ...(dto.dailyWageRate !== undefined ? { dailyWageRate: dto.dailyWageRate.toFixed(2) } : {}),
            ...(dto.overtimeHourlyRate !== undefined
              ? { overtimeHourlyRate: dto.overtimeHourlyRate.toFixed(2) }
              : {}),
          })
          .where(eq(userShiftAssignments.userId, userId));
      } else {
        await this.databaseService.db.insert(userShiftAssignments).values({
          userId,
          tenantId: tenant.id,
          shiftId: targetShiftId,
          attendanceMode: targetAttendanceMode ?? null,
          weeklyOffDays: weeklyOffStr ?? null,
          geofenceEnforced: dto.geofenceEnforced ?? true,
          dailyWageRate: (dto.dailyWageRate ?? 0).toFixed(2),
          overtimeHourlyRate: (dto.overtimeHourlyRate ?? 0).toFixed(2),
        });
      }
    }

    await this.databaseService.db.insert(auditLogs).values({
      tenantId: tenant.id,
      userId: callerId,
      action: 'trushift.staff_policy_update',
      entity: 'user',
      entityId: String(userId),
      diffJson: dto,
    });

    const directory = await this.getStaffDirectory(tenant);
    return directory.find((u) => u.id === userId) || { success: true };
  }

  /** Bulk assign recurring Week Off day(s) for selected staff (Admin only). */
  async bulkAssignWeeklyOffs(
    tenant: TenantContext,
    callerId: number,
    dto: BulkAssignWeeklyOffDto,
  ) {
    const uniqueUserIds = Array.from(new Set(dto.userIds.filter((id) => id > 0)));
    if (uniqueUserIds.length === 0) {
      throw new BadRequestException('Select at least one valid staff member.');
    }

    const validUsers = await this.databaseService.db
      .select({ id: users.id })
      .from(users)
      .where(
        and(
          eq(users.tenantId, tenant.id),
          isNull(users.deletedAt),
          inArray(users.id, uniqueUserIds),
        ),
      );
    if (validUsers.length !== uniqueUserIds.length) {
      throw new BadRequestException('One or more selected staff members do not belong to this workspace.');
    }

    await ensureTenantAttendanceDefaults(this.databaseService.db, tenant.id);
    const [defaultShift] = await this.databaseService.db
      .select({ id: attendanceShifts.id })
      .from(attendanceShifts)
      .where(and(eq(attendanceShifts.tenantId, tenant.id), eq(attendanceShifts.status, 'active')))
      .orderBy(desc(attendanceShifts.isDefault), asc(attendanceShifts.id))
      .limit(1);

    const normalizedDays = parseWeeklyOffDays(dto.weeklyOffDays);
    const serialized = serializeWeeklyOffDays(normalizedDays);

    const existingPolicies = await this.databaseService.db
      .select({ userId: userShiftAssignments.userId })
      .from(userShiftAssignments)
      .where(inArray(userShiftAssignments.userId, uniqueUserIds));
    const existingSet = new Set(existingPolicies.map((p) => p.userId));

    const existingIds = uniqueUserIds.filter((id) => existingSet.has(id));
    const missingIds = uniqueUserIds.filter((id) => !existingSet.has(id));

    if (existingIds.length > 0) {
      await this.databaseService.db
        .update(userShiftAssignments)
        .set({ weeklyOffDays: serialized })
        .where(inArray(userShiftAssignments.userId, existingIds));
    }

    if (missingIds.length > 0) {
      const targetShiftId = defaultShift?.id ?? 1;
      await this.databaseService.db.insert(userShiftAssignments).values(
        missingIds.map((userId) => ({
          userId,
          tenantId: tenant.id,
          shiftId: targetShiftId,
          weeklyOffDays: serialized,
          geofenceEnforced: true,
          dailyWageRate: '0.00',
          overtimeHourlyRate: '0.00',
        })),
      );
    }

    await this.databaseService.db.insert(auditLogs).values({
      tenantId: tenant.id,
      userId: callerId,
      action: 'trushift.staff_weekly_off_bulk_update',
      entity: 'user_shift_assignments',
      entityId: uniqueUserIds.join(','),
      diffJson: { userIds: uniqueUserIds, weeklyOffDays: normalizedDays },
    });

    return {
      success: true,
      updatedCount: uniqueUserIds.length,
      weeklyOffDays: normalizedDays,
    };
  }

  /** Assign, override to working day, or clear specific calendar date Week Offs per user (Admin only). */
  async upsertUserWeekOffDates(
    tenant: TenantContext,
    callerId: number,
    dto: UpsertUserWeekOffDatesDto,
  ) {
    const rawUserIds = [
      ...(dto.userId ? [dto.userId] : []),
      ...(dto.userIds ?? []),
    ];
    const targetUserIds = Array.from(new Set(rawUserIds.filter((id) => id > 0)));
    if (targetUserIds.length === 0) {
      throw new BadRequestException('Provide userId or userIds.');
    }

    const uniqueDates = Array.from(new Set(dto.dates.map((d) => d.trim())));
    if (uniqueDates.length === 0) {
      throw new BadRequestException('Provide at least one date.');
    }
    for (const dateKey of uniqueDates) {
      if (!isValidIsoDateKey(dateKey)) {
        throw new BadRequestException(`Invalid calendar date: ${dateKey}`);
      }
    }

    const validUsers = await this.databaseService.db
      .select({ id: users.id })
      .from(users)
      .where(
        and(
          eq(users.tenantId, tenant.id),
          isNull(users.deletedAt),
          inArray(users.id, targetUserIds),
        ),
      );
    if (validUsers.length !== targetUserIds.length) {
      throw new BadRequestException('One or more selected staff members do not belong to this workspace.');
    }

    // Check payroll locks across all affected months and assigned sites
    const uniqueMonths = Array.from(new Set(uniqueDates.map((d) => d.slice(0, 7))));
    const [locks, userSiteRows, policyRows] = await Promise.all([
      this.databaseService.db
        .select()
        .from(musterRollLocks)
        .where(
          and(
            eq(musterRollLocks.tenantId, tenant.id),
            inArray(musterRollLocks.monthKey, uniqueMonths),
          ),
        ),
      this.databaseService.db
        .select({ userId: userSites.userId, siteId: userSites.siteId })
        .from(userSites)
        .where(inArray(userSites.userId, targetUserIds)),
      this.databaseService.db
        .select({ userId: userShiftAssignments.userId, weeklyOffDays: userShiftAssignments.weeklyOffDays })
        .from(userShiftAssignments)
        .where(inArray(userShiftAssignments.userId, targetUserIds)),
    ]);

    const sitesByUser = new Map<number, number[]>();
    for (const us of userSiteRows) {
      const arr = sitesByUser.get(us.userId) ?? [];
      arr.push(us.siteId);
      sitesByUser.set(us.userId, arr);
    }

    for (const monthKey of uniqueMonths) {
      const monthLocks = locks.filter((l) => l.monthKey === monthKey);
      if (monthLocks.length === 0) continue;
      if (monthLocks.some((l) => l.siteId === 0)) {
        throw new BadRequestException(
          `Attendance period ${monthKey} is locked for payroll and cannot be modified.`,
        );
      }
      for (const uid of targetUserIds) {
        const uSites = sitesByUser.get(uid) ?? [];
        if (monthLocks.some((l) => uSites.includes(l.siteId))) {
          throw new BadRequestException(
            `Attendance period ${monthKey} is locked for payroll for one or more selected staff sites.`,
          );
        }
      }
    }

    const recurringByUser = new Map<number, Set<number>>();
    for (const p of policyRows) {
      recurringByUser.set(p.userId, new Set(parseWeeklyOffDays(p.weeklyOffDays)));
    }

    const trimmedNote = dto.note?.trim() || null;
    const toDelete: Array<{ userId: number; offDate: string }> = [];
    const toUpsert: Array<{
      tenantId: number;
      userId: number;
      offDate: string;
      overrideType: 'wo' | 'working';
      note: string | null;
      assignedById: number;
    }> = [];

    for (const uid of targetUserIds) {
      const recurringSet = recurringByUser.get(uid) ?? new Set<number>();
      for (const dateKey of uniqueDates) {
        const isRecurring = recurringSet.has(getIsoWeekdayForDateKey(dateKey));
        if (
          dto.mode === 'clear' ||
          (dto.mode === 'wo' && isRecurring && !trimmedNote) ||
          (dto.mode === 'working' && !isRecurring)
        ) {
          toDelete.push({ userId: uid, offDate: dateKey });
        } else {
          toUpsert.push({
            tenantId: tenant.id,
            userId: uid,
            offDate: dateKey,
            overrideType: dto.mode === 'working' ? 'working' : 'wo',
            note: trimmedNote,
            assignedById: callerId,
          });
        }
      }
    }

    if (toDelete.length > 0) {
      await this.databaseService.db
        .delete(userWeekOffOverrides)
        .where(
          and(
            eq(userWeekOffOverrides.tenantId, tenant.id),
            or(
              ...toDelete.map((pair) =>
                and(
                  eq(userWeekOffOverrides.userId, pair.userId),
                  eq(userWeekOffOverrides.offDate, pair.offDate),
                ),
              ),
            ),
          ),
        );
    }

    for (const row of toUpsert) {
      await this.databaseService.db
        .insert(userWeekOffOverrides)
        .values(row)
        .onDuplicateKeyUpdate({
          set: {
            overrideType: row.overrideType,
            note: row.note,
            assignedById: callerId,
          },
        });
    }

    await this.databaseService.db.insert(auditLogs).values({
      tenantId: tenant.id,
      userId: callerId,
      action: 'trushift.user_week_off_dates_update',
      entity: 'user_week_off_overrides',
      entityId: targetUserIds.join(','),
      diffJson: {
        userIds: targetUserIds,
        dates: uniqueDates,
        mode: dto.mode,
        note: trimmedNote,
      },
    });

    return {
      success: true,
      userIds: targetUserIds,
      dates: uniqueDates,
      mode: dto.mode,
    };
  }

  // ── DASHBOARD, MUSTER ROLL, LOCK & PAYROLL ANALYTICS ───────────────────────
  async getDashboard(tenant: TenantContext, dateParam?: string) {
    const dateKey =
      dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam)
        ? dateParam
        : toIstDateKey(new Date());

    const dayStart = new Date(new Date(`${dateKey}T00:00:00Z`).getTime() - IST_OFFSET_MS);
    const dayEnd = new Date(new Date(`${dateKey}T23:59:59Z`).getTime() - IST_OFFSET_MS);

    const [staff, activeSites, todayPunches, todayLeaves, pendingOverrides, pendingRegs] =
      await Promise.all([
        this.getStaffDirectory(tenant),
        this.databaseService.db
          .select({
            id: sites.id,
            code: sites.code,
            name: sites.name,
            companyName: companies.name,
          })
          .from(sites)
          .leftJoin(companies, eq(sites.companyId, companies.id))
          .where(and(eq(sites.tenantId, tenant.id), isNull(sites.deletedAt), eq(sites.status, 'active'))),
        this.databaseService.db
          .select({
            uuid: staffAttendanceLogs.uuid,
            userId: staffAttendanceLogs.userId,
            staffName: users.fullName,
            roleName: roles.name,
            siteId: staffAttendanceLogs.siteId,
            siteName: sites.name,
            siteCode: sites.code,
            punchType: staffAttendanceLogs.punchType,
            distanceMeters: staffAttendanceLogs.distanceMeters,
            geofenceRadiusMeters: staffAttendanceLogs.geofenceRadiusMeters,
            geofenceVerified: staffAttendanceLogs.geofenceVerified,
            photoUrl: staffAttendanceLogs.photoUrl,
            livenessVerified: staffAttendanceLogs.livenessVerified,
            punchedAt: staffAttendanceLogs.punchedAt,
          })
          .from(staffAttendanceLogs)
          .innerJoin(users, eq(staffAttendanceLogs.userId, users.id))
          .leftJoin(roles, eq(users.roleId, roles.id))
          .innerJoin(sites, eq(staffAttendanceLogs.siteId, sites.id))
          .where(
            and(
              eq(staffAttendanceLogs.tenantId, tenant.id),
              gte(staffAttendanceLogs.punchedAt, dayStart),
              lte(staffAttendanceLogs.punchedAt, dayEnd),
            ),
          )
          .orderBy(desc(staffAttendanceLogs.punchedAt)),
        this.databaseService.db
          .select({ userId: leaveRequests.userId })
          .from(leaveRequests)
          .where(
            and(
              eq(leaveRequests.tenantId, tenant.id),
              eq(leaveRequests.status, 'approved'),
              lte(leaveRequests.fromDate, dateKey),
              gte(leaveRequests.toDate, dateKey),
            ),
          ),
        this.databaseService.db
          .select({ id: geofenceOverrideRequests.id })
          .from(geofenceOverrideRequests)
          .where(and(eq(geofenceOverrideRequests.tenantId, tenant.id), eq(geofenceOverrideRequests.status, 'pending'))),
        this.databaseService.db
          .select({ id: attendanceRegularizations.id })
          .from(attendanceRegularizations)
          .where(and(eq(attendanceRegularizations.tenantId, tenant.id), eq(attendanceRegularizations.status, 'pending'))),
      ]);

    const presentUserIds = new Set(todayPunches.map((p) => p.userId));
    const onLeaveIds = new Set(todayLeaves.map((l) => l.userId));
    const verifiedPunches = todayPunches.filter((p) => Boolean(p.geofenceVerified)).length;
    const totalStaff = staff.filter((s) => s.status === 'active').length;

    const freeModeUserIds = new Set(
      staff.filter((st) => st.effectiveAttendanceMode === 'free').map((st) => st.id),
    );
    const lateUserIds = new Set<number>();
    for (const p of todayPunches) {
      if (p.punchType !== 'check_in') continue;
      if (freeModeUserIds.has(p.userId)) continue;
      const istMins = new Date(new Date(p.punchedAt).getTime() + IST_OFFSET_MS);
      const mins = istMins.getUTCHours() * 60 + istMins.getUTCMinutes();
      if (mins > 9 * 60 + 15) {
        lateUserIds.add(p.userId);
      }
    }

    const siteBreakdown = activeSites.map((s) => {
      const assignedToSite = staff.filter((st) =>
        st.assignedSites.some((as) => as.siteId === s.id),
      );
      const checkedInAtSite = new Set(
        todayPunches.filter((p) => p.siteId === s.id && p.punchType === 'check_in').map((p) => p.userId),
      );
      const present = checkedInAtSite.size;
      const total = assignedToSite.length;
      const onLeave = assignedToSite.filter((st) => onLeaveIds.has(st.id)).length;
      const absent = Math.max(0, total - present - onLeave);
      const rate = total > 0 ? Math.round((present / total) * 100) : 0;
      return {
        siteId: s.id,
        siteCode: s.code,
        site: s.name,
        company: s.companyName || tenant.name,
        total,
        present,
        late: assignedToSite.filter((st) => lateUserIds.has(st.id)).length,
        absent,
        onLeave,
        rate,
      };
    });

    return {
      dateKey,
      kpis: {
        totalStaff,
        presentToday: presentUserIds.size,
        geofenceVerifiedPct:
          todayPunches.length > 0
            ? Number(((verifiedPunches / todayPunches.length) * 100).toFixed(1))
            : 100,
        lateArrivals: lateUserIds.size,
        absentOrLeave: Math.max(0, totalStaff - presentUserIds.size),
        pendingApprovals: pendingOverrides.length + pendingRegs.length,
      },
      siteBreakdown,
      recentPunches: todayPunches.slice(0, 20),
    };
  }

  async getMusterRoll(tenant: TenantContext, monthParam?: string, siteId?: number) {
    const monthKey =
      monthParam && /^\d{4}-\d{2}$/.test(monthParam)
        ? monthParam
        : this.getCurrentIstMonthKey();

    await ensureTenantAttendanceDefaults(this.databaseService.db, tenant.id);
    const { start, end } = this.getMonthUtcWindow(monthKey);
    const year = Number(monthKey.slice(0, 4));
    const month = Number(monthKey.slice(5, 7));
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();

    const monthStartKey = `${monthKey}-01`;
    const monthEndKey = `${monthKey}-31`;

    const [staff, punchRows, holidayRows, leaveRows, locks, weekOffOverrideRows] = await Promise.all([
      this.getStaffDirectory(tenant, siteId),
      this.databaseService.db
        .select({
          uuid: staffAttendanceLogs.uuid,
          userId: staffAttendanceLogs.userId,
          siteId: staffAttendanceLogs.siteId,
          punchType: staffAttendanceLogs.punchType,
          punchedAt: staffAttendanceLogs.punchedAt,
          distanceMeters: staffAttendanceLogs.distanceMeters,
          geofenceVerified: staffAttendanceLogs.geofenceVerified,
          photoUrl: staffAttendanceLogs.photoUrl,
          remarks: staffAttendanceLogs.remarks,
        })
        .from(staffAttendanceLogs)
        .where(
          and(
            eq(staffAttendanceLogs.tenantId, tenant.id),
            gte(staffAttendanceLogs.punchedAt, start),
            lte(staffAttendanceLogs.punchedAt, end),
          ),
        )
        .orderBy(asc(staffAttendanceLogs.punchedAt)),
      this.getHolidays(tenant, year),
      this.databaseService.db
        .select({
          userId: leaveRequests.userId,
          fromDate: leaveRequests.fromDate,
          toDate: leaveRequests.toDate,
          daysCount: leaveRequests.daysCount,
          halfDayPart: leaveRequests.halfDayPart,
          leaveCode: leaveTypes.code,
          isPaid: leaveTypes.isPaid,
        })
        .from(leaveRequests)
        .innerJoin(leaveTypes, eq(leaveRequests.leaveTypeId, leaveTypes.id))
        .where(and(eq(leaveRequests.tenantId, tenant.id), eq(leaveRequests.status, 'approved'))),
      this.databaseService.db
        .select()
        .from(musterRollLocks)
        .where(and(eq(musterRollLocks.tenantId, tenant.id), eq(musterRollLocks.monthKey, monthKey))),
      this.databaseService.db
        .select({
          userId: userWeekOffOverrides.userId,
          offDate: userWeekOffOverrides.offDate,
          overrideType: userWeekOffOverrides.overrideType,
          note: userWeekOffOverrides.note,
        })
        .from(userWeekOffOverrides)
        .where(
          and(
            eq(userWeekOffOverrides.tenantId, tenant.id),
            gte(userWeekOffOverrides.offDate, monthStartKey),
            lte(userWeekOffOverrides.offDate, monthEndKey),
          ),
        )
        .orderBy(asc(userWeekOffOverrides.offDate)),
    ]);

    const overridesByUser = new Map<
      number,
      Array<{ offDate: string; overrideType: 'wo' | 'working'; note: string | null }>
    >();
    for (const ov of weekOffOverrideRows) {
      const list = overridesByUser.get(ov.userId) ?? [];
      list.push(ov);
      overridesByUser.set(ov.userId, list);
    }

    const rows = [];
    for (const s of staff) {
      const shift = await this.resolveShiftForUser(tenant.id, s.id);
      const userOverrides = overridesByUser.get(s.id) ?? [];
      const userPunches = punchRows
        .filter((p) => p.userId === s.id)
        .map((p) => ({
          uuid: p.uuid,
          userId: p.userId,
          siteId: p.siteId,
          punchType: p.punchType,
          punchedAt: new Date(p.punchedAt),
          distanceMeters: Number(p.distanceMeters),
          geofenceVerified: Boolean(p.geofenceVerified),
          photoUrl: p.photoUrl,
          remarks: p.remarks,
        }));

      const userLeaves = leaveRows
        .filter((l) => l.userId === s.id)
        .map((l) => ({
          fromDate: l.fromDate,
          toDate: l.toDate,
          daysCount: Number(l.daysCount),
          halfDayPart: l.halfDayPart,
          leaveCode: l.leaveCode,
          isPaid: Boolean(l.isPaid),
        }));

      const daySummaries = computeMonthlyEmployeeSummaries({
        monthKey,
        shift,
        userSiteIds: s.assignedSites.map((as) => as.siteId),
        weeklyOffDays: s.weeklyOffDays,
        weekOffOverrides: userOverrides,
        punches: userPunches,
        holidays: holidayRows.map((h) => ({
          holidayDate: h.holidayDate,
          name: h.name,
          siteId: h.siteId,
          isPaid: Boolean(h.isPaid),
        })),
        approvedLeaves: userLeaves,
      });

      const p = daySummaries.filter((d) => d.code === 'P' || d.code === 'LT').length;
      const hd = daySummaries.filter((d) => d.code === 'HD').length;
      const a = daySummaries.filter((d) => d.code === 'A').length;
      const l = daySummaries.filter((d) => d.code === 'L').length;
      const wo = daySummaries.filter((d) => d.code === 'WO').length;
      const h = daySummaries.filter((d) => d.code === 'H').length;
      const overtimeHrs = Number(
        (daySummaries.reduce((sum, d) => sum + d.overtimeMinutes, 0) / 60).toFixed(1),
      );
      const payableDays = Number((p + l + wo + h + hd * 0.5).toFixed(1));

      rows.push({
        userId: s.id,
        empCode: s.username.toUpperCase(),
        name: s.fullName,
        role: s.roleName,
        site: s.assignedSites[0]?.siteName || 'Unassigned',
        dailyWageRate: s.dailyWageRate,
        overtimeHourlyRate: s.overtimeHourlyRate,
        weeklyOffDays: s.weeklyOffDays,
        weekOffOverrides: userOverrides.map((o) => ({
          date: o.offDate,
          overrideType: o.overrideType,
          note: o.note,
        })),
        p,
        hd,
        a,
        l,
        wo,
        h,
        overtimeHrs,
        payableDays,
        lateCount: daySummaries.filter((d) => d.isLate).length,
        totalWorkHrs: Number(
          (daySummaries.reduce((sum, d) => sum + d.workedMinutes, 0) / 60).toFixed(1),
        ),
        attendance: daySummaries.map((d) => d.code),
      });
    }

    const matchingLocks = locks.filter(
      (lk) => lk.siteId === 0 || (siteId !== undefined && lk.siteId === siteId),
    );
    const isLocked = matchingLocks.length > 0;
    const effectiveLock =
      matchingLocks.find((lk) => siteId !== undefined && lk.siteId === siteId) ??
      matchingLocks[0] ??
      null;

    return {
      monthKey,
      daysInMonth,
      isLocked,
      lockInfo: effectiveLock,
      rows,
    };
  }

  async lockMusterRoll(tenant: TenantContext, callerId: number, dto: LockMusterRollDto) {
    const siteId = dto.siteId ?? 0;
    const existing = await this.databaseService.db
      .select()
      .from(musterRollLocks)
      .where(
        and(
          eq(musterRollLocks.tenantId, tenant.id),
          eq(musterRollLocks.monthKey, dto.monthKey),
          eq(musterRollLocks.siteId, siteId),
        ),
      )
      .limit(1);

    if (existing[0]) {
      return { success: true, alreadyLocked: true, lock: existing[0] };
    }

    await this.databaseService.db.insert(musterRollLocks).values({
      tenantId: tenant.id,
      monthKey: dto.monthKey,
      siteId,
      lockedById: callerId,
      notes: dto.notes?.trim() || null,
    });

    await this.databaseService.db.insert(auditLogs).values({
      tenantId: tenant.id,
      userId: callerId,
      action: 'trushift.muster_roll_lock',
      entity: 'muster_roll_locks',
      entityId: `${dto.monthKey}:${siteId}`,
      diffJson: {
        monthKey: dto.monthKey,
        siteId,
        notes: dto.notes?.trim() || null,
      },
    });

    return { success: true, monthKey: dto.monthKey, siteId };
  }

  async unlockMusterRoll(tenant: TenantContext, callerId: number, dto: LockMusterRollDto) {
    const siteId = dto.siteId ?? 0;
    const existing = await this.databaseService.db
      .select()
      .from(musterRollLocks)
      .where(
        and(
          eq(musterRollLocks.tenantId, tenant.id),
          eq(musterRollLocks.monthKey, dto.monthKey),
          eq(musterRollLocks.siteId, siteId),
        ),
      )
      .limit(1);

    if (!existing[0]) {
      return { success: true, alreadyUnlocked: true, monthKey: dto.monthKey, siteId };
    }

    await this.databaseService.db
      .delete(musterRollLocks)
      .where(
        and(
          eq(musterRollLocks.tenantId, tenant.id),
          eq(musterRollLocks.monthKey, dto.monthKey),
          eq(musterRollLocks.siteId, siteId),
        ),
      );

    await this.databaseService.db.insert(auditLogs).values({
      tenantId: tenant.id,
      userId: callerId,
      action: 'trushift.muster_roll_unlock',
      entity: 'muster_roll_locks',
      entityId: `${dto.monthKey}:${siteId}`,
      diffJson: {
        monthKey: dto.monthKey,
        siteId,
        unlockedLockId: existing[0].id,
        notes: dto.notes?.trim() || null,
      },
    });

    return { success: true, monthKey: dto.monthKey, siteId };
  }

  async getPayrollAnalytics(tenant: TenantContext, monthParam?: string, siteId?: number) {
    const muster = await this.getMusterRoll(tenant, monthParam, siteId);

    const payrollRows = muster.rows.map((r) => {
      const dailyRate = r.dailyWageRate > 0 ? r.dailyWageRate : 1000;
      const otRate = r.overtimeHourlyRate > 0 ? r.overtimeHourlyRate : Math.round(dailyRate / 8);
      const baseSalary = Math.round(r.payableDays * dailyRate);
      const overtimePay = Math.round(r.overtimeHrs * otRate);
      const lateDeduction = r.lateCount > 3 ? (r.lateCount - 3) * Math.round(dailyRate * 0.25) : 0;
      const netPayable = Math.max(0, baseSalary + overtimePay - lateDeduction);

      return {
        userId: r.userId,
        empCode: r.empCode,
        name: r.name,
        role: r.role,
        site: r.site,
        payableDays: r.payableDays,
        totalWorkHrs: r.totalWorkHrs,
        overtimeHrs: r.overtimeHrs,
        lateMarks: r.lateCount,
        baseSalary,
        overtimePay,
        lateDeduction,
        netPayable,
      };
    });

    const totalManHours = Number(
      payrollRows.reduce((s, r) => s + r.totalWorkHrs, 0).toFixed(1),
    );
    const totalOvertimeHours = Number(
      payrollRows.reduce((s, r) => s + r.overtimeHrs, 0).toFixed(1),
    );
    const totalNetPayable = payrollRows.reduce((s, r) => s + r.netPayable, 0);
    const totalDeductions = payrollRows.reduce((s, r) => s + r.lateDeduction, 0);

    return {
      monthKey: muster.monthKey,
      isLocked: muster.isLocked,
      summary: {
        totalManHours,
        totalOvertimeHours,
        totalNetPayable,
        totalDeductions,
      },
      rows: payrollRows,
    };
  }

  async exportMusterCsv(tenant: TenantContext, monthParam?: string, siteId?: number): Promise<string> {
    const muster = await this.getMusterRoll(tenant, monthParam, siteId);
    const dayHeaders = Array.from({ length: muster.daysInMonth }, (_, i) => `D${i + 1}`);
    const header = [
      'Employee Code',
      'Name',
      'Role',
      'Site',
      ...dayHeaders,
      'Present',
      'Half Day',
      'Absent',
      'Leave',
      'Weekly Off',
      'Holiday',
      'Payable Days',
      'Overtime Hrs',
    ];
    const lines = [header.map(formatCsvCell).join(',')];
    for (const r of muster.rows) {
      lines.push(
        [
          r.empCode,
          r.name,
          r.role,
          r.site,
          ...r.attendance,
          r.p,
          r.hd,
          r.a,
          r.l,
          r.wo,
          r.h,
          r.payableDays,
          r.overtimeHrs,
        ]
          .map(formatCsvCell)
          .join(','),
      );
    }
    return lines.join('\r\n');
  }

  // ── SELF-SERVICE ACCOUNT DEACTIVATION & ADMIN DELETION APPROVAL ────────────
  async requestAccountDeletion(
    tenant: TenantContext,
    userId: number,
    dto: RequestAccountDeletionDto,
  ) {
    const [target] = await this.databaseService.db
      .select({
        user: users,
        roleCode: roles.code,
      })
      .from(users)
      .innerJoin(roles, eq(users.roleId, roles.id))
      .where(and(eq(users.id, userId), eq(users.tenantId, tenant.id), isNull(users.deletedAt)))
      .limit(1);

    if (!target) {
      throw new NotFoundException('User account not found in this workspace.');
    }
    if ((target.roleCode || '').toLowerCase() === 'super_admin') {
      throw new ForbiddenException('Super Administrator accounts cannot be deleted from mobile.');
    }

    const [existingPending] = await this.databaseService.db
      .select()
      .from(accountDeletionRequests)
      .where(
        and(
          eq(accountDeletionRequests.tenantId, tenant.id),
          eq(accountDeletionRequests.userId, userId),
          eq(accountDeletionRequests.status, 'pending'),
        ),
      )
      .limit(1);

    const requestUuid = existingPending?.uuid ?? randomUUID();
    const cleanedReason = dto.reason?.trim() || 'Requested account deletion from TrueShift mobile app';

    if (!existingPending) {
      await this.databaseService.db.insert(accountDeletionRequests).values({
        uuid: requestUuid,
        tenantId: tenant.id,
        userId,
        reason: cleanedReason,
        status: 'pending',
      });
    }

    // Immediately deactivate user account & revoke active tokens/push registrations.
    await this.databaseService.db
      .update(users)
      .set({ status: 'inactive' })
      .where(and(eq(users.id, userId), eq(users.tenantId, tenant.id)));

    await this.databaseService.db
      .update(refreshTokens)
      .set({ revokedAt: new Date() })
      .where(and(eq(refreshTokens.userId, userId), isNull(refreshTokens.revokedAt)));

    await this.databaseService.db
      .update(userFcmTokens)
      .set({ isActive: false })
      .where(eq(userFcmTokens.userId, userId));

    await this.databaseService.db.insert(auditLogs).values({
      tenantId: tenant.id,
      userId,
      action: 'account_deletion.requested',
      entity: 'user',
      entityId: target.user.uuid,
      diffJson: {
        requestUuid,
        previousStatus: target.user.status,
        newStatus: 'inactive',
        reason: cleanedReason,
      },
    });

    void this.notificationsService?.createNotification(tenant.id, {
      roleCode: 'admin',
      type: 'TRUSHIFT_ACCOUNT_DELETION',
      title: `Account Deletion Request: ${target.user.fullName}`,
      message: `${target.user.fullName} (@${target.user.username}) deactivated their account and requested permanent ID deletion.`,
      data: {
        uuid: requestUuid,
        userId,
        link: '/trushift/staff',
      },
    });

    return {
      uuid: requestUuid,
      status: 'pending',
      accountStatus: 'inactive',
      message: 'Your account has been deactivated and your deletion request was sent to your administrator.',
    };
  }

  async getAccountDeletionRequests(tenant: TenantContext, status?: string) {
    const conditions = [eq(accountDeletionRequests.tenantId, tenant.id)];
    if (status && status !== 'all') {
      conditions.push(eq(accountDeletionRequests.status, status as any));
    }

    const rows = await this.databaseService.db
      .select({
        id: accountDeletionRequests.id,
        uuid: accountDeletionRequests.uuid,
        userId: accountDeletionRequests.userId,
        reason: accountDeletionRequests.reason,
        status: accountDeletionRequests.status,
        reviewedById: accountDeletionRequests.reviewedById,
        reviewedAt: accountDeletionRequests.reviewedAt,
        reviewerNote: accountDeletionRequests.reviewerNote,
        createdAt: accountDeletionRequests.createdAt,
        updatedAt: accountDeletionRequests.updatedAt,
        userName: users.fullName,
        username: users.username,
        userEmail: users.email,
        userPhone: users.phone,
        userStatus: users.status,
        userDeletedAt: users.deletedAt,
        roleName: roles.name,
      })
      .from(accountDeletionRequests)
      .innerJoin(users, eq(accountDeletionRequests.userId, users.id))
      .leftJoin(roles, eq(users.roleId, roles.id))
      .where(and(...conditions))
      .orderBy(desc(accountDeletionRequests.createdAt))
      .limit(200);

    return rows;
  }

  async decideAccountDeletionRequest(
    tenant: TenantContext,
    id: number,
    reviewerId: number,
    dto: RequestDecisionDto,
  ) {
    const [reqRow] = await this.databaseService.db
      .select()
      .from(accountDeletionRequests)
      .where(and(eq(accountDeletionRequests.id, id), eq(accountDeletionRequests.tenantId, tenant.id)))
      .limit(1);

    if (!reqRow) {
      throw new NotFoundException('Account deletion request not found.');
    }
    if (reqRow.status !== 'pending') {
      throw new BadRequestException('This account deletion request has already been processed.');
    }
    if (reqRow.userId === reviewerId) {
      throw new ForbiddenException('You cannot approve or reject your own deletion request.');
    }

    const [targetUser] = await this.databaseService.db
      .select()
      .from(users)
      .where(and(eq(users.id, reqRow.userId), eq(users.tenantId, tenant.id)))
      .limit(1);

    if (!targetUser) {
      throw new NotFoundException('Requested user account not found.');
    }

    const now = new Date();
    const note = dto.reviewerNote?.trim() || null;

    await this.databaseService.db
      .update(accountDeletionRequests)
      .set({
        status: dto.status,
        reviewedById: reviewerId,
        reviewedAt: now,
        reviewerNote: note,
      })
      .where(and(eq(accountDeletionRequests.id, id), eq(accountDeletionRequests.tenantId, tenant.id)));

    if (dto.status === 'approved') {
      await this.databaseService.db
        .update(users)
        .set({
          deletedAt: targetUser.deletedAt ?? now,
          status: 'inactive',
        })
        .where(and(eq(users.id, reqRow.userId), eq(users.tenantId, tenant.id)));

      await this.databaseService.db
        .delete(userSites)
        .where(eq(userSites.userId, reqRow.userId));

      await this.databaseService.db
        .update(refreshTokens)
        .set({ revokedAt: now })
        .where(and(eq(refreshTokens.userId, reqRow.userId), isNull(refreshTokens.revokedAt)));

      await this.databaseService.db
        .update(userFcmTokens)
        .set({ isActive: false })
        .where(eq(userFcmTokens.userId, reqRow.userId));
    } else {
      await this.databaseService.db
        .update(users)
        .set({ status: 'active' })
        .where(
          and(
            eq(users.id, reqRow.userId),
            eq(users.tenantId, tenant.id),
            isNull(users.deletedAt),
          ),
        );
    }

    await this.databaseService.db.insert(auditLogs).values({
      tenantId: tenant.id,
      userId: reviewerId,
      action: dto.status === 'approved' ? 'account_deletion.approved' : 'account_deletion.rejected',
      entity: 'user',
      entityId: targetUser.uuid,
      diffJson: {
        requestId: id,
        requestUuid: reqRow.uuid,
        targetUserId: reqRow.userId,
        decision: dto.status,
        reviewerNote: note,
      },
    });

    return {
      id,
      uuid: reqRow.uuid,
      userId: reqRow.userId,
      status: dto.status,
      accountStatus: dto.status === 'approved' ? 'deleted' : 'active',
    };
  }
}
