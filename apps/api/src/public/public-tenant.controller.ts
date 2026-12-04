import { Controller, Get, Header, Req } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { and, eq } from 'drizzle-orm';
import { Request } from 'express';
import { DatabaseService } from '../database/database.service';
import { tenantModules } from '../database/schema';

@ApiTags('public')
@Controller('public')
export class PublicTenantController {
  constructor(
    private readonly databaseService: DatabaseService,
    private readonly configService?: ConfigService,
  ) {}

  @Get('tenant-config')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Resolve public tenant branding and enabled modules from request hostname',
  })
  @ApiQuery({
    name: 'slug',
    required: false,
    description: 'Optional preview slug accepted only on platform/apex hosts',
  })
  async getPublicTenantConfig(@Req() req: Request) {
    const rootDomain =
      this.configService?.get<string>('app.rootDomain') ||
      process.env['ROOT_DOMAIN'] ||
      'nexbuilderp.com';

    const tenant = req.tenant;
    if (!tenant) {
      return {
        mode: 'platform' as const,
        rootDomain,
        resolvedHost: req.resolvedHost || '',
        resolutionSource: req.tenantResolutionSource || 'platform',
        platform: {
          name: 'NexBuild ERP',
          tagline: 'Construction & Realty Multi-Tenant SaaS Platform',
          primaryColor: '#4f46e5',
          secondaryColor: '#0f172a',
        },
        tenant: null,
      };
    }

    const enabledModuleRows = await this.databaseService.db
      .select({ moduleCode: tenantModules.moduleCode })
      .from(tenantModules)
      .where(
        and(
          eq(tenantModules.tenantId, tenant.id),
          eq(tenantModules.enabled, true),
        ),
      );

    return {
      mode: 'tenant' as const,
      rootDomain,
      resolvedHost: req.resolvedHost || `${tenant.slug}.${rootDomain}`,
      resolutionSource: req.tenantResolutionSource || 'subdomain',
      tenant: {
        slug: tenant.slug,
        name: tenant.name,
        tagline: tenant.tagline || null,
        logoUrl: tenant.logoUrl || null,
        primaryColor: tenant.primaryColor || '#c5a04e',
        secondaryColor: tenant.secondaryColor || null,
        accentColor: tenant.accentColor || null,
        loginBackgroundUrl: tenant.loginBackgroundUrl || null,
        faviconUrl: tenant.faviconUrl || null,
        loginHeading: tenant.loginHeading || null,
        mfaEnabled: Boolean(tenant.mfaEnabled),
        status: tenant.status,
        modules: enabledModuleRows.map((m) => m.moduleCode),
      },
    };
  }
}
