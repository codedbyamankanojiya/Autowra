import { create } from 'zustand';
import {
  Vehicle,
  Service,
  ServiceAddon,
  Address,
  AvailabilitySlot,
  PriceQuoteResponse,
} from '@autowra/shared-types';

interface BookingCartState {
  vehicle: Vehicle | null;
  service: Service | null;
  addons: ServiceAddon[];
  address: Address | null;
  slot: AvailabilitySlot | null;
  bookingDate: string;
  couponCode: string | null;
  quote: PriceQuoteResponse | null;

  setVehicle: (v: Vehicle | null) => void;
  setService: (s: Service | null) => void;
  toggleAddon: (addon: ServiceAddon) => void;
  setAddress: (a: Address | null) => void;
  setSlot: (slot: AvailabilitySlot | null, date: string) => void;
  setCouponCode: (code: string | null) => void;
  setQuote: (q: PriceQuoteResponse | null) => void;
  reset: () => void;
}

export const useBookingCart = create<BookingCartState>((set) => ({
  vehicle: null,
  service: null,
  addons: [],
  address: null,
  slot: null,
  bookingDate: '',
  couponCode: null,
  quote: null,

  setVehicle: (vehicle) => set({ vehicle, service: null, addons: [], quote: null }),
  setService: (service) => set({ service, addons: [], quote: null }),
  toggleAddon: (addon) =>
    set((state) => {
      const exists = state.addons.some((a) => a.id === addon.id);
      return {
        addons: exists
          ? state.addons.filter((a) => a.id !== addon.id)
          : [...state.addons, addon],
        quote: null,
      };
    }),
  setAddress: (address) => set({ address }),
  setSlot: (slot, bookingDate) => set({ slot, bookingDate }),
  setCouponCode: (couponCode) => set({ couponCode, quote: null }),
  setQuote: (quote) => set({ quote }),
  reset: () =>
    set({
      vehicle: null,
      service: null,
      addons: [],
      address: null,
      slot: null,
      bookingDate: '',
      couponCode: null,
      quote: null,
    }),
}));
