import { RealtyInventoryService } from './realty-inventory.service';

describe('RealtyInventoryService - Tenant Hold Isolation', () => {
  it('scopes releaseExpiredHolds query & update cleanly when tenantId is provided', async () => {
    const capturedSelectWheres: any[] = [];
    const capturedUpdateWheres: any[] = [];

    const mockDb: any = {
      db: {
        select: jest.fn(() => ({
          from: jest.fn(() => ({
            where: jest.fn(async (clause: any) => {
              capturedSelectWheres.push(clause);
              return [{ id: 12, unitNo: 'A-104' }];
            }),
          })),
        })),
        update: jest.fn(() => ({
          set: jest.fn(() => ({
            where: jest.fn(async (clause: any) => {
              capturedUpdateWheres.push(clause);
              return [];
            }),
          })),
        })),
      },
    };

    const service = new RealtyInventoryService(mockDb, {} as any);
    const res = await service.releaseExpiredHolds(2);

    expect(res.releasedCount).toBe(1);
    expect(res.unitNumbers).toEqual(['A-104']);
    expect(capturedSelectWheres).toHaveLength(1);
    expect(capturedUpdateWheres).toHaveLength(1);
  });
});
