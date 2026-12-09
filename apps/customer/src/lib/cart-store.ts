import { create } from 'zustand';
import type {
  Address,
  AvailabilitySlot,
  PriceQuoteResponse,
  Service,
  ServiceAddon,
  Vehicle,
} from '@autowra/shared-types';

interface BookingCartState {
  vehicle: Vehicle | null;
  service: Service | null;
  addons: ServiceAddon[];
  address: Address | null;
  slot: AvailabilitySlot | null;
  bookingDate: string;
  couponCode: string | null;
  subscriptionId: string | null;
  notes: string;
  quote: PriceQuoteResponse | null;

  setVehicle: (v: Vehicle | null) => void;
  setService: (s: Service | null) => void;
  toggleAddon: (addon: ServiceAddon) => void;
  setAddress: (a: Address | null) => void;
  setSlot: (slot: AvailabilitySlot | null, date: string) => void;
  setCouponCode: (code: string | null) => void;
  setSubscriptionId: (id: string | null) => void;
  setNotes: (notes: string) => void;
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
  subscriptionId: null,
  notes: '',
  quote: null,

  setVehicle: (vehicle) =>
    set({ vehicle, service: null, addons: [], subscriptionId: null, quote: null }),
  setService: (service) =>
    set({ service, addons: [], subscriptionId: null, quote: null }),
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
  setAddress: (address) => set({ address, slot: null, quote: null }),
  setSlot: (slot, bookingDate) => set({ slot, bookingDate }),
  setCouponCode: (couponCode) => set({ couponCode, quote: null }),
  setSubscriptionId: (subscriptionId) => set({ subscriptionId, quote: null }),
  setNotes: (notes) => set({ notes }),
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
      subscriptionId: null,
      notes: '',
      quote: null,
    }),
}));
