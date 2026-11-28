'use client';

import React, { useEffect, useState } from 'react';
import {
  Search,
  Filter,
  Download,
  UserCheck,
  Ban,
  Eye,
  CheckCircle,
  X,
  AlertCircle,
  Clock,
} from 'lucide-react';
import type { AdminBookingRow, BookingStatus, PartnerProfile } from '@autowra/shared-types';
import { formatMinorUnits } from '@autowra/shared-types';
import { api } from '../../lib/api';
import { AdminGuard } from '../../components/admin-guard';
import { Header } from '../../components/header';

export default function BookingsPage() {
  const [bookings, setBookings] = useState<AdminBookingRow[]>([]);
  const [partners, setPartners] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [unassignedOnly, setUnassignedOnly] = useState(false);

  // Modals state
  const [assigningBooking, setAssigningBooking] = useState<AdminBookingRow | null>(null);
  const [selectedPartnerId, setSelectedPartnerId] = useState<string>('');
  const [autoAssign, setAutoAssign] = useState(true);
  const [assignSubmitting, setAssignSubmitting] = useState(false);

  const [cancellingBooking, setCancellingBooking] = useState<AdminBookingRow | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [refundAmount, setRefundAmount] = useState<number>(0);
  const [cancelSubmitting, setCancelSubmitting] = useState(false);

  const fetchBookings = async () => {
    setLoading(true);
    try {
      const query: any = { pageSize: 50 };
      if (search.trim()) query.search = search.trim();
      if (statusFilter) query.status = statusFilter;
      if (unassignedOnly) query.unassignedOnly = true;

      const [res, partnersRes] = await Promise.all([
        api.adminListBookings(query),
        api.adminListPartners({ status: 'APPROVED' }),
      ]);
      setBookings(res.items || []);
      setPartners(partnersRes.items || []);
    } catch (err) {
      console.error('Failed to load bookings:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBookings();
  }, [statusFilter, unassignedOnly]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    fetchBookings();
  };

  const handleExportCsv = async () => {
    try {
      const csv = await api.adminExportBookingsCsv({
        status: statusFilter ? (statusFilter as BookingStatus) : undefined,
        unassignedOnly,
      });
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute('download', `bookings_export_${new Date().toISOString().slice(0, 10)}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      alert('Failed to export CSV: ' + String(err));
    }
  };

  const submitAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assigningBooking) return;
    setAssignSubmitting(true);
    try {
      await api.adminAssignBooking(assigningBooking.id, {
        autoAssign,
        partnerId: autoAssign ? undefined : selectedPartnerId,
      });
      setAssigningBooking(null);
      fetchBookings();
    } catch (err: any) {
      alert('Assignment failed: ' + (err?.message || String(err)));
    } finally {
      setAssignSubmitting(false);
    }
  };

  const submitCancellation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancellingBooking) return;
    setCancelSubmitting(true);
    try {
      await api.adminCancelBooking(cancellingBooking.id, {
        reason: cancelReason,
        refundAmountMinor: refundAmount > 0 ? refundAmount : undefined,
      });
      setCancellingBooking(null);
      fetchBookings();
    } catch (err: any) {
      alert('Cancellation failed: ' + (err?.message || String(err)));
    } finally {
      setCancelSubmitting(false);
    }
  };

  return (
    <AdminGuard>
      <Header
        title="Bookings Management"
        description="Monitor, assign service partners, and handle cancellations"
        onRefresh={fetchBookings}
        actions={
          <button
            onClick={handleExportCsv}
            className="flex items-center gap-2 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 font-medium px-3.5 py-1.5 rounded-lg text-xs transition shadow-2xs"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        }
      />

      <main className="flex-1 p-8 space-y-6 max-w-7xl">
        {/* Filters and Search Bar */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-4 shadow-xs">
          <form onSubmit={handleSearch} className="flex-1 min-w-[280px] max-w-md relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search reference, customer name, or phone..."
              className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-9 pr-3.5 py-2 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-blue-500 focus:bg-white transition"
            />
          </form>

          <div className="flex items-center gap-3">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 focus:outline-none focus:border-blue-500 transition"
            >
              <option value="">All Statuses</option>
              <option value="CONFIRMED">CONFIRMED</option>
              <option value="ASSIGNED">ASSIGNED</option>
              <option value="PARTNER_ACCEPTED">PARTNER_ACCEPTED</option>
              <option value="TRAVELLING">TRAVELLING</option>
              <option value="ARRIVED">ARRIVED</option>
              <option value="IN_PROGRESS">IN_PROGRESS</option>
              <option value="COMPLETED">COMPLETED</option>
              <option value="CANCELLED">CANCELLED</option>
            </select>

            <label className="flex items-center gap-2 text-xs text-slate-600 font-medium cursor-pointer select-none">
              <input
                type="checkbox"
                checked={unassignedOnly}
                onChange={(e) => setUnassignedOnly(e.target.checked)}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <span>Unassigned Only</span>
            </label>
          </div>
        </div>

        {/* Bookings Table */}
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider">
                  <th className="p-3.5 pl-5">Reference</th>
                  <th className="p-3.5">Customer</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5">Payment</th>
                  <th className="p-3.5">Scheduled Date & Time</th>
                  <th className="p-3.5">Assigned Partner</th>
                  <th className="p-3.5 text-right">Total</th>
                  <th className="p-3.5 pr-5 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="p-12 text-center text-slate-400">
                      <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                      Loading bookings...
                    </td>
                  </tr>
                ) : bookings.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-12 text-center text-slate-400">
                      No matching bookings found.
                    </td>
                  </tr>
                ) : (
                  bookings.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50/70 transition">
                      <td className="p-3.5 pl-5 font-mono font-medium text-slate-900">
                        {b.reference}
                      </td>
                      <td className="p-3.5">
                        <div className="font-medium text-slate-900">{b.customerName ?? 'Customer'}</div>
                        <div className="text-[11px] text-slate-400 font-mono">{b.customerPhone}</div>
                      </td>
                      <td className="p-3.5">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                            b.status === 'COMPLETED'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : b.status === 'CANCELLED'
                                ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                : b.status === 'IN_PROGRESS' || b.status === 'TRAVELLING'
                                  ? 'bg-blue-50 text-blue-700 border border-blue-200'
                                  : 'bg-amber-50 text-amber-700 border border-amber-200'
                          }`}
                        >
                          {b.status}
                        </span>
                      </td>
                      <td className="p-3.5">
                        <span
                          className={`text-[11px] font-mono font-semibold ${
                            b.paymentStatus === 'PAID' ? 'text-emerald-600' : 'text-slate-500'
                          }`}
                        >
                          {b.paymentStatus}
                        </span>
                      </td>
                      <td className="p-3.5 text-slate-600">
                        {new Date(b.scheduledStart).toLocaleString('en-IN', {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                      <td className="p-3.5">
                        {b.partnerName ? (
                          <span className="font-medium text-slate-800">{b.partnerName}</span>
                        ) : (
                          <span className="text-amber-600 italic">None</span>
                        )}
                      </td>
                      <td className="p-3.5 text-right font-semibold text-slate-900 font-mono">
                        {formatMinorUnits(b.totalMinor, b.currency)}
                      </td>
                      <td className="p-3.5 pr-5 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          {b.status !== 'COMPLETED' && b.status !== 'CANCELLED' && (
                            <>
                              <button
                                onClick={() => {
                                  setAssigningBooking(b);
                                  setAutoAssign(true);
                                }}
                                title="Assign Partner"
                                className="p-1.5 rounded-md hover:bg-blue-50 text-blue-600 transition"
                              >
                                <UserCheck className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => {
                                  setCancellingBooking(b);
                                  setCancelReason('');
                                  setRefundAmount(b.totalMinor);
                                }}
                                title="Cancel Booking"
                                className="p-1.5 rounded-md hover:bg-rose-50 text-rose-600 transition"
                              >
                                <Ban className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Assign Partner Modal */}
        {assigningBooking && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
                <h3 className="text-base font-bold text-slate-900">
                  Assign Partner • {assigningBooking.reference}
                </h3>
                <button
                  onClick={() => setAssigningBooking(null)}
                  className="p-1 rounded-md text-slate-400 hover:text-slate-600"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={submitAssignment} className="space-y-4">
                <div>
                  <label className="flex items-center gap-2 cursor-pointer mb-3">
                    <input
                      type="radio"
                      name="assignType"
                      checked={autoAssign}
                      onChange={() => setAutoAssign(true)}
                      className="text-blue-600"
                    />
                    <span className="text-xs font-semibold text-slate-800">
                      Auto-assign best eligible candidate (Recommended)
                    </span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="assignType"
                      checked={!autoAssign}
                      onChange={() => setAutoAssign(false)}
                      className="text-blue-600"
                    />
                    <span className="text-xs font-semibold text-slate-800">
                      Choose specific partner manually
                    </span>
                  </label>
                </div>

                {!autoAssign && (
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Available Certified Partners
                    </label>
                    <select
                      value={selectedPartnerId}
                      onChange={(e) => setSelectedPartnerId(e.target.value)}
                      required={!autoAssign}
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none focus:border-blue-500"
                    >
                      <option value="">Select a partner...</option>
                      {partners.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.fullName} ({p.phone}) — {p.rating}★
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setAssigningBooking(null)}
                    className="px-4 py-2 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={assignSubmitting}
                    className="px-4 py-2 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-50"
                  >
                    {assignSubmitting ? 'Dispatching...' : 'Dispatch Job Offer'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Cancel Booking Modal */}
        {cancellingBooking && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
                <h3 className="text-base font-bold text-slate-900">
                  Cancel Booking • {cancellingBooking.reference}
                </h3>
                <button
                  onClick={() => setCancellingBooking(null)}
                  className="p-1 rounded-md text-slate-400 hover:text-slate-600"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={submitCancellation} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Cancellation Reason (Min 4 characters)
                  </label>
                  <textarea
                    required
                    minLength={4}
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    placeholder="e.g. Requested by customer due to rain; partner unavailable."
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none focus:border-blue-500 h-20"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Refund Amount (in Paise)
                  </label>
                  <input
                    type="number"
                    value={refundAmount}
                    onChange={(e) => setRefundAmount(Number(e.target.value))}
                    max={cancellingBooking.totalMinor}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 font-mono"
                  />
                  <span className="text-[11px] text-slate-400 block mt-1">
                    Max refundable: {formatMinorUnits(cancellingBooking.totalMinor, cancellingBooking.currency)}
                  </span>
                </div>

                <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setCancellingBooking(null)}
                    className="px-4 py-2 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100"
                  >
                    Keep Booking
                  </button>
                  <button
                    type="submit"
                    disabled={cancelSubmitting}
                    className="px-4 py-2 rounded-lg text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white disabled:opacity-50"
                  >
                    {cancelSubmitting ? 'Cancelling...' : 'Confirm Cancellation'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </main>
    </AdminGuard>
  );
}
