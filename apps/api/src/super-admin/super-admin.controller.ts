import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  ParseIntPipe,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { SuperAdminService } from './super-admin.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { SuperAdminGuard } from '../auth/guards/super-admin.guard';
import { CurrentUser } from '../auth/decorators/auth.decorators';
import {
  AddTenantDomainDto,
  CreateTenantDto,
  UpdateBrandingDto,
  UpdateTenantDto,
  UpdateTenantModulesDto,
  UpdateTenantPlanDto,
  UpdateTenantStatusDto,
} from './dto/super-admin.dto';

@ApiTags('super-admin')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, SuperAdminGuard)
@Controller('super-admin')
export class SuperAdminController {
  constructor(private readonly superAdminService: SuperAdminService) {}

  @Get('tenants')
  @ApiOperation({ summary: 'List all onboarded SaaS tenants with statistics, domains, and branding' })
  async getAllTenants() {
    return this.superAdminService.getAllTenants();
  }

  @Get('tenants/:id')
  @ApiOperation({ summary: 'Get single tenant dossier' })
  async getTenantById(@Param('id', ParseIntPipe) id: number) {
    return this.superAdminService.getTenantById(id);
  }

  @Patch('tenants/:id')
  @ApiOperation({ summary: 'Update all tenant details (info, tax, status, plan, quota, and branding)' })
  async updateTenant(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateTenantDto,
    @CurrentUser('id') callerId: number,
  ) {
    return this.superAdminService.updateTenant(id, dto, callerId);
  }

  @Post('tenants')
  @ApiOperation({ summary: 'Provision new tenant organization with domain, branding, roles, and admin users' })
  async createTenant(
    @Body() dto: CreateTenantDto,
    @CurrentUser('id') callerId: number,
  ) {
    return this.superAdminService.createTenant(dto, callerId);
  }

  @Patch('tenants/:id/branding')
  @ApiOperation({ summary: 'Update tenant color palette, logo, and brand identity' })
  async updateTenantBranding(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateBrandingDto,
    @CurrentUser('id') callerId: number,
  ) {
    return this.superAdminService.updateTenantBranding(id, dto, callerId);
  }

  @Post('tenants/:id/assets/upload')
  @ApiOperation({ summary: 'Upload tenant branding asset file (logo, loginBackground, favicon)' })
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 5 * 1024 * 1024 } }))
  async uploadTenantAsset(
    @Param('id', ParseIntPipe) id: number,
    @UploadedFile() file: { buffer: Buffer; mimetype: string; originalname: string; size: number },
    @Query('assetType') assetType: 'logo' | 'loginBackground' | 'favicon' = 'logo',
    @CurrentUser('id') callerId: number,
  ) {
    return this.superAdminService.uploadTenantAsset(id, file, assetType, callerId);
  }

  @Patch('tenants/:id/status')
  @ApiOperation({ summary: 'Update tenant account status (active, trial, suspended, cancelled)' })
  async updateTenantStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateTenantStatusDto,
    @CurrentUser('id') callerId: number,
  ) {
    return this.superAdminService.updateTenantStatus(id, dto.status, callerId);
  }

  @Patch('tenants/:id/plan')
  @ApiOperation({ summary: 'Update tenant tier/plan and maximum user seat limit' })
  async updateTenantPlan(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateTenantPlanDto,
    @CurrentUser('id') callerId: number,
  ) {
    return this.superAdminService.updateTenantPlan(id, dto, callerId);
  }

  @Post('tenants/:id/impersonate')
  @ApiOperation({ summary: 'Switch context and generate impersonation token for tenant' })
  async impersonateTenant(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('id') callerId: number,
  ) {
    return this.superAdminService.impersonateTenant(id, callerId);
  }

  @Post('tenants/:id/handoff')
  @ApiOperation({ summary: 'Issue short-lived one-time SSO handoff URL for tenant subdomain workspace' })
  async createWorkspaceHandoff(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('id') callerId: number,
  ) {
    return this.superAdminService.createWorkspaceHandoff(id, callerId);
  }

  @Get('tenants/:id/domains')
  @ApiOperation({ summary: 'List subdomains and custom domains bound to a tenant' })
  async getTenantDomains(@Param('id', ParseIntPipe) id: number) {
    return this.superAdminService.getTenantDomains(id);
  }

  @Post('tenants/:id/domains')
  @ApiOperation({ summary: 'Bind a domain hostname to a tenant' })
  async addTenantDomain(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AddTenantDomainDto,
    @CurrentUser('id') callerId: number,
  ) {
    return this.superAdminService.addTenantDomain(id, dto, callerId);
  }

  @Delete('tenants/:id/domains/:domainId')
  @ApiOperation({ summary: 'Remove a non-primary domain binding from a tenant' })
  async removeTenantDomain(
    @Param('id', ParseIntPipe) id: number,
    @Param('domainId', ParseIntPipe) domainId: number,
    @CurrentUser('id') callerId: number,
  ) {
    return this.superAdminService.removeTenantDomain(id, domainId, callerId);
  }

  @Get('tenants/:id/modules')
  @ApiOperation({ summary: 'Get enabled modules for tenant' })
  async getTenantModules(@Param('id', ParseIntPipe) id: number) {
    return this.superAdminService.getTenantModules(id);
  }

  @Patch('tenants/:id/modules')
  @ApiOperation({ summary: 'Enable or disable modules for tenant' })
  async updateTenantModules(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateTenantModulesDto,
    @CurrentUser('id') callerId: number,
  ) {
    return this.superAdminService.updateTenantModules(id, dto.modules, callerId);
  }

  @Get('demo-requests')
  @ApiOperation({ summary: 'List all Book a Demo requests from landing pages' })
  async getDemoRequests() {
    return this.superAdminService.getDemoRequests();
  }

  @Patch('demo-requests/:id')
  @ApiOperation({ summary: 'Update status or notes for a demo request' })
  async updateDemoRequest(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { status: 'new' | 'contacted' | 'scheduled' | 'closed'; notes?: string },
  ) {
    return this.superAdminService.updateDemoRequestStatus(id, body.status, body.notes);
  }
}
