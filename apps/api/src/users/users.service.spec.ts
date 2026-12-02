import { Test, TestingModule } from '@nestjs/testing';
import {
  UsersService,
  CurrentUserPayload,
  isLowerRole,
  isAdminAssignableRole,
} from './users.service';
import { DatabaseService } from '../database/database.service';
import { ForbiddenException, BadRequestException, NotFoundException } from '@nestjs/common';

describe('UsersService & RBAC Logic', () => {
  let service: UsersService;
  let mockDbService: any;

  const superAdminCaller: CurrentUserPayload = {
    id: 1,
    uuid: 'uuid-super',
    username: 'superadmin',
    fullName: 'Platform Super Admin',
    email: 'superadmin@builderp.in',
    tenantId: 1,
    roleId: 1,
    roleCode: 'super_admin',
    roleName: 'Platform Super Administrator',
  };

  const adminCaller: CurrentUserPayload = {
    id: 3,
    uuid: 'uuid-admin',
    username: 'admin',
    fullName: 'Rajesh Sharma',
    email: 'rajesh.sharma@kingsbuilders.in',
    tenantId: 1,
    roleId: 3,
    roleCode: 'admin',
    roleName: 'Administrator',
  };

  const dummyUsers = [
    {
      user: {
        id: 1,
        uuid: 'uuid-super',
        tenantId: 1,
        roleId: 1,
        username: 'superadmin',
        fullName: 'Super Admin',
        email: 'super@builderp.in',
        phone: null,
        status: 'active',
        deletedAt: null,
      },
      role: { id: 1, code: 'super_admin', name: 'Super Admin', isSystem: true },
      tenant: { id: 1, name: 'Kings Builders', slug: 'kings', primaryColor: '#c5a04e' },
    },
    {
      user: {
        id: 2,
        uuid: 'uuid-boss',
        tenantId: 1,
        roleId: 2,
        username: 'boss',
        fullName: 'Vikram Singh',
        email: 'boss@kings.in',
        phone: '+91 98200 11111',
        status: 'active',
        deletedAt: null,
      },
      role: { id: 2, code: 'boss', name: 'Boss / Owner', isSystem: true },
      tenant: { id: 1, name: 'Kings Builders', slug: 'kings', primaryColor: '#c5a04e' },
    },
    {
      user: {
        id: 3,
        uuid: 'uuid-admin',
        tenantId: 1,
        roleId: 3,
        username: 'admin',
        fullName: 'Rajesh Sharma',
        email: 'admin@kings.in',
        phone: '+91 98200 22222',
        status: 'active',
        deletedAt: null,
      },
      role: { id: 3, code: 'admin', name: 'Tenant Admin', isSystem: true },
      tenant: { id: 1, name: 'Kings Builders', slug: 'kings', primaryColor: '#c5a04e' },
    },
    {
      user: {
        id: 4,
        uuid: 'uuid-store',
        tenantId: 1,
        roleId: 4,
        username: 'store',
        fullName: 'Suresh Patel',
        email: 'store@kings.in',
        phone: '+91 98200 33333',
        status: 'active',
        deletedAt: null,
      },
      role: { id: 4, code: 'store', name: 'Store Keeper', isSystem: true },
      tenant: { id: 1, name: 'Kings Builders', slug: 'kings', primaryColor: '#c5a04e' },
    },
    {
      user: {
        id: 5,
        uuid: 'uuid-sales',
        tenantId: 1,
        roleId: 5,
        username: 'saleshead',
        fullName: 'Vikram Malhotra',
        email: 'sales@kings.in',
        phone: '+91 98200 44444',
        status: 'active',
        deletedAt: null,
      },
      role: { id: 5, code: 'sales_head', name: 'Sales Head', isSystem: true },
      tenant: { id: 1, name: 'Kings Builders', slug: 'kings', primaryColor: '#c5a04e' },
    },
    {
      user: {
        id: 6,
        uuid: 'uuid-tenant2-store',
        tenantId: 2,
        roleId: 4,
        username: 'store_tenant2',
        fullName: 'Rohan Joshi',
        email: 'rohan@skyline.in',
        phone: '+91 98200 55555',
        status: 'active',
        deletedAt: null,
      },
      role: { id: 4, code: 'store', name: 'Store Keeper', isSystem: true },
      tenant: { id: 2, name: 'Skyline Developers', slug: 'skyline', primaryColor: '#2563eb' },
    },
  ];

  beforeEach(async () => {
    mockDbService = {
      db: {
        select: jest.fn().mockReturnValue({
          from: jest.fn().mockReturnValue({
            innerJoin: jest.fn().mockReturnValue({
              leftJoin: jest.fn().mockReturnValue({
                where: jest.fn().mockImplementation(() => Promise.resolve(dummyUsers)),
              }),
              where: jest.fn().mockImplementation(() => ({
                limit: jest.fn().mockResolvedValue([]),
              })),
            }),
            where: jest.fn().mockImplementation(() => ({
              limit: jest.fn().mockResolvedValue([]),
            })),
          }),
        }),
        insert: jest.fn().mockReturnValue({
          values: jest.fn().mockResolvedValue([{ insertId: 99 }]),
        }),
        update: jest.fn().mockReturnValue({
          set: jest.fn().mockReturnValue({
            where: jest.fn().mockResolvedValue([]),
          }),
        }),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        {
          provide: DatabaseService,
          useValue: mockDbService,
        },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
  });

  describe('isLowerRole helper', () => {
    it('should identify admin, boss, and super_admin as higher roles (not lower roles)', () => {
      expect(isLowerRole('super_admin')).toBe(false);
      expect(isLowerRole('boss')).toBe(false);
      expect(isLowerRole('admin')).toBe(false);
    });

    it('should identify operational roles as lower roles', () => {
      expect(isLowerRole('store')).toBe(true);
      expect(isLowerRole('purchase')).toBe(true);
      expect(isLowerRole('sitemgr')).toBe(true);
      expect(isLowerRole('sales_head')).toBe(true);
      expect(isLowerRole('sales_exec')).toBe(true);
      expect(isLowerRole('custom_assistant')).toBe(true);
    });
  });

  describe('isAdminAssignableRole helper', () => {
    it('allows Admin to assign all operational staff and engineering roles', () => {
      expect(isAdminAssignableRole('sales_head')).toBe(true);
      expect(isAdminAssignableRole('sales_exec')).toBe(true);
      expect(isAdminAssignableRole('presales')).toBe(true);
      expect(isAdminAssignableRole('store')).toBe(true);
      expect(isAdminAssignableRole('purchase')).toBe(true);
      expect(isAdminAssignableRole('sitemgr')).toBe(true);
      expect(isAdminAssignableRole('site_engineer')).toBe(true);
      expect(isAdminAssignableRole('employee')).toBe(true);
    });

    it('blocks privileged administrator roles from tenant admin assignment', () => {
      expect(isAdminAssignableRole('super_admin')).toBe(false);
      expect(isAdminAssignableRole('boss')).toBe(false);
      expect(isAdminAssignableRole('admin')).toBe(false);
      expect(isAdminAssignableRole('')).toBe(false);
    });
  });

  describe('findAll()', () => {
    it('Super Admin sees all users across all tenants with tenant information', async () => {
      const results = await service.findAll(superAdminCaller, {});
      expect(results.length).toBe(6);
      expect(results.some((u) => u.tenant?.slug === 'kings')).toBe(true);
      expect(results.some((u) => u.tenant?.slug === 'skyline')).toBe(true);
      expect(results.some((u) => u.role.code === 'super_admin')).toBe(true);
      expect(results.some((u) => u.role.code === 'admin')).toBe(true);
    });

    it('Admin sees only his tenant users AND only lower roles (no super_admin, no boss, no other admins)', async () => {
      const results = await service.findAll(adminCaller, {});
      expect(results.length).toBe(2);
      expect(results.map((u) => u.username)).toEqual(['store', 'saleshead']);
      expect(results.every((u) => u.tenant?.id === adminCaller.tenantId)).toBe(true);
      expect(results.every((u) => isLowerRole(u.role.code))).toBe(true);
    });

    it('Super Admin can filter users by tenantId', async () => {
      const results = await service.findAll(superAdminCaller, { tenantId: 2 });
      expect(results.length).toBe(1);
      expect(results[0].username).toBe('store_tenant2');
      expect(results[0].tenant?.slug).toBe('skyline');
    });
  });

  describe('create() RBAC constraints', () => {
    it('prevents Admin from creating an Admin role user', async () => {
      mockDbService.db.select = jest.fn().mockReturnValue({
        from: jest.fn().mockReturnValue({
          where: jest.fn().mockReturnValue({
            limit: jest.fn().mockResolvedValue([
              { id: 3, code: 'admin', name: 'Administrator' },
            ]),
          }),
        }),
      });

      await expect(
        service.create(adminCaller, {
          username: 'newadmin',
          fullName: 'New Admin',
          email: 'newadmin@kings.in',
          roleId: 3,
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('allows Admin to create operational staff roles (e.g. sitemgr) and blocks boss escalation', async () => {
      mockDbService.db.delete = jest.fn().mockReturnValue({
        where: jest.fn().mockResolvedValue([]),
      });

      mockDbService.db.select = jest.fn().mockReturnValue({
        from: jest.fn().mockReturnValue({
          where: jest.fn().mockReturnValue({
            limit: jest.fn().mockResolvedValue([
              { id: 2, code: 'boss', name: 'Boss / Owner' },
            ]),
          }),
        }),
      });

      await expect(
        service.create(adminCaller, {
          username: 'newboss',
          fullName: 'New Boss',
          email: 'newboss@kings.in',
          roleId: 2,
        }),
      ).rejects.toThrow(ForbiddenException);

      let callCount = 0;
      mockDbService.db.select = jest.fn().mockImplementation(() => ({
        from: jest.fn().mockReturnValue({
          where: jest.fn().mockReturnValue({
            limit: jest.fn().mockImplementation(() => {
              callCount++;
              if (callCount === 1) {
                return Promise.resolve([{ id: 6, code: 'sitemgr', name: 'Site Manager' }]);
              }
              return Promise.resolve([]);
            }),
          }),
        }),
      }));

      const created = await service.create(adminCaller, {
        username: 'site_ramesh',
        fullName: 'Ramesh Patil',
        email: 'ramesh@kings.in',
        roleId: 6,
      });

      expect(created.username).toBe('site_ramesh');
      expect(created.role.code).toBe('sitemgr');
    });

    it('allows Admin to create a sales role user', async () => {
      let callCount = 0;
      mockDbService.db.select = jest.fn().mockImplementation(() => ({
        from: jest.fn().mockReturnValue({
          where: jest.fn().mockReturnValue({
            limit: jest.fn().mockImplementation(() => {
              callCount++;
              if (callCount === 1) {
                // Role check: returns role 'sales_exec'
                return Promise.resolve([{ id: 4, code: 'sales_exec', name: 'Sales Executive' }]);
              }
              // Duplicate user check: returns empty []
              return Promise.resolve([]);
            }),
          }),
        }),
      }));

      const result = await service.create(adminCaller, {
        username: 'newsales',
        fullName: 'New Sales Executive',
        email: 'newsales@kings.in',
        roleId: 4,
      });

      expect(result.username).toBe('newsales');
      expect(result.role.code).toBe('sales_exec');
    });
  });

  describe('delete() RBAC constraints', () => {
    it('prevents Admin from deleting another Admin account', async () => {
      mockDbService.db.select = jest.fn().mockReturnValue({
        from: jest.fn().mockReturnValue({
          innerJoin: jest.fn().mockReturnValue({
            where: jest.fn().mockReturnValue({
              limit: jest.fn().mockResolvedValue([
                {
                  user: { id: 30, tenantId: 1, username: 'admin2' },
                  role: { id: 3, code: 'admin', name: 'Admin' },
                },
              ]),
            }),
          }),
        }),
      });

      await expect(service.delete(adminCaller, 30)).rejects.toThrow(ForbiddenException);
    });

    it('prevents user from deleting their own account', async () => {
      await expect(service.delete(adminCaller, adminCaller.id)).rejects.toThrow(BadRequestException);
    });

    it('allows Admin to delete a lower role user in his tenant', async () => {
      mockDbService.db.select = jest.fn().mockReturnValue({
        from: jest.fn().mockReturnValue({
          innerJoin: jest.fn().mockReturnValue({
            where: jest.fn().mockReturnValue({
              limit: jest.fn().mockResolvedValue([
                {
                  user: { id: 4, tenantId: 1, username: 'store' },
                  role: { id: 4, code: 'store', name: 'Store Keeper' },
                },
              ]),
            }),
          }),
        }),
      });

      const res = await service.delete(adminCaller, 4);
      expect(res.success).toBe(true);
    });
  });
});
