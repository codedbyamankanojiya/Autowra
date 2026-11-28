import type { BusinessSettings } from '@autowra/shared-types';
import { calculatePrice } from './price-calculator';

describe('PriceCalculator', () => {
  const defaultSettings: BusinessSettings = {
    currency: 'INR',
    taxPercent: 18,
    platformCommissionPercent: 20,
    platformFeeMinor: 4900,
    visitFeeMinor: 0,
    cancellationWindowHours: 4,
    cancellationFeePercent: 20,
    rescheduleWindowHours: 2,
    maxReschedulesPerBooking: 2,
    assignmentOfferTtlSeconds: 120,
    maxConcurrentPartnerJobs: 2,
    supportPhone: '+919999999999',
    supportEmail: 'support@autowra.example',
  };

  const sampleService = {
    id: 'srv-1',
    name: 'Foam Wash & Vacuum',
    basePriceMinor: 49900, // 499 INR
    taxPercent: 18,
    eligibleVehicleSizes: ['HATCHBACK', 'SEDAN', 'SUV'],
  };

  it('calculates price for standard car without addons or discounts', () => {
    const result = calculatePrice({
      service: sampleService,
      vehicleSize: 'HATCHBACK',
      sizePriceMinor: 49900,
      addons: [],
      settings: defaultSettings,
    });

    expect(result.baseAmountMinor).toBe(49900);
    expect(result.sizeAdjustmentMinor).toBe(0);
    expect(result.subtotalMinor).toBe(49900);
    expect(result.taxPercent).toBe(18);
    expect(result.taxAmountMinor).toBe(Math.round(49900 * 0.18));
    expect(result.platformFeeMinor).toBe(4900);
    expect(result.totalMinor).toBe(49900 + result.taxAmountMinor + 4900);
  });

  it('calculates price with vehicle size adjustment and addons', () => {
    const result = calculatePrice({
      service: sampleService,
      vehicleSize: 'SUV',
      sizePriceMinor: 69900, // +200 INR for SUV
      addons: [
        { id: 'add-1', name: 'Interior Sanitization', priceMinor: 19900 },
        { id: 'add-2', name: 'Rain Repellent', priceMinor: 9900 },
      ],
      settings: defaultSettings,
    });

    expect(result.sizeAdjustmentMinor).toBe(20000);
    expect(result.addonsAmountMinor).toBe(29800);
    expect(result.subtotalMinor).toBe(49900 + 20000 + 29800); // 99700
  });

  it('applies coupon discount capped at subtotal', () => {
    const result = calculatePrice({
      service: sampleService,
      vehicleSize: 'SEDAN',
      sizePriceMinor: 54900,
      addons: [],
      settings: defaultSettings,
      discountMinor: 10000, // 100 INR off
      couponCode: 'SAVE100',
    });

    expect(result.discountMinor).toBe(10000);
    expect(result.taxableAmountMinor).toBe(54900 - 10000);
    expect(result.couponCode).toBe('SAVE100');
  });

  it('handles 100% discount cleanly without fees', () => {
    const result = calculatePrice({
      service: sampleService,
      vehicleSize: 'HATCHBACK',
      sizePriceMinor: 49900,
      addons: [],
      settings: defaultSettings,
      subscriptionCoverageMinor: 49900,
    });

    expect(result.taxableAmountMinor).toBe(0);
    expect(result.taxAmountMinor).toBe(0);
    expect(result.platformFeeMinor).toBe(0);
    expect(result.visitFeeMinor).toBe(0);
    expect(result.totalMinor).toBe(0);
  });
});

