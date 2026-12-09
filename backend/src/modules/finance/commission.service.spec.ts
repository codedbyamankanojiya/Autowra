import type { AppConfigService } from '../../config/configuration';
import type { PrismaService } from '../../prisma/prisma.service';
import { CommissionService } from './commission.service';

describe('CommissionService', () => {
  it('resolves specific partner rule over global rule', async () => {
    const mockPrisma = {
      commissionRule: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'rule-global',
            scope: 'GLOBAL',
            serviceId: null,
            serviceAreaId: null,
            partnerId: null,
            percent: 20,
            flatMinor: 0,
            priority: 0,
            createdAt: new Date('2026-01-01'),
          },
          {
            id: 'rule-partner',
            scope: 'PARTNER',
            serviceId: null,
            serviceAreaId: null,
            partnerId: 'partner-123',
            percent: 15, // special discounted commission
            flatMinor: 0,
            priority: 0,
            createdAt: new Date('2026-01-02'),
          },
        ]),
      },
    };

    const mockConfig = {
      business: { platformCommissionPercent: 20 },
    };

    const service = new CommissionService(
      mockPrisma as unknown as PrismaService,
      mockConfig as unknown as AppConfigService,
    );
    const result = await service.resolve({ partnerId: 'partner-123' });

    expect(result.ruleId).toBe('rule-partner');
    expect(result.scope).toBe('PARTNER');
    expect(result.percent).toBe(15);
  });

  it('falls back to global default when no rule matches', async () => {
    const mockPrisma = {
      commissionRule: {
        findMany: jest.fn().mockResolvedValue([]),
      },
    };

    const mockConfig = {
      business: { platformCommissionPercent: 20 },
    };

    const service = new CommissionService(
      mockPrisma as unknown as PrismaService,
      mockConfig as unknown as AppConfigService,
    );
    const result = await service.resolve({ partnerId: 'unknown-partner' });

    expect(result.ruleId).toBeNull();
    expect(result.scope).toBe('GLOBAL');
    expect(result.percent).toBe(20);
  });
});

