'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Users,
  Search,
  Car,
  Calendar,
  Phone,
  Mail,
  ChevronRight,
  ShieldAlert,
  ShieldCheck,
  MapPin,
} from 'lucide-react';
import type { AdminCustomerDetail, AdminCustomerRow } from '@autowra/shared-types';
import { api, formatInrMinor, getErrorMessage } from '../../lib/api';
import { AdminGuard } from '../../components/admin-guard';
import { Header } from '../../components/header';
import { ModalDialog } from '../../components/modal-dialog';

export default function CustomersPage() {
  const [customers, setCustomers] = useState<AdminCustomerRow[]>([]);
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<AdminCustomerDetail | null>(null);
  const [togglingStatus, setTogglingStatus] = useState(false);

  const loadCustomers = useCallback(async (search: string) => {
    const res = await api.adminListCustomers({ page: 1, pageSize: 100, search: search || undefined });
    return res.items;
  }, []);

  useEffect(() => {
    let active = true;
    void loadCustomers(searchQuery)
      .then((items) => {
        if (!active) return;
        setCustomers(items);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(getErrorMessage(err, 'Failed to fetch customer directory.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [searchQuery, loadCustomers]);

  const handleRefresh = async () => {
    setLoading(true);
    try {
      setCustomers(await loadCustomers(searchQuery));
      setError(null);
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to refresh customers.'));
    } finally {
      setLoading(false);
    }
  };

  const openCustomerDetail = async (row: AdminCustomerRow) => {
    setDetailOpen(true);
    setDetailLoading(true);
    setSelectedCustomer(null);
    try {
      const detail = await api.adminGetCustomer(row.id);
      setSelectedCustomer(detail);
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to load customer profile details.'));
      setDetailOpen(false);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleToggleAccountStatus = async () => {
    if (!selectedCustomer) return;
    setTogglingStatus(true);
    try {
      const updated = await api.adminUpdateCustomerStatus(selectedCustomer.id, {
        isActive: !selectedCustomer.isActive,
      });
      setSelectedCustomer(updated);
      setCustomers((prev) =>
        prev.map((c) => (c.id === updated.id ? { ...c, isActive: updated.isActive } : c)),
      );
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to update customer account status.'));
    } finally {
      setTogglingStatus(false);
    }
  };

  return (
    <AdminGuard>
      <Header
        title="Customer Directory"
        description="Registered vehicle owners, saved garages, booking history & account controls"
        onRefresh={() => void handleRefresh()}
      />

      <main className="flex-1 overflow-y-auto p-8">
        <div className="max-w-7xl mx-auto space-y-6">
          {error ? (
            <div role="alert" className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm">
              {error}
            </div>
          ) : null}

          <div className="flex flex-col sm:flex-row gap-4 items-center justify-between bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
            <search className="w-full max-w-lg">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setLoading(true);
                  setSearchQuery(searchInput.trim());
                }}
                className="flex items-center gap-2"
              >
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    aria-label="Search customers by name, phone or email"
                    placeholder="Search customer name, phone or email..."
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#1668BE] hover:bg-blue-700 text-white text-xs font-semibold transition"
                >
                  Search
                </button>
              </form>
            </search>

            <div className="text-xs text-slate-500 font-medium">
              Showing <span className="font-bold text-slate-900">{customers.length}</span> customer account(s)
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div tabIndex={0} role="region" aria-label="Registered customers table" className="overflow-x-auto max-h-[600px]">
              <table className="w-full text-left border-collapse">
                <caption className="sr-only">Registered customer profiles</caption>
                <thead className="sticky top-0 z-10 bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-500 uppercase tracking-wider">
                  <tr>
                    <th scope="col" className="px-6 py-4">Customer</th>
                    <th scope="col" className="px-6 py-4">Contact</th>
                    <th scope="col" className="px-6 py-4">Vehicles</th>
                    <th scope="col" className="px-6 py-4">Bookings & Spend</th>
                    <th scope="col" className="px-6 py-4">Status</th>
                    <th scope="col" className="px-6 py-4 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {loading ? (
                    <tr>
                      <td colSpan={6} className="px-6 py-12 text-center text-slate-400">
                        Loading customer directory...
                      </td>
                    </tr>
                  ) : customers.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-6 py-12 text-center text-slate-400">
                        No customers match your filter.
                      </td>
                    </tr>
                  ) : (
                    customers.map((customer) => (
                      <tr key={customer.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-full bg-blue-100 text-blue-700 font-bold flex items-center justify-center shrink-0">
                              {(customer.name || 'G').charAt(0).toUpperCase()}
                            </div>
                            <div>
                              <div className="font-bold text-slate-900">{customer.name || 'Unnamed Customer'}</div>
                              <div className="text-xs text-slate-400 flex items-center gap-1 mt-0.5">
                                <Calendar className="w-3 h-3" />
                                Joined {new Date(customer.createdAt).toLocaleDateString('en-IN')}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="text-slate-700 font-medium flex items-center gap-1.5 text-xs">
                            <Phone className="w-3.5 h-3.5 text-slate-400" />
                            {customer.phone}
                          </div>
                          {customer.email ? (
                            <div className="text-slate-400 text-xs flex items-center gap-1.5 mt-0.5">
                              <Mail className="w-3.5 h-3.5 text-slate-400" />
                              {customer.email}
                            </div>
                          ) : null}
                        </td>
                        <td className="px-6 py-4 text-xs text-slate-600 font-semibold">
                          <span className="inline-flex items-center gap-1.5 bg-slate-100 px-2.5 py-1 rounded-md">
                            <Car className="w-3.5 h-3.5 text-blue-600" />
                            {customer.vehicles} vehicle{customer.vehicles === 1 ? '' : 's'}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <div className="font-bold text-slate-900">
                            {customer.bookingCount} bookings • {formatInrMinor(customer.lifetimeSpendMinor)}
                          </div>
                          <div className="text-xs text-slate-400">
                            {customer.lastBookingAt
                              ? `Last wash: ${new Date(customer.lastBookingAt).toLocaleDateString('en-IN')}`
                              : 'No bookings yet'}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                              customer.isActive
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-red-50 text-red-700 border-red-200'
                            }`}
                          >
                            {customer.isActive ? 'ACTIVE' : 'SUSPENDED'}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <button
                            type="button"
                            onClick={() => void openCustomerDetail(customer)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold transition"
                          >
                            Inspect
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </main>

      <ModalDialog
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
        title={selectedCustomer ? selectedCustomer.name || selectedCustomer.phone : 'Customer Profile'}
        subtitle={selectedCustomer ? `${selectedCustomer.phone} • ${selectedCustomer.email ?? 'No email added'}` : undefined}
        maxWidthClass="max-w-2xl"
      >
        {detailLoading || !selectedCustomer ? (
          <div className="py-12 text-center text-sm text-slate-500">Loading customer profile...</div>
        ) : (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200">
              <div className="grid grid-cols-3 gap-6 text-xs">
                <div>
                  <span className="text-slate-400 block uppercase font-semibold">Bookings</span>
                  <span className="text-base font-bold text-slate-900">{selectedCustomer.bookingCount}</span>
                </div>
                <div>
                  <span className="text-slate-400 block uppercase font-semibold">Lifetime Spend</span>
                  <span className="text-base font-bold text-slate-900">
                    {formatInrMinor(selectedCustomer.lifetimeSpendMinor)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block uppercase font-semibold">Account</span>
                  <span
                    className={`text-sm font-bold ${
                      selectedCustomer.isActive ? 'text-emerald-700' : 'text-red-600'
                    }`}
                  >
                    {selectedCustomer.isActive ? 'Active' : 'Suspended'}
                  </span>
                </div>
              </div>

              <button
                type="button"
                disabled={togglingStatus}
                onClick={() => void handleToggleAccountStatus()}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border transition ${
                  selectedCustomer.isActive
                    ? 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100'
                    : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                }`}
              >
                {selectedCustomer.isActive ? (
                  <>
                    <ShieldAlert className="w-3.5 h-3.5" />
                    <span>{togglingStatus ? 'Updating...' : 'Suspend Account'}</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>{togglingStatus ? 'Updating...' : 'Reactivate Account'}</span>
                  </>
                )}
              </button>
            </div>

            <div>
              <h2 className="text-xs font-bold uppercase text-slate-500 mb-2 flex items-center gap-1.5">
                <Car className="w-3.5 h-3.5" />
                Garage Vehicles ({selectedCustomer.vehiclesList.length})
              </h2>
              {selectedCustomer.vehiclesList.length === 0 ? (
                <p className="text-xs text-slate-400">No vehicles registered.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {selectedCustomer.vehiclesList.map((v) => (
                    <div key={v.id} className="p-3 border border-slate-200 rounded-xl bg-white flex justify-between">
                      <div>
                        <p className="font-bold text-xs text-slate-900">
                          {v.make} {v.model}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {v.type} • {v.size} {v.registrationNumber ? `• ${v.registrationNumber}` : ''}
                        </p>
                      </div>
                      {v.isDefault ? (
                        <span className="h-fit text-[10px] font-bold bg-blue-100 text-blue-700 px-2 py-0.5 rounded">
                          DEFAULT
                        </span>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h2 className="text-xs font-bold uppercase text-slate-500 mb-2 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5" />
                Saved Addresses ({selectedCustomer.addresses.length})
              </h2>
              {selectedCustomer.addresses.length === 0 ? (
                <p className="text-xs text-slate-400">No addresses saved.</p>
              ) : (
                <div className="space-y-2">
                  {selectedCustomer.addresses.map((addr) => (
                    <div key={addr.id} className="p-3 border border-slate-200 rounded-xl text-xs bg-white">
                      <span className="font-bold text-slate-800">{addr.label}</span> — {addr.line1}, {addr.city}{' '}
                      {addr.postalCode}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h2 className="text-xs font-bold uppercase text-slate-500 mb-2 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" />
                Recent Bookings ({selectedCustomer.recentBookings.length})
              </h2>
              {selectedCustomer.recentBookings.length === 0 ? (
                <p className="text-xs text-slate-400">No bookings placed yet.</p>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                  {selectedCustomer.recentBookings.slice(0, 6).map((b) => (
                    <div key={b.id} className="px-3.5 py-2.5 flex items-center justify-between text-xs bg-white">
                      <div>
                        <span className="font-mono font-bold text-blue-700">{b.reference}</span>
                        <span className="text-slate-600 ml-2">{b.serviceNames.join(', ')}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-semibold text-slate-900">{formatInrMinor(b.totalMinor)}</span>
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium">
                          {b.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </ModalDialog>
    </AdminGuard>
  );
}
