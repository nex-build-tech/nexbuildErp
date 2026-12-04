import {
  Controller,
  Delete,
  Get,
  Patch,
  Post,
  Param,
  Query,
  Body,
  UseGuards,
  ParseIntPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { PERMISSIONS } from '@builderp/shared';
import { NotificationsService, CreateNotificationDto } from './notifications.service';
import { FcmService } from './fcm.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { Permissions } from '../auth/decorators/permissions.decorator';
import { CurrentTenant, CurrentUser } from '../auth/decorators/auth.decorators';
import { TenantContext } from '../common/middleware/tenant.middleware';
import { IsIn, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

class RegisterFcmTokenDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(512)
  token!: string;

  @IsOptional()
  @IsIn(['android', 'ios', 'web'])
  platform?: 'android' | 'ios' | 'web';

  @IsOptional()
  @IsString()
  @MaxLength(128)
  deviceId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  appVersion?: string;
}

@ApiTags('notifications')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('notifications')
export class NotificationsController {
  constructor(
    private readonly notificationsService: NotificationsService,
    private readonly fcmService: FcmService,
  ) {}

  @Post('fcm-token')
  @ApiOperation({ summary: 'Register or refresh mobile/web FCM push token' })
  registerFcmToken(
    @CurrentTenant() tenant: TenantContext,
    @CurrentUser('id') userId: number,
    @Body() dto: RegisterFcmTokenDto,
  ) {
    return this.fcmService.registerToken(tenant.id, userId, {
      token: dto.token,
      ...(dto.platform ? { platform: dto.platform } : {}),
      ...(dto.deviceId ? { deviceId: dto.deviceId } : {}),
      ...(dto.appVersion ? { appVersion: dto.appVersion } : {}),
    });
  }

  @Delete('fcm-token')
  @ApiOperation({ summary: 'Unregister current device FCM push token (e.g. on logout)' })
  unregisterFcmToken(
    @CurrentTenant() tenant: TenantContext,
    @CurrentUser('id') userId: number,
    @Query('token') token?: string,
  ) {
    return this.fcmService.unregisterToken(userId, token, tenant?.id);
  }

  @Get()
  @ApiOperation({ summary: 'List in-app notifications for current user/tenant' })
  listNotifications(
    @CurrentTenant() tenant: TenantContext,
    @CurrentUser() user: any,
    @Query('isRead') isRead?: string,
    @Query('limit') limit?: string
  ) {
    const opts: { isRead?: string; limit?: number } = {};
    if (isRead !== undefined) opts.isRead = isRead;
    if (limit) opts.limit = parseInt(limit, 10);
    return this.notificationsService.listNotifications(tenant, user, opts);
  }

  @Get('unread-count')
  @ApiOperation({ summary: 'Get unread notification count badge' })
  getUnreadCount(
    @CurrentTenant() tenant: TenantContext,
    @CurrentUser() user: any
  ) {
    return this.notificationsService.getUnreadCount(tenant, user);
  }

  @Patch(':id/read')
  @ApiOperation({ summary: 'Mark single notification as read' })
  markAsRead(
    @CurrentTenant() tenant: TenantContext,
    @Param('id', ParseIntPipe) id: number
  ) {
    return this.notificationsService.markAsRead(tenant, id);
  }

  @Patch('read-all')
  @ApiOperation({ summary: 'Mark all notifications as read for current user' })
  markAllAsRead(
    @CurrentTenant() tenant: TenantContext,
    @CurrentUser() user: any
  ) {
    return this.notificationsService.markAllAsRead(tenant, user);
  }

  @Post('test')
  @Permissions(PERMISSIONS.SETTINGS_EDIT)
  @ApiOperation({ summary: 'Send test demo notification across channels' })
  createTestNotification(
    @CurrentTenant() tenant: TenantContext,
    @Body() dto: Partial<CreateNotificationDto>
  ) {
    return this.notificationsService.createNotification(tenant.id, {
      type: dto.type || 'SYSTEM',
      title: dto.title || `${tenant.name || 'NexBuild ERP'} System Alert`,
      message: dto.message || 'Test alert dispatched from workspace notifications center.',
      data: dto.data || { docType: 'DEMO', link: '/inventory/stock' },
      channel: dto.channel || 'ALL',
      recipientEmail: dto.recipientEmail || '',
      recipientPhone: dto.recipientPhone || '',
    });
  }
}
