import {
  Controller,
  Get,
  Post,
  Patch,
  Put,
  Delete,
  Param,
  Body,
  Query,
  UseGuards,
  ParseIntPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { PERMISSIONS } from '@builderp/shared';
import { MastersService } from './masters.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { Permissions } from '../auth/decorators/permissions.decorator';
import { CurrentTenant } from '../auth/decorators/auth.decorators';
import { TenantContext } from '../common/middleware/tenant.middleware';
import {
  CreateItemDto,
  CreateVendorDto,
  UpdateSiteDto,
  UpdateSiteUsersDto,
  UpdateTenantBrandingDto,
  UpsertSiteDto,
} from './dto/masters.dto';

@ApiTags('masters')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('masters')
export class MastersController {
  constructor(private readonly mastersService: MastersService) {}

  // ── SITES ────────────────────────────────────────────────────────────────
  @Get('sites')
  @UseGuards(PermissionsGuard)
  @Permissions(PERMISSIONS.SITE_VIEW)
  @ApiOperation({ summary: 'List construction projects / sites' })
  getSites(
    @CurrentTenant() tenant: TenantContext,
    @Query('search') search?: string,
    @Query('status') status?: string,
    @Query('companyId') companyId?: string,
    @Query('includeInactive') includeInactive?: string,
    @Query('allowForSale') allowForSale?: string,
  ) {
    return this.mastersService.getSites(
      tenant,
      search,
      status,
      companyId ? Number(companyId) : undefined,
      includeInactive === 'true',
      allowForSale === 'true' ? true : allowForSale === 'false' ? false : undefined,
    );
  }

  @Get('sites/:id')
  @UseGuards(PermissionsGuard)
  @Permissions(PERMISSIONS.SITE_VIEW)
  @ApiOperation({ summary: 'Get site details by ID' })
  getSiteById(
    @CurrentTenant() tenant: TenantContext,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.mastersService.getSiteById(tenant, id);
  }

  @Post('sites')
  @UseGuards(PermissionsGuard)
  @Permissions(PERMISSIONS.SITE_MANAGE)
  @ApiOperation({ summary: 'Create construction project / site' })
  createSite(@CurrentTenant() tenant: TenantContext, @Body() data: UpsertSiteDto) {
    return this.mastersService.createSite(tenant, data);
  }

  @Patch('sites/:id')
  @UseGuards(PermissionsGuard)
  @Permissions(PERMISSIONS.SITE_MANAGE)
  @ApiOperation({ summary: 'Update site configuration, company mapping, active status or geofence' })
  updateSite(
    @CurrentTenant() tenant: TenantContext,
    @Param('id', ParseIntPipe) id: number,
    @Body() data: UpdateSiteDto,
  ) {
    return this.mastersService.updateSite(tenant, id, data);
  }

  @Delete('sites/:id')
  @UseGuards(PermissionsGuard)
  @Permissions(PERMISSIONS.SITE_MANAGE)
  @ApiOperation({ summary: 'Deactivate site' })
  deleteSite(
    @CurrentTenant() tenant: TenantContext,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.mastersService.deleteSite(tenant, id);
  }

  @Get('sites/:id/users')
  @UseGuards(PermissionsGuard)
  @Permissions(PERMISSIONS.SITE_VIEW)
  @ApiOperation({ summary: 'List staff users assigned to a site' })
  getSiteUsers(
    @CurrentTenant() tenant: TenantContext,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.mastersService.getSiteUsers(tenant, id);
  }

  @Put('sites/:id/users')
  @UseGuards(PermissionsGuard)
  @Permissions(PERMISSIONS.SITE_MANAGE)
  @ApiOperation({ summary: 'Assign staff users to a site (replaces existing allocation)' })
  setSiteUsers(
    @CurrentTenant() tenant: TenantContext,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateSiteUsersDto,
  ) {
    return this.mastersService.setSiteUsers(tenant, id, dto.userIds);
  }

  // ── ITEMS ────────────────────────────────────────────────────────────────
  @Get('items')
  @UseGuards(PermissionsGuard)
  @Permissions(PERMISSIONS.ITEM_VIEW)
  @ApiOperation({ summary: 'List items, goods, materials with HSN and GST rate' })
  getItems(
    @CurrentTenant() tenant: TenantContext,
    @Query('search') search?: string,
    @Query('categoryId') categoryId?: string,
    @Query('status') status?: string,
    @Query('includeInactive') includeInactive?: string,
  ) {
    return this.mastersService.getItems(
      tenant,
      search,
      categoryId ? parseInt(categoryId, 10) : undefined,
      status,
      includeInactive === 'true',
    );
  }

  @Post('items')
  @UseGuards(PermissionsGuard)
  @Permissions(PERMISSIONS.ITEM_CREATE)
  @ApiOperation({ summary: 'Create item / material' })
  createItem(@CurrentTenant() tenant: TenantContext, @Body() data: CreateItemDto) {
    return this.mastersService.createItem(tenant, data);
  }

  // ── CATEGORIES ───────────────────────────────────────────────────────────
  @Get('categories')
  @ApiOperation({ summary: 'List item categories' })
  getCategories(@CurrentTenant() tenant: TenantContext) {
    return this.mastersService.getCategories(tenant);
  }

  // ── UNITS ────────────────────────────────────────────────────────────────
  @Get('units')
  @ApiOperation({ summary: 'List units of measure' })
  getUnits(@CurrentTenant() tenant: TenantContext) {
    return this.mastersService.getUnits(tenant);
  }

  // ── WAREHOUSES ───────────────────────────────────────────────────────────
  @Get('warehouses')
  @ApiOperation({ summary: 'List warehouses and site stores' })
  getWarehouses(
    @CurrentTenant() tenant: TenantContext,
    @Query('includeInactive') includeInactive?: string,
  ) {
    return this.mastersService.getWarehouses(tenant, includeInactive === 'true');
  }

  // ── VENDORS ──────────────────────────────────────────────────────────────
  @Get('vendors')
  @UseGuards(PermissionsGuard)
  @Permissions(PERMISSIONS.SUPPLIER_VIEW)
  @ApiOperation({ summary: 'List vendors & suppliers with GSTIN' })
  getVendors(
    @CurrentTenant() tenant: TenantContext,
    @Query('search') search?: string,
    @Query('includeInactive') includeInactive?: string,
  ) {
    return this.mastersService.getVendors(tenant, search, includeInactive === 'true');
  }

  @Post('vendors')
  @UseGuards(PermissionsGuard)
  @Permissions(PERMISSIONS.SUPPLIER_CREATE)
  @ApiOperation({ summary: 'Create vendor / supplier' })
  createVendor(@CurrentTenant() tenant: TenantContext, @Body() data: CreateVendorDto) {
    return this.mastersService.createVendor(tenant, data);
  }

  // ── CONTRACTORS ──────────────────────────────────────────────────────────
  @Get('contractors')
  @ApiOperation({ summary: 'List contractors' })
  getContractors(
    @CurrentTenant() tenant: TenantContext,
    @Query('includeInactive') includeInactive?: string,
  ) {
    return this.mastersService.getContractors(tenant, includeInactive === 'true');
  }

  // ── DOCUMENT SERIES ──────────────────────────────────────────────────────
  @Get('document-series')
  @ApiOperation({ summary: 'Get document number series config' })
  getDocumentSeries(@CurrentTenant() tenant: TenantContext) {
    return this.mastersService.getDocumentSeries(tenant);
  }

  // ── TENANT BRANDING & 2FA POLICIES ───────────────────────────────────────
  @Get('tenant/branding')
  @UseGuards(PermissionsGuard)
  @Permissions(PERMISSIONS.SETTINGS_VIEW)
  @ApiOperation({ summary: 'Get tenant branding & visual identity settings' })
  getTenantBranding(@CurrentTenant() tenant: TenantContext) {
    return this.mastersService.getTenantBranding(tenant);
  }

  @Patch('tenant/branding')
  @UseGuards(PermissionsGuard)
  @Permissions(PERMISSIONS.SETTINGS_EDIT)
  @ApiOperation({ summary: 'Update tenant branding, primary color, logo & 2FA policy' })
  updateTenantBranding(
    @CurrentTenant() tenant: TenantContext,
    @Body() data: UpdateTenantBrandingDto
  ) {
    return this.mastersService.updateTenantBranding(tenant, data);
  }
}
