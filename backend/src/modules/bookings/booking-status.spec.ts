import { BookingStatus } from '@autowra/shared-types';
import { assertTransition } from './booking-status';

describe('Booking Transitions', () => {
  it('allows valid forward transitions', () => {
    expect(() => assertTransition(BookingStatus.CONFIRMED, BookingStatus.ASSIGNED)).not.toThrow();
    expect(() => assertTransition(BookingStatus.ASSIGNED, BookingStatus.PARTNER_ACCEPTED)).not.toThrow();
    expect(() => assertTransition(BookingStatus.PARTNER_ACCEPTED, BookingStatus.TRAVELLING)).not.toThrow();
    expect(() => assertTransition(BookingStatus.TRAVELLING, BookingStatus.ARRIVED)).not.toThrow();
    expect(() => assertTransition(BookingStatus.ARRIVED, BookingStatus.IN_PROGRESS)).not.toThrow();
    expect(() => assertTransition(BookingStatus.IN_PROGRESS, BookingStatus.COMPLETED)).not.toThrow();
  });

  it('allows cancellation from pre-service states', () => {
    expect(() => assertTransition(BookingStatus.PENDING_PAYMENT, BookingStatus.CANCELLED)).not.toThrow();
    expect(() => assertTransition(BookingStatus.CONFIRMED, BookingStatus.CANCELLED)).not.toThrow();
    expect(() => assertTransition(BookingStatus.ASSIGNED, BookingStatus.CANCELLED)).not.toThrow();
    expect(() => assertTransition(BookingStatus.PARTNER_ACCEPTED, BookingStatus.CANCELLED)).not.toThrow();
  });

  it('rejects invalid or backwards jumps', () => {
    expect(() => assertTransition(BookingStatus.PENDING_PAYMENT, BookingStatus.COMPLETED)).toThrow();
    expect(() => assertTransition(BookingStatus.COMPLETED, BookingStatus.IN_PROGRESS)).toThrow();
    expect(() => assertTransition(BookingStatus.CANCELLED, BookingStatus.CONFIRMED)).toThrow();
  });
});

