import type { Coupon } from '@autowra/shared-types';
import type { PrismaService } from '../../prisma/prisma.service';
import { CouponsService } from './coupons.service';

describe('CouponsService', () => {
  const service = new CouponsService({} as unknown as PrismaService);

  it('computes flat coupon discount directly in minor units (paise)', () => {
    const flatCoupon = {
      id: 'c1',
      code: 'WELCOME150',
      title: '₹150 off',
      description: 'Flat discount',
      type: 'FLAT',
      value: 15000,
      maxDiscountMinor: null,
      minOrderMinor: 49900,
      appliesToVehicleType: null,
      firstBookingOnly: true,
      isActive: true,
      startsAt: new Date().toISOString(),
      endsAt: null,
      usageLimitTotal: null,
      usageLimitPerCustomer: 1,
      usedCount: 0,
    } as Coupon;

    expect(service.computeDiscount(flatCoupon, 59900)).toBe(15000);
    expect(service.computeDiscount(flatCoupon, 10000)).toBe(10000);
  });

  it('caps percentage coupon discount at maxDiscountMinor', () => {
    const pctCoupon = {
      id: 'c2',
      code: 'SHINE20',
      title: '20% off',
      description: 'Percentage discount',
      type: 'PERCENTAGE',
      value: 20,
      maxDiscountMinor: 30000,
      minOrderMinor: 89900,
      appliesToVehicleType: null,
      firstBookingOnly: false,
      isActive: true,
      startsAt: new Date().toISOString(),
      endsAt: null,
      usageLimitTotal: 1000,
      usageLimitPerCustomer: 3,
      usedCount: 0,
    } as Coupon;

    expect(service.computeDiscount(pctCoupon, 100000)).toBe(20000);
    expect(service.computeDiscount(pctCoupon, 250000)).toBe(30000);
  });
});
