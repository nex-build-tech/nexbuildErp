import {
  Controller,
  Post,
  Get,
  Patch,
  Body,
  Req,
  Res,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { Request, Response } from 'express';
import { AuthService } from './auth.service';
import {
  LoginDto,
  RefreshTokenDto,
  EnableTotpDto,
  VerifyTotpDto,
  DisableTotpDto,
  VerifyOtpDto,
  ResendOtpDto,
  UpdateProfileDto,
  ExchangeHandoffDto,
  PasswordResetRequestDto,
  PasswordResetConfirmDto,
  ChangePasswordDto,
} from './dto/login.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { CurrentUser, CurrentTenant } from './decorators/auth.decorators';
import { TenantContext } from '../common/middleware/tenant.middleware';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  private setRefreshCookie(res: Response, refreshToken: string) {
    res.cookie('refresh_token', refreshToken, {
      httpOnly: true,
      secure: process.env['NODE_ENV'] === 'production',
      sameSite: 'lax',
      path: '/api/v1/auth',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Login to tenant with username/email and password' })
  @ApiResponse({ status: 200, description: 'Authentication successful or 2FA required' })
  @ApiResponse({ status: 401, description: 'Invalid credentials' })
  async login(
    @Body() dto: LoginDto,
    @CurrentTenant() tenant: TenantContext | undefined,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const ipAddress = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress;
    const userAgent = req.headers['user-agent'];

    const result = await this.authService.login(dto, tenant, ipAddress, userAgent, {
      isPlatformHost: req.isPlatformHost,
      resolvedHost: req.resolvedHost,
    });

    if ((result as any).refreshToken) {
      this.setRefreshCookie(res, (result as any).refreshToken);
    }

    return result;
  }

  @Post('2fa/verify')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify 2FA TOTP code during two-step login' })
  async verifyTotp(
    @Body() dto: VerifyTotpDto,
    @CurrentTenant() tenant: TenantContext | undefined,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.verifyTotpLogin(
      dto.userId,
      dto.code,
      tenant,
      dto.mfaChallengeToken,
    );

    this.setRefreshCookie(res, result.refreshToken);

    return result;
  }

  @Post('otp/verify')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify 6-digit Mobile OTP during two-step login' })
  async verifyOtp(
    @Body() dto: VerifyOtpDto,
    @CurrentTenant() tenant: TenantContext | undefined,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const ipAddress = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress;
    const userAgent = req.headers['user-agent'];
    const result = await this.authService.verifyMobileOtp(
      dto.userId,
      dto.otp,
      ipAddress,
      userAgent,
      tenant,
      dto.mfaChallengeToken,
    );

    this.setRefreshCookie(res, result.refreshToken);

    return result;
  }

  @Post('otp/resend')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Resend 6-digit Mobile OTP' })
  async resendOtp(
    @Body() dto: ResendOtpDto,
    @CurrentTenant() tenant: TenantContext | undefined,
  ) {
    return this.authService.resendMobileOtp(dto.userId, tenant, dto.mfaChallengeToken);
  }

  @Post('sso/exchange')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Exchange a one-time Super Admin workspace handoff token for a scoped session' })
  async exchangeSsoHandoff(
    @Body() dto: ExchangeHandoffDto,
    @CurrentTenant() tenant: TenantContext | undefined,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const ipAddress = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress;
    const userAgent = req.headers['user-agent'];
    const result = await this.authService.exchangeWorkspaceHandoff(
      dto.handoffToken || dto.code || '',
      tenant,
      ipAddress,
      userAgent,
    );

    this.setRefreshCookie(res, result.refreshToken);
    return result;
  }

  @Post('password/reset-request')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Request a tenant-scoped password reset link/token' })
  async requestPasswordReset(
    @Body() dto: PasswordResetRequestDto,
    @CurrentTenant() tenant: TenantContext | undefined,
    @Req() req: Request,
  ) {
    const ipAddress = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress;
    const userAgent = req.headers['user-agent'];
    return this.authService.requestPasswordReset(dto.identifier, tenant, ipAddress, userAgent);
  }

  @Post('password/reset-confirm')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Confirm password reset token or secret code and set new password' })
  async confirmPasswordReset(
    @Body() dto: PasswordResetConfirmDto,
    @CurrentTenant() tenant: TenantContext | undefined,
    @Req() req: Request,
  ) {
    const ipAddress = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress;
    const userAgent = req.headers['user-agent'];
    return this.authService.confirmPasswordReset(
      dto.secretCode || dto.token || '',
      dto.newPassword,
      tenant,
      ipAddress,
      userAgent,
      dto.identifier,
    );
  }

  @Post('password/change')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Change password for currently logged-in user and keep session active' })
  async changePassword(
    @CurrentUser('id') userId: number,
    @Body() dto: ChangePasswordDto,
  ) {
    return this.authService.changePassword(userId, dto.currentPassword, dto.newPassword);
  }

  @Post('2fa/generate')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Generate TOTP secret & QR Code for scanning with Google/Microsoft Authenticator' })
  async generate2faSecret(@CurrentUser('id') userId: number) {
    return this.authService.generateTotpSecret(userId);
  }

  @Post('2fa/enable')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify code and activate TOTP 2FA for account' })
  async enable2fa(
    @CurrentUser('id') userId: number,
    @Body() dto: EnableTotpDto,
  ) {
    return this.authService.enableTotp(userId, dto.secret, dto.token);
  }

  @Post('2fa/disable')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Disable TOTP 2FA using password confirmation' })
  async disable2fa(
    @CurrentUser('id') userId: number,
    @Body() dto: DisableTotpDto,
  ) {
    return this.authService.disableTotp(userId, dto.password);
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Refresh access token using refresh token' })
  async refresh(
    @Body() dto: RefreshTokenDto,
    @CurrentTenant() tenant: TenantContext | undefined,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const token = dto.refreshToken || req.cookies?.['refresh_token'];
    const result = await this.authService.refresh(token, tenant);

    this.setRefreshCookie(res, result.refreshToken);

    return result;
  }

  @Post('logout')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Logout and revoke refresh tokens' })
  async logout(
    @CurrentUser('id') userId: number,
    @Res({ passthrough: true }) res: Response,
  ) {
    res.clearCookie('refresh_token', { path: '/api/v1/auth' });
    return this.authService.logout(userId);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get current logged in user profile, permissions, and tenant' })
  async getMe(
    @CurrentUser('id') userId: number,
    @CurrentTenant() tenant: TenantContext | undefined,
  ) {
    return this.authService.getMe(userId, tenant);
  }

  @Patch('profile')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Complete or update current user profile on first login' })
  async updateProfile(
    @CurrentUser('id') userId: number,
    @Body() dto: UpdateProfileDto,
  ) {
    return this.authService.updateProfile(userId, dto);
  }

  @Post('profile/avatar')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Upload profile photo for the current user' })
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 3 * 1024 * 1024 } }))
  async uploadProfileAvatar(
    @CurrentUser('id') userId: number,
    @UploadedFile() file: { buffer: Buffer; mimetype: string; originalname: string; size: number },
  ) {
    return this.authService.uploadProfileAvatar(userId, file);
  }
}

