import {
  Injectable,
  NestMiddleware,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Request, Response, NextFunction } from 'express';
import { and, eq, isNull } from 'drizzle-orm';
import { DatabaseService } from '../../database/database.service';
import { tenantDomains, tenants } from '../../database/schema';

export interface TenantContext {
  id: number;
  uuid: string;
  name: string;
  slug: string;
  status: string;
  plan: string;
  maxUsers?: number;
  gstin?: string | null;
  pan?: string | null;
  stateCode?: string | null;
  address?: string | null;
  logoUrl?: string | null;
  primaryColor?: string | null;
  secondaryColor?: string | null;
  accentColor?: string | null;
  loginBackgroundUrl?: string | null;
  faviconUrl?: string | null;
  loginHeading?: string | null;
  tagline?: string | null;
  mfaEnabled?: boolean | null;
  branding?: string | null;
}

export const RESERVED_SUBDOMAINS = new Set([
  'www',
  'admin',
  'api',
  'app',
  'superadmin',
  'super-admin',
  'platform',
  'mail',
  'smtp',
  'static',
  'cdn',
  'assets',
  'docs',
  'status',
  'support',
  'help',
  'billing',
  'localhost',
]);

declare global {
  namespace Express {
    interface Request {
      tenant?: TenantContext;
      isPlatformHost?: boolean;
      resolvedHost?: string;
      tenantResolutionSource?: 'domain' | 'subdomain' | 'header' | 'fallback' | 'platform';
    }
  }
}

export function normalizeHostname(rawHost?: string | string[]): string {
  const val = Array.isArray(rawHost) ? rawHost[0] : rawHost;
  return ((val || '').split(',')[0] ?? '')
    .trim()
    .toLowerCase()
    .replace(/:\d+$/, '');
}

export function isIpOrLocalhost(hostname: string): boolean {
  if (!hostname) return true;
  if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1') {
    return true;
  }
  return /^\d{1,3}(\.\d{1,3}){3}$/.test(hostname);
}

/**
 * Extracts tenant subdomain when hostname belongs to `<slug>.<rootDomain>` or `<slug>.localhost`.
 * Returns null for apex/platform/reserved subdomains.
 */
export function extractHostSubdomainSlug(hostname: string, rootDomain: string): string | null {
  if (!hostname || isIpOrLocalhost(hostname)) return null;

  if (hostname.endsWith('.localhost')) {
    const sub = hostname.slice(0, -'.localhost'.length);
    if (!sub || sub.includes('.') || RESERVED_SUBDOMAINS.has(sub)) return null;
    return sub;
  }

  const cleanRoot = rootDomain.toLowerCase().replace(/^\.+/, '');
  if (cleanRoot && (hostname === cleanRoot || hostname === `www.${cleanRoot}`)) {
    return null;
  }

  if (cleanRoot && hostname.endsWith(`.${cleanRoot}`)) {
    const sub = hostname.slice(0, -(cleanRoot.length + 1));
    if (!sub || sub.includes('.') || RESERVED_SUBDOMAINS.has(sub)) return null;
    return sub;
  }

  const parts = hostname.split('.');
  if (parts.length > 2 && parts[0] && !RESERVED_SUBDOMAINS.has(parts[0])) {
    return parts[0];
  }
  return null;
}

export function isPlatformHostname(hostname: string, rootDomain: string): boolean {
  if (!hostname || isIpOrLocalhost(hostname)) return true;
  const cleanRoot = rootDomain.toLowerCase().replace(/^\.+/, '');
  if (!cleanRoot) return false;
  if (hostname === cleanRoot) return true;
  for (const reserved of ['www', 'admin', 'api', 'app']) {
    if (hostname === `${reserved}.${cleanRoot}`) return true;
  }
  return false;
}

function mapTenantRecord(tenant: typeof tenants.$inferSelect): TenantContext {
  return {
    id: tenant.id,
    uuid: tenant.uuid,
    name: tenant.name,
    slug: tenant.slug,
    status: tenant.status,
    plan: tenant.plan,
    maxUsers: tenant.maxUsers,
    gstin: tenant.gstin,
    pan: tenant.pan,
    stateCode: tenant.stateCode,
    address: tenant.address,
    logoUrl: tenant.logoUrl,
    primaryColor: tenant.primaryColor,
    secondaryColor: tenant.secondaryColor,
    accentColor: tenant.accentColor,
    loginBackgroundUrl: tenant.loginBackgroundUrl,
    faviconUrl: tenant.faviconUrl,
    loginHeading: tenant.loginHeading,
    tagline: tenant.tagline,
    mfaEnabled: tenant.mfaEnabled,
    branding: tenant.branding,
  };
}

@Injectable()
export class TenantMiddleware implements NestMiddleware {
  constructor(
    private readonly databaseService: DatabaseService,
    private readonly configService?: ConfigService,
  ) {}

  private getRootDomain(): string {
    return (
      this.configService?.get<string>('app.rootDomain') ||
      process.env['ROOT_DOMAIN'] ||
      'nexbuilderp.com'
    )
      .toLowerCase()
      .trim()
      .replace(/^\.+/, '');
  }

  private assertActiveTenant(tenant: typeof tenants.$inferSelect | undefined, label: string): TenantContext {
    if (!tenant || tenant.deletedAt) {
      throw new NotFoundException(`Tenant '${label}' not found.`);
    }
    if (tenant.status === 'suspended' || tenant.status === 'cancelled') {
      throw new ForbiddenException(`Tenant '${tenant.slug}' is ${tenant.status}.`);
    }
    return mapTenantRecord(tenant);
  }

  async use(req: Request, _res: Response, next: NextFunction) {
    const rawPath = (req.originalUrl || req.url || '').split('?')[0] || '';
    const hostname = normalizeHostname(req.headers.host);
    req.resolvedHost = hostname;

    // 1. Health & Swagger endpoints must never fail due to missing tenant context
    if (
      rawPath === '/' ||
      rawPath === '/api/v1/health' ||
      rawPath.startsWith('/api/v1/health/') ||
      rawPath.startsWith('/api/docs')
    ) {
      req.isPlatformHost = true;
      req.tenantResolutionSource = 'platform';
      return next();
    }

    const rootDomain = this.getRootDomain();
    const platformHost = isPlatformHostname(hostname, rootDomain);
    req.isPlatformHost = platformHost;

    const rawHeaderSlug = req.headers['x-tenant'];
    const headerSlug = (Array.isArray(rawHeaderSlug) ? rawHeaderSlug[0] ?? '' : rawHeaderSlug || '')
      .toLowerCase()
      .trim();

    try {
      // 2. Host-authoritative resolution for verified domains & tenant subdomains
      //    Client-supplied X-Tenant headers are ignored whenever Host identifies a domain/subdomain.
      if (!platformHost && hostname) {
        const [domainMatch] = await this.databaseService.db
          .select({ tenant: tenants })
          .from(tenantDomains)
          .innerJoin(tenants, eq(tenantDomains.tenantId, tenants.id))
          .where(
            and(
              eq(tenantDomains.hostname, hostname),
              eq(tenantDomains.verificationStatus, 'verified'),
              isNull(tenants.deletedAt),
            ),
          )
          .limit(1);

        if (domainMatch?.tenant) {
          req.tenant = this.assertActiveTenant(domainMatch.tenant, hostname);
          req.tenantResolutionSource = 'domain';
          return next();
        }
      }

      const hostSubdomain = extractHostSubdomainSlug(hostname, rootDomain);
      if (hostSubdomain) {
        const [tenant] = await this.databaseService.db
          .select()
          .from(tenants)
          .where(and(eq(tenants.slug, hostSubdomain), isNull(tenants.deletedAt)))
          .limit(1);

        req.tenant = this.assertActiveTenant(tenant, hostSubdomain);
        req.tenantResolutionSource = 'subdomain';
        return next();
      }

      // Unknown external custom domain without verified mapping -> fail closed
      if (!platformHost && hostname) {
        throw new NotFoundException(`No active workspace configured for domain '${hostname}'.`);
      }

      // 3. Platform / Apex / Localhost handling
      const isPublicBootstrap = rawPath === '/api/v1/public/tenant-config';
      const isSuperAdminRoute = rawPath.startsWith('/api/v1/super-admin');
      const isGlobalAuthLogin =
        (rawPath === '/api/v1/auth/login' || rawPath === '/api/v1/auth/login/') &&
        !headerSlug;

      if (isGlobalAuthLogin) {
        req.tenantResolutionSource = 'platform';
        return next();
      }

      // Public tenant-config on platform host returns platform metadata unless explicit header/query targets a tenant
      if (isPublicBootstrap || isSuperAdminRoute) {
        const querySlug =
          typeof req.query?.['slug'] === 'string'
            ? req.query['slug'].toLowerCase().trim()
            : '';
        const lookupSlug = isPublicBootstrap ? querySlug || headerSlug : headerSlug;

        if (lookupSlug && !RESERVED_SUBDOMAINS.has(lookupSlug)) {
          const [tenant] = await this.databaseService.db
            .select()
            .from(tenants)
            .where(and(eq(tenants.slug, lookupSlug), isNull(tenants.deletedAt)))
            .limit(1);

          if (tenant) {
            req.tenant = this.assertActiveTenant(tenant, lookupSlug);
            req.tenantResolutionSource = 'header';
            return next();
          }
          if (isPublicBootstrap) {
            throw new NotFoundException(`Tenant '${lookupSlug}' not found.`);
          }
        }

        req.tenantResolutionSource = 'platform';
        return next();
      }

      // Existing apex API (Mobile clients sending X-Tenant + current Web prior to Phase 4)
      const targetSlug = headerSlug || 'kings';
      const [tenant] = await this.databaseService.db
        .select()
        .from(tenants)
        .where(and(eq(tenants.slug, targetSlug), isNull(tenants.deletedAt)))
        .limit(1);

      req.tenant = this.assertActiveTenant(tenant, targetSlug);
      req.tenantResolutionSource = headerSlug ? 'header' : 'fallback';
      return next();
    } catch (error) {
      next(error);
    }
  }
}
