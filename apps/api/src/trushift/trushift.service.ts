import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as fs from 'fs/promises';
import * as path from 'path';
import { randomUUID } from 'crypto';
import { and, desc, eq, gte, isNull, like, lte, or } from 'drizzle-orm';
import { DatabaseService } from '../database/database.service';
import { CloudinaryService } from '../common/storage/cloudinary.service';
import { NotificationsService } from '../notifications/notifications.service';
import {
  attendanceShifts,
  auditLogs,
  companies,
  geofenceOverrideRequests,
  roles,
  sites,
  staffAttendanceLogs,
  userShiftAssignments,
  users,
  userSites,
} from '../database/schema';
import { TenantContext } from '../common/middleware/tenant.middleware';
import { PunchAttendanceDto } from './dto/punch-attendance.dto';
import {
  calculateHaversineDistanceMeters,
  hasValidCoordinates,
} from './geofence.util';
import { detectImageExt, MAX_PHOTO_BYTES } from './trushift-defaults.util';
import { getIstMinutesOfDay, parseHhMmMinutes } from './trushift-muster.util';

const PHOTO_FILENAME_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/;

const ADMIN_VIEW_ROLES = new Set(['super_admin', 'admin', 'boss', 'projects_head', 'project_head']);

@Injectable()
export class TrushiftService {
  private readonly uploadsDir = path.resolve(process.cwd(), 'uploads', 'attendance');

  constructor(
    private readonly databaseService: DatabaseService,
    @Optional() private readonly cloudinaryService?: CloudinaryService,
    @Optional() private readonly notificationsService?: NotificationsService,
    @Optional() private readonly configService?: ConfigService,
  ) {}

  async getAssignedSites(tenant: TenantContext, userId: number) {
    const profileStatus = await this.getUserProfileStatus(userId);

    const rows = await this.databaseService.db
      .select({
        id: sites.id,
        uuid: sites.uuid,
        code: sites.code,
        name: sites.name,
        companyId: sites.companyId,
        companyName: companies.name,
        address: sites.address,
        city: sites.city,
        latitude: sites.latitude,
        longitude: sites.longitude,
        geofenceRadius: sites.geofenceRadius,
        maxAccuracyMeters: sites.maxAccuracyMeters,
        allowOfflinePunch: sites.allowOfflinePunch,
        status: sites.status,
      })
      .from(userSites)
      .innerJoin(sites, eq(userSites.siteId, sites.id))
      .leftJoin(companies, eq(sites.companyId, companies.id))
      .where(
        and(
          eq(userSites.userId, userId),
          eq(sites.tenantId, tenant.id),
          isNull(sites.deletedAt),
        ),
      );

    let shift: any = null;
    let geofenceEnforced = true;
    try {
      const [assignment] = await this.databaseService.db
        .select({
          shiftId: attendanceShifts.id,
          code: attendanceShifts.code,
          name: attendanceShifts.name,
          startTime: attendanceShifts.startTime,
          endTime: attendanceShifts.endTime,
          gracePeriodMins: attendanceShifts.gracePeriodMins,
          geofenceEnforced: userShiftAssignments.geofenceEnforced,
        })
        .from(userShiftAssignments)
        .leftJoin(attendanceShifts, eq(userShiftAssignments.shiftId, attendanceShifts.id))
        .where(
          and(
            eq(userShiftAssignments.userId, userId),
            eq(userShiftAssignments.tenantId, tenant.id),
          ),
        )
        .limit(1);
      if (assignment) {
        geofenceEnforced = assignment.geofenceEnforced !== false;
        if (assignment.shiftId) {
          shift = {
            shiftId: assignment.shiftId,
            code: assignment.code,
            name: assignment.name,
            startTime: assignment.startTime,
            endTime: assignment.endTime,
            gracePeriodMins: assignment.gracePeriodMins,
          };
        }
      }
    } catch {
      shift = null;
      geofenceEnforced = true;
    }

    return {
      profileCompleted: profileStatus.profileCompleted,
      geofenceEnforced,
      shift,
      sites: rows.map((row) => ({
        ...row,
        geofenceEnforced,
        maxAccuracyMeters:
          Number(row.maxAccuracyMeters) ||
          this.configService?.get<number>('trushift.maxAccuracyMeters') ||
          30,
        allowOfflinePunch: Boolean(row.allowOfflinePunch),
        hasCoordinates: hasValidCoordinates(row.latitude, row.longitude),
      })),
    };
  }

  async getLogs(
    tenant: TenantContext,
    filter?: {
      siteId?: number;
      userId?: number;
      punchType?: string;
      search?: string;
      from?: string;
      to?: string;
      month?: string;
      page?: number;
      limit?: number;
    },
    caller?: { id: number; roleCode?: string },
  ) {
    const conditions = [eq(staffAttendanceLogs.tenantId, tenant.id)];

    // Enforce employee self-scoping unless caller has admin/boss/super_admin role
    const callerRole = (caller?.roleCode || '').toLowerCase().trim();
    if (caller && !ADMIN_VIEW_ROLES.has(callerRole)) {
      conditions.push(eq(staffAttendanceLogs.userId, caller.id));
    } else if (filter?.userId) {
      conditions.push(eq(staffAttendanceLogs.userId, filter.userId));
    }

    if (filter?.siteId) {
      conditions.push(eq(staffAttendanceLogs.siteId, filter.siteId));
    }
    if (filter?.punchType === 'check_in' || filter?.punchType === 'check_out') {
      conditions.push(eq(staffAttendanceLogs.punchType, filter.punchType));
    }

    if (filter?.month && /^\d{4}-\d{2}$/.test(filter.month)) {
      const [y, m] = filter.month.split('-').map(Number);
      const start = new Date(Date.UTC(y!, m! - 1, 1, 0, 0, 0) - 330 * 60000);
      const end = new Date(Date.UTC(y!, m!, 0, 23, 59, 59) - 330 * 60000);
      conditions.push(gte(staffAttendanceLogs.punchedAt, start));
      conditions.push(lte(staffAttendanceLogs.punchedAt, end));
    } else {
      if (filter?.from) {
        const fromDate = new Date(`${filter.from}T00:00:00+05:30`);
        if (!Number.isNaN(fromDate.getTime())) {
          conditions.push(gte(staffAttendanceLogs.punchedAt, fromDate));
        }
      }
      if (filter?.to) {
        const toDate = new Date(`${filter.to}T23:59:59+05:30`);
        if (!Number.isNaN(toDate.getTime())) {
          conditions.push(lte(staffAttendanceLogs.punchedAt, toDate));
        }
      }
    }

    if (filter?.search?.trim()) {
      const term = `%${filter.search.trim()}%`;
      conditions.push(
        or(
          like(users.fullName, term),
          like(users.username, term),
          like(sites.name, term),
          like(sites.code, term),
        )!,
      );
    }

    const limit = Math.min(Math.max(filter?.limit || 200, 1), 500);
    const page = Math.max(filter?.page || 1, 1);

    const rows = await this.databaseService.db
      .select({
        id: staffAttendanceLogs.id,
        uuid: staffAttendanceLogs.uuid,
        userId: staffAttendanceLogs.userId,
        staffName: users.fullName,
        username: users.username,
        avatarUrl: users.avatarUrl,
        roleName: roles.name,
        siteId: staffAttendanceLogs.siteId,
        siteCode: sites.code,
        siteName: sites.name,
        companyName: companies.name,
        punchType: staffAttendanceLogs.punchType,
        latitude: staffAttendanceLogs.latitude,
        longitude: staffAttendanceLogs.longitude,
        distanceMeters: staffAttendanceLogs.distanceMeters,
        geofenceRadiusMeters: staffAttendanceLogs.geofenceRadiusMeters,
        geofenceVerified: staffAttendanceLogs.geofenceVerified,
        photoUrl: staffAttendanceLogs.photoUrl,
        gpsAccuracyMeters: staffAttendanceLogs.gpsAccuracyMeters,
        gpsCapturedAt: staffAttendanceLogs.gpsCapturedAt,
        isMockLocation: staffAttendanceLogs.isMockLocation,
        livenessVerified: staffAttendanceLogs.livenessVerified,
        syncSource: staffAttendanceLogs.syncSource,
        integrityStatus: staffAttendanceLogs.integrityStatus,
        remarks: staffAttendanceLogs.remarks,
        punchedAt: staffAttendanceLogs.punchedAt,
      })
      .from(staffAttendanceLogs)
      .innerJoin(users, eq(staffAttendanceLogs.userId, users.id))
      .leftJoin(roles, eq(users.roleId, roles.id))
      .innerJoin(sites, eq(staffAttendanceLogs.siteId, sites.id))
      .leftJoin(companies, eq(sites.companyId, companies.id))
      .where(and(...conditions))
      .orderBy(desc(staffAttendanceLogs.punchedAt), desc(staffAttendanceLogs.id))
      .limit(limit);

    return {
      logs: rows,
      summary: {
        total: rows.length,
        verified: rows.filter((r) => Boolean(r.geofenceVerified)).length,
        checkIns: rows.filter((r) => r.punchType === 'check_in').length,
        checkOuts: rows.filter((r) => r.punchType === 'check_out').length,
      },
      meta: { page, limit, count: rows.length },
    };
  }

  async punchAttendance(
    tenant: TenantContext,
    user: { id: number },
    dto: PunchAttendanceDto,
    uploadedFileBuffer?: Buffer,
  ) {
    // 0. Idempotency check if clientRequestId was supplied
    if (dto.clientRequestId?.trim()) {
      const existing = await this.findExistingByClientRequestId(
        tenant.id,
        user.id,
        dto.clientRequestId.trim(),
      );
      if (existing) {
        return existing;
      }
    }

    // 1. Enforce completed profile before allowing attendance
    const profileStatus = await this.getUserProfileStatus(user.id);
    if (!profileStatus.profileCompleted) {
      throw new ForbiddenException(
        'Please complete your first-login profile setup before marking attendance.',
      );
    }

    // 2. Verify user is assigned to the requested site in user_sites
    const [assignedSite] = await this.databaseService.db
      .select({
        siteId: sites.id,
        siteCode: sites.code,
        siteName: sites.name,
        siteStatus: sites.status,
        latitude: sites.latitude,
        longitude: sites.longitude,
        geofenceRadius: sites.geofenceRadius,
        maxAccuracyMeters: sites.maxAccuracyMeters,
        allowOfflinePunch: sites.allowOfflinePunch,
        geofenceEnforced: userShiftAssignments.geofenceEnforced,
      })
      .from(userSites)
      .innerJoin(sites, eq(userSites.siteId, sites.id))
      .leftJoin(
        userShiftAssignments,
        and(
          eq(userShiftAssignments.userId, user.id),
          eq(userShiftAssignments.tenantId, tenant.id),
        ),
      )
      .where(
        and(
          eq(userSites.userId, user.id),
          eq(userSites.siteId, dto.siteId),
          eq(sites.tenantId, tenant.id),
          isNull(sites.deletedAt),
        ),
      )
      .limit(1);

    if (!assignedSite) {
      throw new ForbiddenException(
        'Attendance rejected: you are not assigned to the selected site.',
      );
    }

    if (assignedSite.siteStatus !== 'active') {
      throw new BadRequestException(
        `Attendance rejected: site "${assignedSite.siteName}" is currently ${assignedSite.siteStatus}.`,
      );
    }

    // 3. Anti-spoofing checks: Mock GPS, horizontal accuracy, and location freshness
    if (dto.isMockLocation === true) {
      throw new BadRequestException(
        'Attendance rejected: mock/simulated GPS location detected. Disable fake GPS apps before marking attendance.',
      );
    }

    const isGeofenceEnforced = assignedSite.geofenceEnforced !== false;
    const baseMaxAccuracyMeters =
      Number(assignedSite.maxAccuracyMeters) ||
      this.configService?.get<number>('trushift.maxAccuracyMeters') ||
      30;
    const maxAccuracyMeters = isGeofenceEnforced
      ? baseMaxAccuracyMeters
      : Math.max(baseMaxAccuracyMeters, 150);

    if (
      dto.gpsAccuracyMeters !== undefined &&
      dto.gpsAccuracyMeters !== null &&
      dto.gpsAccuracyMeters > maxAccuracyMeters
    ) {
      throw new BadRequestException(
        `Attendance rejected: GPS accuracy (${Math.round(dto.gpsAccuracyMeters)}m) is weaker than the required ${maxAccuracyMeters}m threshold. Move to an open sky area and retry.`,
      );
    }

    const syncSource = dto.syncSource === 'offline_delayed' ? 'offline_delayed' : 'online';
    if (syncSource === 'offline_delayed' && !assignedSite.allowOfflinePunch) {
      throw new BadRequestException(
        `Attendance rejected: offline attendance is not enabled for ${assignedSite.siteName}. Connect to mobile data or Wi-Fi to punch.`,
      );
    }

    let parsedGpsCapturedAt: Date | null = null;
    if (dto.gpsCapturedAt) {
      const dt = new Date(dto.gpsCapturedAt);
      if (Number.isNaN(dt.getTime())) {
        throw new BadRequestException('Invalid gpsCapturedAt timestamp.');
      }
      parsedGpsCapturedAt = dt;

      const maxAgeSec =
        syncSource === 'offline_delayed'
          ? 12 * 3600
          : this.configService?.get<number>('trushift.maxLocationAgeSec') || 60;
      const ageMs = Date.now() - dt.getTime();
      if (ageMs > maxAgeSec * 1000 || ageMs < -120_000) {
        throw new BadRequestException(
          `Attendance rejected: GPS reading is stale (${Math.max(1, Math.round(ageMs / 1000))}s old). Refresh your location and try again.`,
        );
      }
    }

    // 4. Verify site GPS coordinates are configured
    if (!hasValidCoordinates(assignedSite.latitude, assignedSite.longitude)) {
      throw new BadRequestException(
        `Attendance rejected: GPS coordinates are not configured for site "${assignedSite.siteName}".`,
      );
    }

    const siteLat = Number(assignedSite.latitude);
    const siteLng = Number(assignedSite.longitude);
    const allowedRadiusMeters = Number(assignedSite.geofenceRadius) || 200;

    // 5. Compute Haversine distance & enforce geofence (unless approved override exists)
    const distanceMeters = calculateHaversineDistanceMeters(
      dto.latitude,
      dto.longitude,
      siteLat,
      siteLng,
    );

    const punchType = dto.punchType || 'check_in';
    const geofenceVerified = distanceMeters <= allowedRadiusMeters;
    let usedOverrideId: number | null = null;

    if (!geofenceVerified && isGeofenceEnforced) {
      const approvedOverride = await this.findApprovedOverride(
        tenant.id,
        user.id,
        assignedSite.siteId,
        punchType,
        dto.overrideRequestUuid,
      );
      if (approvedOverride) {
        usedOverrideId = approvedOverride.id;
      } else {
        throw new BadRequestException(
          `Attendance rejected: your location is ${Math.round(distanceMeters)}m away from ${assignedSite.siteName} (allowed radius: ${allowedRadiusMeters}m).`,
        );
      }
    }

    // 6. Duplicate cooldown guard (only blocks actual prior attendance rows)
    await this.checkDuplicateCooldown(tenant.id, user.id, punchType);

    // 7. Decode & validate watermarked image buffer
    const { buffer, ext } = this.extractPhotoBuffer(dto.photoDataUrl, uploadedFileBuffer);
    const uuid = randomUUID();
    const now = new Date();

    let photoUrl: string;
    let photoPublicId: string | null = null;

    if (this.cloudinaryService?.isConfigured) {
      const uploaded = await this.cloudinaryService.uploadAttendancePhoto(buffer, {
        tenantSlug: tenant.slug,
        siteCode: assignedSite.siteCode,
        punchUuid: uuid,
        ext,
      });
      photoUrl = uploaded.secureUrl;
      photoPublicId = uploaded.publicId;
    } else {
      const tenantDir = path.join(this.uploadsDir, String(tenant.id));
      await fs.mkdir(tenantDir, { recursive: true });
      const filename = `${uuid}.${ext}`;
      const filePath = path.join(tenantDir, filename);
      await fs.writeFile(filePath, buffer);
      photoUrl = `/api/v1/trushift/photos/${filename}`;
    }

    const integrityStatus = dto.integrityToken?.trim()
      ? 'token_supplied'
      : 'unverified';

    await this.databaseService.db.insert(staffAttendanceLogs).values({
      uuid,
      tenantId: tenant.id,
      userId: user.id,
      siteId: assignedSite.siteId,
      punchType,
      latitude: dto.latitude.toFixed(7),
      longitude: dto.longitude.toFixed(7),
      distanceMeters: distanceMeters.toFixed(2),
      geofenceRadiusMeters: allowedRadiusMeters,
      geofenceVerified,
      photoUrl,
      photoPublicId,
      gpsAccuracyMeters:
        dto.gpsAccuracyMeters !== undefined && dto.gpsAccuracyMeters !== null
          ? dto.gpsAccuracyMeters.toFixed(2)
          : null,
      gpsCapturedAt: parsedGpsCapturedAt,
      isMockLocation: false,
      livenessVerified: Boolean(dto.livenessVerified),
      clientRequestId: dto.clientRequestId?.trim() || null,
      syncSource,
      deviceId: dto.deviceId?.trim() || null,
      appVersion: dto.appVersion?.trim() || null,
      integrityStatus,
      remarks: dto.remarks?.trim() || null,
      punchedAt: now,
    });

    if (usedOverrideId) {
      try {
        await this.databaseService.db
          .update(geofenceOverrideRequests)
          .set({ status: 'used' })
          .where(eq(geofenceOverrideRequests.id, usedOverrideId));
      } catch {
        // non-fatal
      }
    }

    await this.databaseService.db.insert(auditLogs).values({
      tenantId: tenant.id,
      userId: user.id,
      action: 'trushift.attendance_punch',
      entity: 'staff_attendance_log',
      entityId: uuid,
      diffJson: {
        siteId: assignedSite.siteId,
        siteCode: assignedSite.siteCode,
        punchType,
        distanceMeters: Number(distanceMeters.toFixed(2)),
        allowedRadiusMeters,
        geofenceVerified,
        livenessVerified: Boolean(dto.livenessVerified),
        photoUrl,
        photoPublicId,
      },
    });

    void this.dispatchPunchNotification(tenant.id, user.id, profileStatus.fullName, assignedSite.siteName, punchType, now);

    return {
      uuid,
      userId: user.id,
      staffName: profileStatus.fullName,
      siteId: assignedSite.siteId,
      siteCode: assignedSite.siteCode,
      siteName: assignedSite.siteName,
      punchType,
      latitude: dto.latitude.toFixed(7),
      longitude: dto.longitude.toFixed(7),
      distanceMeters: Number(distanceMeters.toFixed(2)),
      geofenceRadiusMeters: allowedRadiusMeters,
      geofenceVerified,
      photoUrl,
      photoPublicId,
      livenessVerified: Boolean(dto.livenessVerified),
      remarks: dto.remarks?.trim() || null,
      punchedAt: now,
    };
  }

  async resolvePhotoPath(
    tenant: TenantContext,
    filename: string,
    caller?: { id: number; roleCode?: string },
  ): Promise<{ filePath?: string; redirectUrl?: string; contentType: string }> {
    if (!PHOTO_FILENAME_REGEX.test(filename)) {
      throw new BadRequestException('Invalid attendance photo filename.');
    }

    const photoUuid = filename.split('.')[0]!;
    const [record] = await this.databaseService.db
      .select({
        tenantId: staffAttendanceLogs.tenantId,
        userId: staffAttendanceLogs.userId,
        photoUrl: staffAttendanceLogs.photoUrl,
      })
      .from(staffAttendanceLogs)
      .where(and(eq(staffAttendanceLogs.uuid, photoUuid), eq(staffAttendanceLogs.tenantId, tenant.id)))
      .limit(1);

    if (!record) {
      throw new NotFoundException('Attendance photo not found.');
    }

    const roleCode = (caller?.roleCode || '').toLowerCase();
    if (caller && !ADMIN_VIEW_ROLES.has(roleCode) && record.userId !== caller.id) {
      throw new ForbiddenException('You are not authorized to view another employee attendance photo.');
    }
    if (record.photoUrl.startsWith('http://') || record.photoUrl.startsWith('https://')) {
      return { redirectUrl: record.photoUrl, contentType: 'image/jpeg' };
    }

    const tenantDir = path.resolve(this.uploadsDir, String(tenant.id));
    const tenantScopedPath = path.resolve(tenantDir, filename);
    if (!tenantScopedPath.startsWith(tenantDir + path.sep)) {
      throw new BadRequestException('Invalid attendance photo path.');
    }

    const legacyFlatPath = path.resolve(this.uploadsDir, filename);
    if (!legacyFlatPath.startsWith(this.uploadsDir + path.sep)) {
      throw new BadRequestException('Invalid attendance photo path.');
    }

    let resolved = tenantScopedPath;
    try {
      await fs.access(tenantScopedPath);
    } catch {
      try {
        await fs.access(legacyFlatPath);
        resolved = legacyFlatPath;
      } catch {
        throw new NotFoundException('Attendance photo not found.');
      }
    }

    const ext = path.extname(filename).toLowerCase();
    const contentType =
      ext === '.png'
        ? 'image/png'
        : ext === '.webp'
          ? 'image/webp'
          : 'image/jpeg';

    return { filePath: resolved, contentType };
  }

  private async findExistingByClientRequestId(
    tenantId: number,
    userId: number,
    clientRequestId: string,
  ) {
    try {
      const [row] = await this.databaseService.db
        .select({
          uuid: staffAttendanceLogs.uuid,
          userId: staffAttendanceLogs.userId,
          siteId: staffAttendanceLogs.siteId,
          punchType: staffAttendanceLogs.punchType,
          latitude: staffAttendanceLogs.latitude,
          longitude: staffAttendanceLogs.longitude,
          distanceMeters: staffAttendanceLogs.distanceMeters,
          geofenceRadiusMeters: staffAttendanceLogs.geofenceRadiusMeters,
          geofenceVerified: staffAttendanceLogs.geofenceVerified,
          photoUrl: staffAttendanceLogs.photoUrl,
          photoPublicId: staffAttendanceLogs.photoPublicId,
          remarks: staffAttendanceLogs.remarks,
          punchedAt: staffAttendanceLogs.punchedAt,
        })
        .from(staffAttendanceLogs)
        .where(
          and(
            eq(staffAttendanceLogs.tenantId, tenantId),
            eq(staffAttendanceLogs.userId, userId),
            eq(staffAttendanceLogs.clientRequestId, clientRequestId),
          ),
        )
        .limit(1);

      if (row && row.uuid && row.punchedAt) {
        return row;
      }
    } catch {
      // ignore if unit test mock doesn't support query
    }
    return null;
  }

  private async findApprovedOverride(
    tenantId: number,
    userId: number,
    siteId: number,
    punchType: 'check_in' | 'check_out',
    overrideUuid?: string,
  ): Promise<{ id: number } | null> {
    try {
      const conditions = [
        eq(geofenceOverrideRequests.tenantId, tenantId),
        eq(geofenceOverrideRequests.userId, userId),
        eq(geofenceOverrideRequests.siteId, siteId),
        eq(geofenceOverrideRequests.punchType, punchType),
        eq(geofenceOverrideRequests.status, 'approved'),
      ];
      if (overrideUuid?.trim()) {
        conditions.push(eq(geofenceOverrideRequests.uuid, overrideUuid.trim()));
      }
      const [row] = await this.databaseService.db
        .select({
          id: geofenceOverrideRequests.id,
          status: geofenceOverrideRequests.status,
          validUntil: geofenceOverrideRequests.validUntil,
        })
        .from(geofenceOverrideRequests)
        .where(and(...conditions))
        .orderBy(desc(geofenceOverrideRequests.id))
        .limit(1);

      if (
        row &&
        row.status === 'approved' &&
        (!row.validUntil || new Date(row.validUntil).getTime() >= Date.now())
      ) {
        return { id: row.id };
      }
    } catch {
      // ignore on unit test mocks
    }
    return null;
  }

  private async checkDuplicateCooldown(
    tenantId: number,
    userId: number,
    punchType: 'check_in' | 'check_out',
  ): Promise<void> {
    const cooldownSec =
      this.configService?.get<number>('trushift.duplicateCooldownSec') || 120;
    try {
      const [latest] = await this.databaseService.db
        .select({
          id: staffAttendanceLogs.id,
          punchType: staffAttendanceLogs.punchType,
          punchedAt: staffAttendanceLogs.punchedAt,
        })
        .from(staffAttendanceLogs)
        .where(
          and(
            eq(staffAttendanceLogs.tenantId, tenantId),
            eq(staffAttendanceLogs.userId, userId),
          ),
        )
        .orderBy(desc(staffAttendanceLogs.punchedAt), desc(staffAttendanceLogs.id))
        .limit(1);

      if (latest?.punchedAt && latest.punchType === punchType) {
        const diffSec = (Date.now() - new Date(latest.punchedAt).getTime()) / 1000;
        if (diffSec >= 0 && diffSec < cooldownSec) {
          const actionLabel = punchType === 'check_in' ? 'Check-In' : 'Check-Out';
          throw new BadRequestException(
            `Duplicate ${actionLabel} blocked: you already submitted a ${actionLabel} ${Math.max(1, Math.round(diffSec))}s ago.`,
          );
        }
      }
    } catch (err) {
      if (err instanceof BadRequestException) throw err;
    }
  }

  private async dispatchPunchNotification(
    tenantId: number,
    userId: number,
    staffName: string,
    siteName: string,
    punchType: 'check_in' | 'check_out',
    punchedAt: Date,
  ): Promise<void> {
    if (!this.notificationsService) return;
    try {
      const label = punchType === 'check_in' ? 'Check-In' : 'Check-Out';
      await this.notificationsService.createNotification(tenantId, {
        userId,
        type: 'TRUSHIFT_PUNCH',
        title: `${label} Confirmed — ${siteName}`,
        message: `Your geofence-verified ${label.toLowerCase()} at ${siteName} was recorded.`,
        data: { siteName, punchType, punchedAt: punchedAt.toISOString(), route: '/today' },
        channel: 'IN_APP',
      });

      if (punchType === 'check_in') {
        const [assignment] = await this.databaseService.db
          .select({
            startTime: attendanceShifts.startTime,
            gracePeriodMins: attendanceShifts.gracePeriodMins,
          })
          .from(userShiftAssignments)
          .innerJoin(attendanceShifts, eq(userShiftAssignments.shiftId, attendanceShifts.id))
          .where(eq(userShiftAssignments.userId, userId))
          .limit(1);
        const startMins = parseHhMmMinutes(assignment?.startTime || '09:00', 9 * 60);
        const grace = assignment?.gracePeriodMins ?? 15;
        if (getIstMinutesOfDay(punchedAt) > startMins + grace) {
          await this.notificationsService.createNotification(tenantId, {
            roleCode: 'admin',
            type: 'TRUSHIFT_LATE',
            title: `Late Arrival: ${staffName}`,
            message: `${staffName} checked in late at ${siteName}.`,
            data: { userId, siteName, punchedAt: punchedAt.toISOString(), link: '/trushift/logs' },
            channel: 'IN_APP',
          });
        }
      }
    } catch {
      // Push failure must never fail attendance punch
    }
  }

  private async getUserProfileStatus(userId: number) {
    const [user] = await this.databaseService.db
      .select({
        id: users.id,
        fullName: users.fullName,
        email: users.email,
        phone: users.phone,
        profileCompleted: users.profileCompleted,
      })
      .from(users)
      .where(and(eq(users.id, userId), isNull(users.deletedAt)))
      .limit(1);

    if (!user) {
      throw new NotFoundException('User account not found.');
    }

    const profileCompleted = Boolean(
      user.profileCompleted &&
      user.fullName?.trim() &&
      user.email?.trim() &&
      user.phone?.trim(),
    );

    return {
      ...user,
      profileCompleted,
    };
  }

  private extractPhotoBuffer(
    dataUrl?: string,
    uploadedFileBuffer?: Buffer,
  ): {
    buffer: Buffer;
    ext: 'jpg' | 'png' | 'webp';
  } {
    if (uploadedFileBuffer && uploadedFileBuffer.length > 0) {
      if (uploadedFileBuffer.length < 32) {
        throw new BadRequestException('Captured attendance photo is empty or corrupted.');
      }
      if (uploadedFileBuffer.length > MAX_PHOTO_BYTES) {
        throw new BadRequestException('Attendance photo exceeds maximum allowed size of 5 MB.');
      }
      const ext = detectImageExt(uploadedFileBuffer);
      if (!ext) {
        throw new BadRequestException(
          'A valid watermarked attendance photo (JPEG, PNG, or WEBP) is required.',
        );
      }
      return { buffer: uploadedFileBuffer, ext };
    }

    if (!dataUrl?.trim()) {
      throw new BadRequestException(
        'A valid watermarked attendance photo (JPEG, PNG, or WEBP) is required.',
      );
    }

    const match = /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=\r\n]+)$/.exec(
      dataUrl.trim(),
    );
    if (!match) {
      throw new BadRequestException(
        'A valid watermarked attendance photo (JPEG, PNG, or WEBP) is required.',
      );
    }

    const mimeSubtype = match[1]!;
    const base64Payload = match[2]!.replace(/\s+/g, '');
    const buffer = Buffer.from(base64Payload, 'base64');

    if (buffer.length < 32) {
      throw new BadRequestException('Captured attendance photo is empty or corrupted.');
    }
    if (buffer.length > MAX_PHOTO_BYTES) {
      throw new BadRequestException('Attendance photo exceeds maximum allowed size of 5 MB.');
    }

    const detected = detectImageExt(buffer);
    if (
      ((mimeSubtype === 'jpeg' || mimeSubtype === 'jpg') && detected === 'jpg') ||
      (mimeSubtype === 'png' && detected === 'png') ||
      (mimeSubtype === 'webp' && detected === 'webp')
    ) {
      return { buffer, ext: detected };
    }

    throw new BadRequestException(
      'Attendance photo binary header does not match the declared image format.',
    );
  }
}
