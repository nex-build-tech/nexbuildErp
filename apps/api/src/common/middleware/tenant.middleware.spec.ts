import { ForbiddenException, NotFoundException } from '@nestjs/common';
import {
  extractHostSubdomainSlug,
  isPlatformHostname,
  normalizeHostname,
  TenantMiddleware,
} from './tenant.middleware';

describe('TenantMiddleware (Dynamic Hostname & Spoofing Protection)', () => {
  const sampleTenant = {
    id: 2,
    uuid: 't-abc',
    name: 'ABC Infrastructure',
    slug: 'abc',
    status: 'active',
    plan: 'enterprise',
    maxUsers: 100,
    gstin: null,
    pan: null,
    stateCode: '27',
    address: null,
    logoUrl: '/logo.png',
    primaryColor: '#7c3aed',
    secondaryColor: '#0f172a',
    accentColor: null,
    loginBackgroundUrl: null,
    faviconUrl: null,
    loginHeading: null,
    tagline: 'Infra',
    mfaEnabled: false,
    branding: null,
    deletedAt: null,
  };

  function makeMiddleware(rowsByCall: Array<any[]>) {
    let call = 0;
    const chain: any = {
      from: jest.fn(() => chain),
      innerJoin: jest.fn(() => chain),
      where: jest.fn(() => chain),
      limit: jest.fn(async () => rowsByCall[call++] ?? []),
    };
    const dbService = { db: { select: jest.fn(() => chain) } } as any;
    const configService = { get: jest.fn(() => 'nexbuilderp.com') } as any;
    return new TenantMiddleware(dbService, configService);
  }

  it('normalizes hostnames, detects platform hosts, and extracts non-reserved subdomains', () => {
    expect(normalizeHostname('KINGS.NexBuildERP.com:443')).toBe('kings.nexbuilderp.com');
    expect(isPlatformHostname('nexbuilderp.com', 'nexbuilderp.com')).toBe(true);
    expect(isPlatformHostname('admin.nexbuilderp.com', 'nexbuilderp.com')).toBe(true);
    expect(isPlatformHostname('kings.nexbuilderp.com', 'nexbuilderp.com')).toBe(false);
    expect(extractHostSubdomainSlug('kings.nexbuilderp.com', 'nexbuilderp.com')).toBe('kings');
    expect(extractHostSubdomainSlug('admin.nexbuilderp.com', 'nexbuilderp.com')).toBeNull();
    expect(extractHostSubdomainSlug('abc.localhost', 'nexbuilderp.com')).toBe('abc');
  });

  it('resolves verified tenant domain authoritatively and ignores spoofed X-Tenant header', async () => {
    const middleware = makeMiddleware([[{ tenant: sampleTenant }]]);
    const req: any = {
      originalUrl: '/api/v1/auth/login',
      headers: {
        host: 'abc.nexbuilderp.com',
        'x-tenant': 'kings', // Attempted client header spoof
      },
    };
    const next = jest.fn();

    await middleware.use(req, {} as any, next);

    expect(next).toHaveBeenCalledWith();
    expect(req.tenant?.slug).toBe('abc');
    expect(req.tenantResolutionSource).toBe('domain');
  });

  it('throws NotFoundException when unknown tenant subdomain is requested', async () => {
    const middleware = makeMiddleware([[], []]); // domain miss + slug miss
    const req: any = {
      originalUrl: '/api/v1/public/tenant-config',
      headers: { host: 'unknown.nexbuilderp.com', 'x-tenant': 'kings' },
    };
    const next = jest.fn();

    await middleware.use(req, {} as any, next);

    expect(next).toHaveBeenCalledWith(expect.any(NotFoundException));
    expect(req.tenant).toBeUndefined();
  });

  it('throws ForbiddenException when resolved tenant is suspended', async () => {
    const middleware = makeMiddleware([
      [{ tenant: { ...sampleTenant, status: 'suspended' } }],
    ]);
    const req: any = {
      originalUrl: '/api/v1/public/tenant-config',
      headers: { host: 'abc.nexbuilderp.com' },
    };
    const next = jest.fn();

    await middleware.use(req, {} as any, next);

    expect(next).toHaveBeenCalledWith(expect.any(ForbiddenException));
  });

  it('enters platform mode cleanly for /api/v1/public/tenant-config on apex/admin host and skips /health', async () => {
    const middleware = makeMiddleware([]);
    const pubReq: any = {
      originalUrl: '/api/v1/public/tenant-config',
      headers: { host: 'admin.nexbuilderp.com' },
      query: {},
    };
    const pubNext = jest.fn();

    await middleware.use(pubReq, {} as any, pubNext);
    expect(pubNext).toHaveBeenCalledWith();
    expect(pubReq.isPlatformHost).toBe(true);
    expect(pubReq.tenant).toBeUndefined();
    expect(pubReq.tenantResolutionSource).toBe('platform');

    const healthReq: any = {
      originalUrl: '/api/v1/health',
      headers: { host: 'nexbuilderp.com' },
    };
    const healthNext = jest.fn();
    await middleware.use(healthReq, {} as any, healthNext);
    expect(healthNext).toHaveBeenCalledWith();
  });

  it('still supports apex API header resolution for mobile clients on nexbuilderp.com', async () => {
    const middleware = makeMiddleware([[sampleTenant]]);
    const mobileReq: any = {
      originalUrl: '/api/v1/trushift/my-summary',
      headers: { host: 'nexbuilderp.com', 'x-tenant': 'abc' },
    };
    const next = jest.fn();

    await middleware.use(mobileReq, {} as any, next);
    expect(next).toHaveBeenCalledWith();
    expect(mobileReq.tenant?.slug).toBe('abc');
    expect(mobileReq.tenantResolutionSource).toBe('header');
  });

  it('skips default kings fallback on /api/v1/auth/login without X-Tenant so login can auto-resolve any tenant', async () => {
    const middleware = makeMiddleware([]);
    const loginReq: any = {
      originalUrl: '/api/v1/auth/login',
      headers: { host: 'nexbuilderp.com' },
    };
    const next = jest.fn();

    await middleware.use(loginReq, {} as any, next);
    expect(next).toHaveBeenCalledWith();
    expect(loginReq.isPlatformHost).toBe(true);
    expect(loginReq.tenant).toBeUndefined();
    expect(loginReq.tenantResolutionSource).toBe('platform');
  });
});
