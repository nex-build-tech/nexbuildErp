import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  Query,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { PERMISSIONS } from '@builderp/shared';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { Permissions } from '../auth/decorators/permissions.decorator';
import { RequireModuleGuard } from '../common/guards/require-module.guard';
import { RequireModule } from '../common/decorators/require-module.decorator';
import { CurrentTenant, CurrentUser } from '../auth/decorators/auth.decorators';
import { TenantContext } from '../common/middleware/tenant.middleware';
import { TrushiftService } from './trushift.service';
import { TrushiftAdminService } from './trushift-admin.service';
import { PunchAttendanceDto } from './dto/punch-attendance.dto';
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
import { formatCsvCell } from './trushift-defaults.util';

@ApiTags('trushift')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RequireModuleGuard)
@RequireModule('ATTENDANCE')
@Controller('trushift')
export class TrushiftController {
  constructor(
    private readonly trushiftService: TrushiftService,
    private readonly trushiftAdminService: TrushiftAdminService,
  ) { }

  // ── MOBILE / EMPLOYEE ATTENDANCE CORE ──────────────────────────────────────
  @Get('assigned-sites')
  @ApiOperation({ summary: 'Get assigned sites, geofence configuration and active shift for the current employee' })
  getAssignedSites(
    @CurrentTenant() tenant: TenantContext,
    @CurrentUser('id') userId: number,
  ) {
    return this.trushiftService.getAssignedSites(tenant, userId);
  }

  @Get('my-summary')
  @ApiOperation({ summary: 'Get monthly calendar summary, shift rules, holidays, and request history for the current employee' })
  getMySummary(
    @CurrentTenant() tenant: TenantContext,
    @CurrentUser('id') userId: number,
    @Query('month') month?: string,
  ) {
    return this.trushiftAdminService.getMySummary(tenant, userId, month);
  }

  @Get('logs')
  @ApiOperation({ summary: 'List geotagged & photo-verified staff attendance logs (self-scoped for staff)' })
  getLogs(
    @CurrentTenant() tenant: TenantContext,
    @CurrentUser() caller: { id: number; roleCode?: string },
    @Query('siteId') siteId?: string,
    @Query('userId') userId?: string,
    @Query('punchType') punchType?: string,
    @Query('search') search?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('month') month?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const parsedSiteId = siteId ? parseInt(siteId, 10) : undefined;
    const parsedUserId = userId ? parseInt(userId, 10) : undefined;
    const parsedPage = page ? parseInt(page, 10) : undefined;
    const parsedLimit = limit ? parseInt(limit, 10) : undefined;

    return this.trushiftService.getLogs(
      tenant,
      {
        ...(parsedSiteId && !Number.isNaN(parsedSiteId) ? { siteId: parsedSiteId } : {}),
        ...(parsedUserId && !Number.isNaN(parsedUserId) ? { userId: parsedUserId } : {}),
        ...(punchType ? { punchType } : {}),
        ...(search ? { search } : {}),
        ...(from ? { from } : {}),
        ...(to ? { to } : {}),
        ...(month ? { month } : {}),
        ...(parsedPage && !Number.isNaN(parsedPage) ? { page: parsedPage } : {}),
        ...(parsedLimit && !Number.isNaN(parsedLimit) ? { limit: parsedLimit } : {}),
      },
      caller,
    );
  }

  @Get('logs/export')
  @UseGuards(PermissionsGuard)
  @Permissions(PERMISSIONS.TRUSHIFT_LOGS_EXPORT)
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="trushift-logs.csv"')
  @ApiOperation({ summary: 'Export attendance logs as CSV' })
  async exportLogsCsv(
    @CurrentTenant() tenant: TenantContext,
    @CurrentUser() caller: { id: number; roleCode?: string },
    @Query('siteId') siteId?: string,
    @Query('punchType') punchType?: string,
    @Query('search') search?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('month') month?: string,
    @Res() res?: Response,
  ) {
    const parsedSiteId = siteId ? parseInt(siteId, 10) : undefined;
    const data = await this.trushiftService.getLogs(
      tenant,
      {
        ...(parsedSiteId && !Number.isNaN(parsedSiteId) ? { siteId: parsedSiteId } : {}),
        ...(punchType ? { punchType } : {}),
        ...(search ? { search } : {}),
        ...(from ? { from } : {}),
        ...(to ? { to } : {}),
        ...(month ? { month } : {}),
        limit: 500,
      },
      caller,
    );

    const header = [
      'UUID',
      'Employee',
      'Username',
      'Role',
      'Site',
      'Site Code',
      'Punch Type',
      'Distance (m)',
      'Geofence Limit (m)',
      'Verified',
      'Accuracy (m)',
      'Liveness',
      'Punched At',
      'Photo URL',
      'Remarks',
    ];
    const lines = [header.map(formatCsvCell).join(',')];
    for (const row of data.logs) {
      lines.push(
        [
          row.uuid,
          row.staffName,
          row.username,
          row.roleName || '',
          row.siteName,
          row.siteCode,
          row.punchType,
          row.distanceMeters,
          row.geofenceRadiusMeters,
          row.geofenceVerified ? 'Yes' : 'No',
          row.gpsAccuracyMeters ?? '',
          row.livenessVerified ? 'Yes' : 'No',
          row.punchedAt instanceof Date ? row.punchedAt.toISOString() : row.punchedAt,
          row.photoUrl,
          row.remarks || '',
        ]
          .map(formatCsvCell)
          .join(','),
      );
    }
    return res!.send(lines.join('\r\n'));
  }

  @Post('attendance')
  @ApiConsumes('application/json', 'multipart/form-data')
  @UseInterceptors(
    FileInterceptor('photo', {
      limits: { fileSize: 5 * 1024 * 1024 },
    }),
  )
  @ApiOperation({ summary: 'Submit geofence-verified staff attendance with watermarked photo (Cloudinary)' })
  punchAttendance(
    @CurrentTenant() tenant: TenantContext,
    @CurrentUser() user: { id: number },
    @Body() dto: PunchAttendanceDto,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.trushiftService.punchAttendance(tenant, user, dto, file?.buffer);
  }

  @Get('photos/:filename')
  @ApiOperation({ summary: 'Serve authenticated legacy or proxied attendance photo' })
  async getAttendancePhoto(
    @CurrentTenant() tenant: TenantContext,
    @CurrentUser() caller: { id: number; roleCode?: string },
    @Param('filename') filename: string,
    @Res() res: Response,
  ) {
    const resolved = await this.trushiftService.resolvePhotoPath(tenant, filename, caller);
    if (resolved.redirectUrl) {
      return res.redirect(resolved.redirectUrl);
    }
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('Cache-Control', 'private, max-age=3600');
    res.type(resolved.contentType);
    return res.sendFile(resolved.filePath!);
  }

  // ── REGULARIZATIONS & GEOFENCE OVERRIDES ───────────────────────────────────
  @Get('regularizations')
  @ApiOperation({ summary: 'List regularization requests (all for admin, self for employee)' })
  getRegularizations(
    @CurrentTenant() tenant: TenantContext,
    @CurrentUser() caller: { id: number; roleCode?: string },
    @Query('status') status?: string,
  ) {
    return this.trushiftAdminService.getRegularizations(tenant, caller, status);
  }

  @Post('regularizations')
  @ApiOperation({ summary: 'Submit an attendance regularization request' })
  createRegularization(
    @CurrentTenant() tenant: TenantContext,
    @CurrentUser('id') userId: number,
    @Body() dto: CreateRegularizationDto,
  ) {
    return this.trushiftAdminService.createRegularization(tenant, userId, dto);
  }

  @Patch('regularizations/:id/decision')
  @UseGuards(PermissionsGuard)
  @Permissions(PERMISSIONS.TRUSHIFT_APPROVALS_MANAGE)
  @ApiOperation({ summary: 'Approve or reject a regularization request (Admin)' })
  decideRegularization(
    @CurrentTenant() tenant: TenantContext,
    @CurrentUser('id') reviewerId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RequestDecisionDto,
  ) {
    return this.trushiftAdminService.decideRegularization(tenant, id, reviewerId, dto);
  }

  @Get('override-requests')
  @ApiOperation({ summary: 'List outside-geofence approval requests' })
  getOverrideRequests(
    @CurrentTenant() tenant: TenantContext,
    @CurrentUser() caller: { id: number; roleCode?: string },
    @Query('status') status?: string,
  ) {
    return this.trushiftAdminService.getOverrideRequests(tenant, caller, status);
  }

  @Post('override-requests')
  @ApiOperation({ summary: 'Request supervisor approval for an outside-geofence punch' })
  createOverrideRequest(
    @CurrentTenant() tenant: TenantContext,
    @CurrentUser('id') userId: number,
    @Body() dto: CreateOverrideRequestDto,
  ) {
    return this.trushiftAdminService.createOverrideRequest(tenant, userId, dto);
  }

  @Patch('override-requests/:id/decision')
  @UseGuards(PermissionsGuard)
  @Permissions(PERMISSIONS.TRUSHIFT_APPROVALS_MANAGE)
  @ApiOperation({ summary: 'Approve or reject an outside-geofence punch request (Admin)' })
  decideOverrideRequest(
    @CurrentTenant() tenant: TenantContext,
    @CurrentUser('id') reviewerId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RequestDecisionDto,
  ) {
    return this.trushiftAdminService.decideOverrideRequest(tenant, id, reviewerId, dto);
  }

  // ── LEAVES, SHIFTS & HOLIDAYS ──────────────────────────────────────────────
  @Get('leave-balances')
  @ApiOperation({ summary: 'Get current employee leave balances by leave type' })
  getLeaveBalances(
    @CurrentTenant() tenant: TenantContext,
    @CurrentUser('id') userId: number,
    @Query('year') year?: string,
  ) {
    return this.trushiftAdminService.getLeaveBalances(
      tenant,
      userId,
      year ? parseInt(year, 10) : undefined,
    );
  }

  @Get('leaves')
  @ApiOperation({ summary: 'List leave requests' })
  getLeaveRequests(
    @CurrentTenant() tenant: TenantContext,
    @CurrentUser() caller: { id: number; roleCode?: string },
    @Query('status') status?: string,
  ) {
    return this.trushiftAdminService.getLeaveRequests(tenant, caller, status);
  }

  @Post('leaves')
  @ApiOperation({ summary: 'Submit a leave application' })
  createLeaveRequest(
    @CurrentTenant() tenant: TenantContext,
    @CurrentUser('id') userId: number,
    @Body() dto: CreateLeaveRequestDto,
  ) {
    return this.trushiftAdminService.createLeaveRequest(tenant, userId, dto);
  }

  @Patch('leaves/:id/decision')
  @UseGuards(PermissionsGuard)
  @Permissions(PERMISSIONS.TRUSHIFT_APPROVALS_MANAGE)
  @ApiOperation({ summary: 'Approve or reject a leave request (Admin)' })
  decideLeaveRequest(
    @CurrentTenant() tenant: TenantContext,
    @CurrentUser('id') reviewerId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RequestDecisionDto,
  ) {
    return this.trushiftAdminService.decideLeaveRequest(tenant, id, reviewerId, dto);
  }

  @Get('leave-types')
  @ApiOperation({ summary: 'List leave types and quotas' })
  getLeaveTypes(@CurrentTenant() tenant: TenantContext) {
    return this.trushiftAdminService.getLeaveTypes(tenant);
  }

  @Post('leave-types')
  @UseGuards(PermissionsGuard)
  @Permissions(PERMISSIONS.TRUSHIFT_MASTERS_MANAGE)
  @ApiOperation({ summary: 'Create leave type (Admin)' })
  createLeaveType(
    @CurrentTenant() tenant: TenantContext,
    @Body() dto: UpsertLeaveTypeDto,
  ) {
    return this.trushiftAdminService.upsertLeaveType(tenant, dto);
  }

  @Patch('leave-types/:id')
  @UseGuards(PermissionsGuard)
  @Permissions(PERMISSIONS.TRUSHIFT_MASTERS_MANAGE)
  @ApiOperation({ summary: 'Update leave type (Admin)' })
  updateLeaveType(
    @CurrentTenant() tenant: TenantContext,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpsertLeaveTypeDto,
  ) {
    return this.trushiftAdminService.upsertLeaveType(tenant, dto, id);
  }

  @Delete('leave-types/:id')
  @UseGuards(PermissionsGuard)
  @Permissions(PERMISSIONS.TRUSHIFT_MASTERS_MANAGE)
  @ApiOperation({ summary: 'Delete leave type (Admin)' })
  deleteLeaveType(
    @CurrentTenant() tenant: TenantContext,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.trushiftAdminService.deleteLeaveType(tenant, id);
  }

  @Get('shifts')
  @ApiOperation({ summary: 'List attendance shifts and grace policies' })
  getShifts(@CurrentTenant() tenant: TenantContext) {
    return this.trushiftAdminService.getShifts(tenant);
  }

  @Post('shifts')
  @UseGuards(PermissionsGuard)
  @Permissions(PERMISSIONS.TRUSHIFT_MASTERS_MANAGE)
  @ApiOperation({ summary: 'Create attendance shift (Admin)' })
  createShift(
    @CurrentTenant() tenant: TenantContext,
    @Body() dto: UpsertShiftDto,
  ) {
    return this.trushiftAdminService.upsertShift(tenant, dto);
  }

  @Patch('shifts/:id')
  @UseGuards(PermissionsGuard)
  @Permissions(PERMISSIONS.TRUSHIFT_MASTERS_MANAGE)
  @ApiOperation({ summary: 'Update attendance shift (Admin)' })
  updateShift(
    @CurrentTenant() tenant: TenantContext,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpsertShiftDto,
  ) {
    return this.trushiftAdminService.upsertShift(tenant, dto, id);
  }

  @Delete('shifts/:id')
  @UseGuards(PermissionsGuard)
  @Permissions(PERMISSIONS.TRUSHIFT_MASTERS_MANAGE)
  @ApiOperation({ summary: 'Delete attendance shift (Admin)' })
  deleteShift(
    @CurrentTenant() tenant: TenantContext,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.trushiftAdminService.deleteShift(tenant, id);
  }

  @Get('holidays')
  @ApiOperation({ summary: 'List attendance holidays calendar' })
  getHolidays(
    @CurrentTenant() tenant: TenantContext,
    @Query('year') year?: string,
  ) {
    return this.trushiftAdminService.getHolidays(
      tenant,
      year ? parseInt(year, 10) : undefined,
    );
  }

  @Post('holidays')
  @UseGuards(PermissionsGuard)
  @Permissions(PERMISSIONS.TRUSHIFT_MASTERS_MANAGE)
  @ApiOperation({ summary: 'Add holiday to calendar (Admin)' })
  createHoliday(
    @CurrentTenant() tenant: TenantContext,
    @Body() dto: CreateHolidayDto,
  ) {
    return this.trushiftAdminService.createHoliday(tenant, dto);
  }

  @Delete('holidays/:id')
  @UseGuards(PermissionsGuard)
  @Permissions(PERMISSIONS.TRUSHIFT_MASTERS_MANAGE)
  @ApiOperation({ summary: 'Remove holiday (Admin)' })
  deleteHoliday(
    @CurrentTenant() tenant: TenantContext,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.trushiftAdminService.deleteHoliday(tenant, id);
  }

  // ── ADMIN STAFF DIRECTORY, DASHBOARD, MUSTER ROLL & ANALYTICS ──────────────
  @Get('staff')
  @UseGuards(PermissionsGuard)
  @Permissions(PERMISSIONS.TRUSHIFT_STAFF_MANAGE)
  @ApiOperation({ summary: 'List TruShift staff directory with assigned sites, shifts & wage rules' })
  getStaffDirectory(
    @CurrentTenant() tenant: TenantContext,
    @Query('siteId') siteId?: string,
    @Query('search') search?: string,
  ) {
    return this.trushiftAdminService.getStaffDirectory(
      tenant,
      siteId ? parseInt(siteId, 10) : undefined,
      search,
    );
  }

  @Put('staff/:userId/policy')
  @UseGuards(PermissionsGuard)
  @Permissions(PERMISSIONS.TRUSHIFT_STAFF_MANAGE)
  @ApiOperation({ summary: 'Assign sites, shift, geofence enforcement, weekly offs and wage policy for a staff user' })
  assignStaffPolicy(
    @CurrentTenant() tenant: TenantContext,
    @CurrentUser('id') callerId: number,
    @Param('userId', ParseIntPipe) userId: number,
    @Body() dto: AssignStaffPolicyDto,
  ) {
    return this.trushiftAdminService.assignStaffPolicy(tenant, userId, dto, callerId);
  }

  @Put('staff/week-offs/bulk')
  @UseGuards(PermissionsGuard)
  @Permissions(PERMISSIONS.TRUSHIFT_STAFF_MANAGE)
  @ApiOperation({ summary: 'Bulk assign recurring Week Off days per employee (Admin only)' })
  bulkAssignWeeklyOffs(
    @CurrentTenant() tenant: TenantContext,
    @CurrentUser('id') callerId: number,
    @Body() dto: BulkAssignWeeklyOffDto,
  ) {
    return this.trushiftAdminService.bulkAssignWeeklyOffs(tenant, callerId, dto);
  }

  @Put('week-offs')
  @UseGuards(PermissionsGuard)
  @Permissions(PERMISSIONS.TRUSHIFT_STAFF_MANAGE)
  @ApiOperation({ summary: 'Assign, override, or clear specific calendar date Week Offs per employee (Admin only)' })
  upsertUserWeekOffDates(
    @CurrentTenant() tenant: TenantContext,
    @CurrentUser('id') callerId: number,
    @Body() dto: UpsertUserWeekOffDatesDto,
  ) {
    return this.trushiftAdminService.upsertUserWeekOffDates(tenant, callerId, dto);
  }

  @Get('dashboard')
  @UseGuards(PermissionsGuard)
  @Permissions(PERMISSIONS.TRUSHIFT_DASHBOARD_VIEW)
  @ApiOperation({ summary: 'Get real-time TruShift Command Center KPIs and site breakdown' })
  getDashboard(
    @CurrentTenant() tenant: TenantContext,
    @Query('date') date?: string,
  ) {
    return this.trushiftAdminService.getDashboard(tenant, date);
  }

  @Get('muster-roll')
  @UseGuards(PermissionsGuard)
  @Permissions(PERMISSIONS.TRUSHIFT_DASHBOARD_VIEW)
  @ApiOperation({ summary: 'Get computed monthly attendance muster roll matrix' })
  getMusterRoll(
    @CurrentTenant() tenant: TenantContext,
    @Query('month') month?: string,
    @Query('siteId') siteId?: string,
  ) {
    return this.trushiftAdminService.getMusterRoll(
      tenant,
      month,
      siteId ? parseInt(siteId, 10) : undefined,
    );
  }

  @Post('muster-roll/lock')
  @UseGuards(PermissionsGuard)
  @Permissions(PERMISSIONS.TRUSHIFT_MUSTER_LOCK)
  @ApiOperation({ summary: 'Lock a monthly muster roll period for payroll' })
  lockMusterRoll(
    @CurrentTenant() tenant: TenantContext,
    @CurrentUser('id') callerId: number,
    @Body() dto: LockMusterRollDto,
  ) {
    return this.trushiftAdminService.lockMusterRoll(tenant, callerId, dto);
  }

  @Post('muster-roll/unlock')
  @UseGuards(PermissionsGuard)
  @Permissions(PERMISSIONS.TRUSHIFT_MUSTER_LOCK)
  @ApiOperation({ summary: 'Unlock a locked monthly muster roll period (Admin)' })
  unlockMusterRoll(
    @CurrentTenant() tenant: TenantContext,
    @CurrentUser('id') callerId: number,
    @Body() dto: LockMusterRollDto,
  ) {
    return this.trushiftAdminService.unlockMusterRoll(tenant, callerId, dto);
  }

  @Get('muster-roll/export')
  @UseGuards(PermissionsGuard)
  @Permissions(PERMISSIONS.TRUSHIFT_LOGS_EXPORT)
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="trushift-muster-roll.csv"')
  @ApiOperation({ summary: 'Export monthly muster roll as CSV' })
  async exportMusterRoll(
    @CurrentTenant() tenant: TenantContext,
    @Query('month') month?: string,
    @Query('siteId') siteId?: string,
    @Res() res?: Response,
  ) {
    const csv = await this.trushiftAdminService.exportMusterCsv(
      tenant,
      month,
      siteId ? parseInt(siteId, 10) : undefined,
    );
    return res!.send(csv);
  }

  @Get('analytics/payroll')
  @UseGuards(PermissionsGuard)
  @Permissions(PERMISSIONS.TRUSHIFT_DASHBOARD_VIEW)
  @ApiOperation({ summary: 'Get monthly hours, overtime & wage analytics' })
  getPayrollAnalytics(
    @CurrentTenant() tenant: TenantContext,
    @Query('month') month?: string,
    @Query('siteId') siteId?: string,
  ) {
    return this.trushiftAdminService.getPayrollAnalytics(
      tenant,
      month,
      siteId ? parseInt(siteId, 10) : undefined,
    );
  }

  // ── ACCOUNT DEACTIVATION & ADMIN DELETION APPROVAL ─────────────────────────
  @Post('account-deletion-request')
  @ApiOperation({ summary: 'Immediately deactivate the signed-in user and submit an account deletion request for admin approval' })
  requestAccountDeletion(
    @CurrentTenant() tenant: TenantContext,
    @CurrentUser('id') userId: number,
    @Body() dto: RequestAccountDeletionDto,
  ) {
    return this.trushiftAdminService.requestAccountDeletion(tenant, userId, dto);
  }

  @Get('account-deletion-requests')
  @UseGuards(PermissionsGuard)
  @Permissions(PERMISSIONS.TRUSHIFT_STAFF_MANAGE)
  @ApiOperation({ summary: 'List employee account deletion requests for admin review' })
  getAccountDeletionRequests(
    @CurrentTenant() tenant: TenantContext,
    @Query('status') status?: string,
  ) {
    return this.trushiftAdminService.getAccountDeletionRequests(tenant, status);
  }

  @Patch('account-deletion-requests/:id/decision')
  @UseGuards(PermissionsGuard)
  @Permissions(PERMISSIONS.TRUSHIFT_STAFF_MANAGE)
  @ApiOperation({ summary: 'Approve (permanently delete ID) or reject (reactivate) an account deletion request' })
  decideAccountDeletionRequest(
    @CurrentTenant() tenant: TenantContext,
    @CurrentUser('id') reviewerId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RequestDecisionDto,
  ) {
    return this.trushiftAdminService.decideAccountDeletionRequest(tenant, id, reviewerId, dto);
  }
}
