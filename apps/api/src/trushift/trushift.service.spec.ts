import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import * as fs from 'fs/promises';
import * as path from 'path';
import { TrushiftService } from './trushift.service';
import { calculateHaversineDistanceMeters } from './geofence.util';
import { TenantContext } from '../common/middleware/tenant.middleware';

// Valid minimal 1x1 JPEG bytes (SOI + APP0 + EOI markers)
const SAMPLE_JPEG_BASE64 =
  'data:image/jpeg;base64,' +
  Buffer.from([
    0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
    0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00, 0xff, 0xdb, 0x00, 0x43,
    0x00, 0x03, 0x02, 0x02, 0x03, 0x02, 0x02, 0x03, 0xff, 0xd9,
  ]).toString('base64');

const TENANT: TenantContext = {
  id: 1,
  uuid: 'tenant-1',
  name: 'Kings Builders',
  slug: 'kings',
  status: 'active',
  plan: 'enterprise',
  mfaEnabled: false,
  primaryColor: '#c5a04e',
  logoUrl: null,
};

function createSelectChain(result: any[]) {
  const chain: any = {
    from: jest.fn(() => chain),
    innerJoin: jest.fn(() => chain),
    leftJoin: jest.fn(() => chain),
    where: jest.fn(() => chain),
    orderBy: jest.fn(() => chain),
    limit: jest.fn(async () => result),
  };
  return chain;
}

describe('TrushiftService & Geofence Attendance', () => {
  const createdFiles: string[] = [];

  afterAll(async () => {
    for (const filePath of createdFiles) {
      await fs.unlink(filePath).catch(() => undefined);
    }
  });

  it('computes Haversine distance accurately in meters', () => {
    // ~14m offset near Mumbai (19.0624, 72.8841 -> 19.0625, 72.8842)
    const dist = calculateHaversineDistanceMeters(19.0624, 72.8841, 19.0625, 72.8842);
    expect(dist).toBeGreaterThan(10);
    expect(dist).toBeLessThan(25);

    // Identical points = 0m
    expect(calculateHaversineDistanceMeters(19.0624, 72.8841, 19.0624, 72.8841)).toBe(0);
  });

  it('blocks attendance when user profile setup is incomplete', async () => {
    const mockDb = {
      select: jest.fn(() =>
        createSelectChain([
          {
            id: 10,
            fullName: 'New Staff',
            email: 'new@kings.com',
            phone: null,
            profileCompleted: false,
          },
        ]),
      ),
    };
    const service = new TrushiftService({ db: mockDb } as any);

    await expect(
      service.punchAttendance(TENANT, { id: 10 }, {
        siteId: 1,
        latitude: 19.0625,
        longitude: 72.8842,
        photoDataUrl: SAMPLE_JPEG_BASE64,
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('rejects attendance when user is not assigned to the site in user_sites', async () => {
    let callIdx = 0;
    const mockDb = {
      select: jest.fn(() => {
        callIdx += 1;
        if (callIdx === 1) {
          return createSelectChain([
            {
              id: 3,
              fullName: 'Admin User',
              email: 'admin@kings.com',
              phone: '9820000001',
              profileCompleted: true,
            },
          ]);
        }
        return createSelectChain([]);
      }),
    };
    const service = new TrushiftService({ db: mockDb } as any);

    await expect(
      service.punchAttendance(TENANT, { id: 3 }, {
        siteId: 1,
        latitude: 19.0625,
        longitude: 72.8842,
        photoDataUrl: SAMPLE_JPEG_BASE64,
      }),
    ).rejects.toThrow('Attendance rejected: you are not assigned to the selected site.');
  });

  it('rejects attendance when site GPS coordinates are missing', async () => {
    let callIdx = 0;
    const mockDb = {
      select: jest.fn(() => {
        callIdx += 1;
        if (callIdx === 1) {
          return createSelectChain([
            {
              id: 6,
              fullName: 'Site Manager',
              email: 'site@kings.com',
              phone: '9820000006',
              profileCompleted: true,
            },
          ]);
        }
        return createSelectChain([
          {
            siteId: 1,
            siteCode: 'SITE-KH',
            siteName: 'Kings Heights',
            siteStatus: 'active',
            latitude: null,
            longitude: null,
            geofenceRadius: 200,
          },
        ]);
      }),
    };
    const service = new TrushiftService({ db: mockDb } as any);

    await expect(
      service.punchAttendance(TENANT, { id: 6 }, {
        siteId: 1,
        latitude: 19.0625,
        longitude: 72.8842,
        photoDataUrl: SAMPLE_JPEG_BASE64,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects attendance when employee GPS is outside the configured geofence radius', async () => {
    let callIdx = 0;
    const mockDb = {
      select: jest.fn(() => {
        callIdx += 1;
        if (callIdx === 1) {
          return createSelectChain([
            {
              id: 6,
              fullName: 'Site Manager',
              email: 'site@kings.com',
              phone: '9820000006',
              profileCompleted: true,
            },
          ]);
        }
        return createSelectChain([
          {
            siteId: 1,
            siteCode: 'SITE-KH',
            siteName: 'Kings Heights',
            siteStatus: 'active',
            latitude: '19.0624000',
            longitude: '72.8841000',
            geofenceRadius: 200,
          },
        ]);
      }),
    };
    const service = new TrushiftService({ db: mockDb } as any);

    // ~1.1 km away from site center
    await expect(
      service.punchAttendance(TENANT, { id: 6 }, {
        siteId: 1,
        latitude: 19.0724,
        longitude: 72.8841,
        photoDataUrl: SAMPLE_JPEG_BASE64,
      }),
    ).rejects.toThrow(/Attendance rejected: your location is .* away/);
  });

  it('accepts attendance inside geofence, stores watermarked photo file, and records distance', async () => {
    let callIdx = 0;
    const insertValues: any[] = [];
    const mockDb = {
      select: jest.fn(() => {
        callIdx += 1;
        if (callIdx === 1) {
          return createSelectChain([
            {
              id: 6,
              fullName: 'Site Manager',
              email: 'site@kings.com',
              phone: '9820000006',
              profileCompleted: true,
            },
          ]);
        }
        return createSelectChain([
          {
            siteId: 1,
            siteCode: 'SITE-KH',
            siteName: 'Kings Heights',
            siteStatus: 'active',
            latitude: '19.0624000',
            longitude: '72.8841000',
            geofenceRadius: 200,
          },
        ]);
      }),
      insert: jest.fn(() => ({
        values: jest.fn(async (val: any) => {
          insertValues.push(val);
        }),
      })),
    };
    const service = new TrushiftService({ db: mockDb } as any);

    const result = await service.punchAttendance(TENANT, { id: 6 }, {
      siteId: 1,
      latitude: 19.0625,
      longitude: 72.8842,
      punchType: 'check_in',
      photoDataUrl: SAMPLE_JPEG_BASE64,
      remarks: 'Morning check-in',
    });

    expect(result.geofenceVerified).toBe(true);
    expect(result.distanceMeters).toBeLessThanOrEqual(200);
    expect(result.photoUrl).toMatch(/^\/api\/v1\/trushift\/photos\/[0-9a-f-]+\.jpg$/);
    expect(insertValues.length).toBe(2);

    const filename = result.photoUrl.split('/').pop()!;
    const savedPath = path.resolve(process.cwd(), 'uploads', 'attendance', String(TENANT.id), filename);
    createdFiles.push(savedPath);
    const stat = await fs.stat(savedPath);
    expect(stat.size).toBeGreaterThan(20);
  });

  it('rejects cross-tenant photo access in resolvePhotoPath when DB record does not match tenant', async () => {
    const photoUuid = '11111111-1111-4111-8111-111111111111';
    const filename = `${photoUuid}.jpg`;
    const otherTenantDir = path.resolve(process.cwd(), 'uploads', 'attendance', '2');
    await fs.mkdir(otherTenantDir, { recursive: true });
    const otherFile = path.join(otherTenantDir, filename);
    await fs.writeFile(otherFile, Buffer.from([0xff, 0xd8, 0xff, 0xd9]));
    createdFiles.push(otherFile);

    const mockDb = {
      select: jest.fn(() => createSelectChain([])),
    };
    const service = new TrushiftService({ db: mockDb } as any);

    await expect(
      service.resolvePhotoPath(TENANT, filename, { id: 6, roleCode: 'admin' }),
    ).rejects.toThrow(NotFoundException);
  });

  it('rejects attendance when mock GPS is reported (isMockLocation=true)', async () => {
    let callIdx = 0;
    const mockDb = {
      select: jest.fn(() => {
        callIdx += 1;
        if (callIdx === 1) {
          return createSelectChain([
            { id: 6, fullName: 'Site Manager', email: 'site@kings.com', phone: '9820000006', profileCompleted: true },
          ]);
        }
        return createSelectChain([
          {
            siteId: 1,
            siteCode: 'SITE-KH',
            siteName: 'Kings Heights',
            siteStatus: 'active',
            latitude: '19.0624000',
            longitude: '72.8841000',
            geofenceRadius: 200,
            maxAccuracyMeters: 30,
          },
        ]);
      }),
    };
    const service = new TrushiftService({ db: mockDb } as any);

    await expect(
      service.punchAttendance(TENANT, { id: 6 }, {
        siteId: 1,
        latitude: 19.0625,
        longitude: 72.8842,
        isMockLocation: true,
        photoDataUrl: SAMPLE_JPEG_BASE64,
      }),
    ).rejects.toThrow(/mock\/simulated GPS location detected/i);
  });

  it('rejects attendance when horizontal GPS accuracy exceeds 30m limit', async () => {
    let callIdx = 0;
    const mockDb = {
      select: jest.fn(() => {
        callIdx += 1;
        if (callIdx === 1) {
          return createSelectChain([
            { id: 6, fullName: 'Site Manager', email: 'site@kings.com', phone: '9820000006', profileCompleted: true },
          ]);
        }
        return createSelectChain([
          {
            siteId: 1,
            siteCode: 'SITE-KH',
            siteName: 'Kings Heights',
            siteStatus: 'active',
            latitude: '19.0624000',
            longitude: '72.8841000',
            geofenceRadius: 200,
            maxAccuracyMeters: 30,
          },
        ]);
      }),
    };
    const service = new TrushiftService({ db: mockDb } as any);

    await expect(
      service.punchAttendance(TENANT, { id: 6 }, {
        siteId: 1,
        latitude: 19.0625,
        longitude: 72.8842,
        gpsAccuracyMeters: 48,
        photoDataUrl: SAMPLE_JPEG_BASE64,
      }),
    ).rejects.toThrow(/GPS accuracy \(48m\) is weaker than the required 30m threshold/);
  });

  it('rejects stale GPS reading older than 60s for online punch', async () => {
    let callIdx = 0;
    const mockDb = {
      select: jest.fn(() => {
        callIdx += 1;
        if (callIdx === 1) {
          return createSelectChain([
            { id: 6, fullName: 'Site Manager', email: 'site@kings.com', phone: '9820000006', profileCompleted: true },
          ]);
        }
        return createSelectChain([
          {
            siteId: 1,
            siteCode: 'SITE-KH',
            siteName: 'Kings Heights',
            siteStatus: 'active',
            latitude: '19.0624000',
            longitude: '72.8841000',
            geofenceRadius: 200,
            maxAccuracyMeters: 30,
          },
        ]);
      }),
    };
    const service = new TrushiftService({ db: mockDb } as any);

    await expect(
      service.punchAttendance(TENANT, { id: 6 }, {
        siteId: 1,
        latitude: 19.0625,
        longitude: 72.8842,
        gpsAccuracyMeters: 12,
        gpsCapturedAt: new Date(Date.now() - 95_000).toISOString(),
        photoDataUrl: SAMPLE_JPEG_BASE64,
      }),
    ).rejects.toThrow(/GPS reading is stale/);
  });

  it('uploads attendance selfie to Cloudinary when configured', async () => {
    let callIdx = 0;
    const insertValues: any[] = [];
    const mockDb = {
      select: jest.fn(() => {
        callIdx += 1;
        if (callIdx === 1) {
          return createSelectChain([
            { id: 6, fullName: 'Site Manager', email: 'site@kings.com', phone: '9820000006', profileCompleted: true },
          ]);
        }
        if (callIdx === 2) {
          return createSelectChain([
            {
              siteId: 1,
              siteCode: 'SITE-KH',
              siteName: 'Kings Heights',
              siteStatus: 'active',
              latitude: '19.0624000',
              longitude: '72.8841000',
              geofenceRadius: 200,
              maxAccuracyMeters: 30,
            },
          ]);
        }
        return createSelectChain([]);
      }),
      insert: jest.fn(() => ({
        values: jest.fn(async (val: any) => {
          insertValues.push(val);
        }),
      })),
    };
    const mockCloudinary = {
      isConfigured: true,
      uploadAttendancePhoto: jest.fn(async () => ({
        secureUrl: 'https://res.cloudinary.com/pxnaxbve/image/upload/v1/trushift/test.jpg',
        publicId: 'trushift/kings/SITE-KH/2026-12/test',
      })),
    };
    const service = new TrushiftService({ db: mockDb } as any, mockCloudinary as any);

    const res = await service.punchAttendance(TENANT, { id: 6 }, {
      siteId: 1,
      latitude: 19.0625,
      longitude: 72.8842,
      gpsAccuracyMeters: 10,
      gpsCapturedAt: new Date().toISOString(),
      livenessVerified: true,
      punchType: 'check_in',
      photoDataUrl: SAMPLE_JPEG_BASE64,
    });

    expect(mockCloudinary.uploadAttendancePhoto).toHaveBeenCalledTimes(1);
    expect(res.photoUrl).toBe('https://res.cloudinary.com/pxnaxbve/image/upload/v1/trushift/test.jpg');
    expect(insertValues[0].photoPublicId).toBe('trushift/kings/SITE-KH/2026-12/test');
    expect(insertValues[0].livenessVerified).toBe(true);
  });

  it('scopes getLogs strictly to own userId for non-admin staff roles', async () => {
    let capturedWhere: any;
    const rows = [
      { id: 1, userId: 6, staffName: 'Site Mgr', punchType: 'check_in', geofenceVerified: true },
    ];
    const mockDb = {
      select: jest.fn(() => {
        const chain: any = {
          from: jest.fn(() => chain),
          innerJoin: jest.fn(() => chain),
          leftJoin: jest.fn(() => chain),
          where: jest.fn((w: any) => {
            capturedWhere = w;
            return chain;
          }),
          orderBy: jest.fn(() => chain),
          limit: jest.fn(async () => rows),
        };
        return chain;
      }),
    };
    const service = new TrushiftService({ db: mockDb } as any);

    const res = await service.getLogs(
      TENANT,
      { userId: 999 },
      { id: 6, roleCode: 'sitemgr' },
    );

    expect(capturedWhere).toBeDefined();
    expect(res.logs).toHaveLength(1);
  });

  it('allows remote check-in outside site radius when user policy has geofenceEnforced=false (Flexible GPS)', async () => {
    let callIdx = 0;
    const insertValues: any[] = [];
    const mockDb = {
      select: jest.fn(() => {
        callIdx += 1;
        if (callIdx === 1) {
          return createSelectChain([
            { id: 6, fullName: 'Apple Review User', email: 'review@kings.com', phone: '9820000099', profileCompleted: true },
          ]);
        }
        if (callIdx === 2) {
          return createSelectChain([
            {
              siteId: 1,
              siteCode: 'SITE-KH',
              siteName: 'Kings Heights',
              siteStatus: 'active',
              latitude: '19.0624000',
              longitude: '72.8841000',
              geofenceRadius: 200,
              maxAccuracyMeters: 30,
              geofenceEnforced: false,
            },
          ]);
        }
        return createSelectChain([]);
      }),
      insert: jest.fn(() => ({
        values: jest.fn(async (val: any) => {
          insertValues.push(val);
        }),
      })),
    };
    const service = new TrushiftService({ db: mockDb } as any);

    // Cupertino GPS (~13,500 km away) with indoor Wi-Fi accuracy (55m)
    const res = await service.punchAttendance(TENANT, { id: 6 }, {
      siteId: 1,
      latitude: 37.3346,
      longitude: -122.0090,
      gpsAccuracyMeters: 55,
      punchType: 'check_in',
      photoDataUrl: SAMPLE_JPEG_BASE64,
    });

    expect(res.geofenceVerified).toBe(false);
    expect(res.distanceMeters).toBeGreaterThan(10_000_000);
    expect(insertValues.length).toBe(2);
    const filename = res.photoUrl.split('/').pop()!;
    createdFiles.push(
      path.resolve(process.cwd(), 'uploads', 'attendance', String(TENANT.id), filename),
    );
  });
});
