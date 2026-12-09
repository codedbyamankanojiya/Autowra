'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  Search,
  Download,
  UserPlus,
  XCircle,
  CheckCircle2,
  Eye,
  FileText,
  Zap,
  Camera,
} from 'lucide-react';
import {
  BookingStatus,
  type AdminBookingRow,
  type AdminPartnerRow,
  type BookingDetail,
} from '@autowra/shared-types';
import { api, formatInrMinor, getErrorMessage } from '../../lib/api';
import { AdminGuard } from '../../components/admin-guard';
import { Header } from '../../components/header';
import { ModalDialog } from '../../components/modal-dialog';

function BookingsContent() {
  const searchParams = useSearchParams();
  const initialUnassigned = searchParams.get('unassignedOnly') === 'true';
  const initialSearch = searchParams.get('search') ?? '';

  const [bookings, setBookings] = useState<AdminBookingRow[]>([]);
  const [partners, setPartners] = useState<AdminPartnerRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [unassignedOnly, setUnassignedOnly] = useState(initialUnassigned);
  const [searchInput, setSearchInput] = useState(initialSearch);
  const [searchQuery, setSearchQuery] = useState(initialSearch);
  const [error, setError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [bookingDetail, setBookingDetail] = useState<BookingDetail | null>(null);

  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [targetBooking, setTargetBooking] = useState<AdminBookingRow | null>(null);
  const [selectedPartnerId, setSelectedPartnerId] = useState('');
  const [assignNote, setAssignNote] = useState('');
  const [assigning, setAssigning] = useState(false);

  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [refundInr, setRefundInr] = useState('');
  const [cancelling, setCancelling] = useState(false);

  const fetchList = useCallback(
    async (status: string, unassigned: boolean, search: string) => {
      const [bookingsRes, partnersRes] = await Promise.all([
        api.adminListBookings({
          page: 1,
          pageSize: 80,
          status: (status as BookingStatus) || undefined,
          unassignedOnly: unassigned || undefined,
          search: search || undefined,
        }),
        api.adminListPartners({ page: 1, pageSize: 100, status: 'APPROVED' }),
      ]);
      return { bookings: bookingsRes.items, partners: partnersRes.items };
    },
    [],
  );

  useEffect(() => {
    let active = true;
    void fetchList(statusFilter, unassignedOnly, searchQuery)
      .then((res) => {
        if (!active) return;
        setBookings(res.bookings);
        setPartners(res.partners);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(getErrorMessage(err, 'Failed to fetch bookings list.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [statusFilter, unassignedOnly, searchQuery, fetchList]);

  const reload = async () => {
    setLoading(true);
    try {
      const res = await fetchList(statusFilter, unassignedOnly, searchQuery);
      setBookings(res.bookings);
      setPartners(res.partners);
      setError(null);
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to reload bookings.'));
    } finally {
      setLoading(false);
    }
  };

  const openDetails = async (row: AdminBookingRow) => {
    setDetailOpen(true);
    setDetailLoading(true);
    setBookingDetail(null);
    try {
      setBookingDetail(await api.adminGetBooking(row.id));
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to load booking details.'));
      setDetailOpen(false);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleOpenInvoice = async (bookingId: string) => {
    try {
      const html = await api.getBookingInvoice(bookingId);
      const blob = new Blob([html], { type: 'text/html' });
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank', 'noopener,noreferrer');
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to generate invoice.'));
    }
  };

  const handleAssignSubmit = async (autoAssign: boolean) => {
    if (!targetBooking) return;
    if (!autoAssign && !selectedPartnerId) return;
    setAssigning(true);
    try {
      await api.adminAssignBooking(targetBooking.id, {
        ...(autoAssign ? { autoAssign: true } : { partnerId: selectedPartnerId }),
        note: assignNote.trim() || undefined,
      });
      setAssignModalOpen(false);
      setActionNotice(
        autoAssign
          ? `Auto-dispatch executed for booking ${targetBooking.reference}.`
          : `Assigned partner to booking ${targetBooking.reference}.`,
      );
      await reload();
    } catch (err) {
      setError(getErrorMessage(err, 'Partner assignment failed.'));
    } finally {
      setAssigning(false);
    }
  };

  const handleCancelBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetBooking || cancelReason.trim().length < 4) return;
    setCancelling(true);
    try {
      const parsedRefund = refundInr.trim() ? Math.round(Number(refundInr) * 100) : undefined;
      await api.adminCancelBooking(targetBooking.id, {
        reason: cancelReason.trim(),
        refundAmountMinor: parsedRefund && parsedRefund > 0 ? parsedRefund : undefined,
      });
      setCancelModalOpen(false);
      setActionNotice(`Cancelled booking ${targetBooking.reference}.`);
      await reload();
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to cancel booking.'));
    } finally {
      setCancelling(false);
    }
  };

  const handleExportCsv = async () => {
    try {
      const csv = await api.adminExportBookingsCsv({
        status: (statusFilter as BookingStatus) || undefined,
        unassignedOnly: unassignedOnly || undefined,
        search: searchQuery || undefined,
      });
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `autowra-bookings-${new Date().toISOString().slice(0, 10)}.csv`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(getErrorMessage(err, 'CSV export failed.'));
    }
  };

  const statusBadge = (status: string) => {
    switch (status) {
      case 'COMPLETED':
        return 'bg-emerald-100 text-emerald-800 border-emerald-200';
      case 'IN_PROGRESS':
      case 'TRAVELLING':
      case 'ARRIVED':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'ASSIGNED':
      case 'PARTNER_ACCEPTED':
      case 'CONFIRMED':
        return 'bg-indigo-100 text-indigo-800 border-indigo-200';
      case 'CANCELLED':
      case 'NO_PARTNER_FOUND':
        return 'bg-red-100 text-red-800 border-red-200';
      default:
        return 'bg-amber-100 text-amber-800 border-amber-200';
    }
  };

  return (
    <AdminGuard>
      <Header
        title="Bookings & Dispatch"
        subtitle="Manage bookings, assign service partners, inspect before/after photos & cancel/refund orders"
        onRefresh={() => void reload()}
        actions={
          <button
            type="button"
            onClick={() => void handleExportCsv()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        }
      />

      <main className="p-8 space-y-6 max-w-7xl mx-auto w-full">
        {error ? (
          <div role="alert" className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm">
            {error}
          </div>
        ) : null}

        {actionNotice ? (
          <div role="status" className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">
            {actionNotice}
          </div>
        ) : null}

        <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-4 shadow-xs">
          <search className="flex flex-wrap items-center gap-3 flex-1">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setLoading(true);
                setSearchQuery(searchInput.trim());
              }}
              className="flex flex-wrap items-center gap-3 w-full"
            >
              <div className="relative flex-1 min-w-[220px] max-w-sm">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  aria-label="Search booking reference or customer"
                  placeholder="Reference (AW-...) or phone..."
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-lg text-sm"
                />
              </div>

              <select
                aria-label="Filter by booking status"
                value={statusFilter}
                onChange={(e) => {
                  setLoading(true);
                  setStatusFilter(e.target.value);
                }}
                className="px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white"
              >
                <option value="">All Statuses</option>
                {Object.values(BookingStatus).map((st) => (
                  <option key={st} value={st}>
                    {st.replace(/_/g, ' ')}
                  </option>
                ))}
              </select>

              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 px-3 py-2 rounded-lg border border-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={unassignedOnly}
                  onChange={(e) => {
                    setLoading(true);
                    setUnassignedOnly(e.target.checked);
                  }}
                />
                <span>Unassigned Only</span>
              </label>

              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#1668BE] hover:bg-blue-700 text-white text-xs font-semibold transition"
              >
                Apply
              </button>
            </form>
          </search>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div tabIndex={0} role="region" aria-label="Marketplace bookings table" className="overflow-x-auto max-h-[600px]">
            <table className="w-full text-left border-collapse">
              <caption className="sr-only">Marketplace bookings list</caption>
              <thead className="sticky top-0 z-10 bg-slate-50 border-b border-slate-200">
                <tr className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <th scope="col" className="px-5 py-3.5">Booking</th>
                  <th scope="col" className="px-5 py-3.5">Customer</th>
                  <th scope="col" className="px-5 py-3.5">Scheduled Slot</th>
                  <th scope="col" className="px-5 py-3.5">Partner</th>
                  <th scope="col" className="px-5 py-3.5">Payment</th>
                  <th scope="col" className="px-5 py-3.5">Status</th>
                  <th scope="col" className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-12 text-center text-slate-400">
                      Loading bookings...
                    </td>
                  </tr>
                ) : bookings.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-12 text-center text-slate-400">
                      No bookings found matching current filters.
                    </td>
                  </tr>
                ) : (
                  bookings.map((b) => {
                    const canAssign =
                      b.status === 'CONFIRMED' || b.status === 'ASSIGNED' || b.status === 'NO_PARTNER_FOUND';
                    const canCancel = b.status !== 'COMPLETED' && b.status !== 'CANCELLED';

                    return (
                      <tr key={b.id} className="hover:bg-slate-50/70 transition">
                        <td className="px-5 py-3.5">
                          <span className="font-mono text-xs font-bold text-blue-700">{b.reference}</span>
                          <p className="text-[11px] text-slate-400">{b.areaName || 'Service Area'}</p>
                        </td>
                        <td className="px-5 py-3.5">
                          <p className="font-semibold text-slate-900">{b.customerName || 'Customer'}</p>
                          <p className="text-xs text-slate-500 font-mono">{b.customerPhone}</p>
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-600">
                          {new Date(b.scheduledStart).toLocaleString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </td>
                        <td className="px-5 py-3.5 text-xs">
                          {b.partnerName ? (
                            <span className="font-semibold text-slate-800">{b.partnerName}</span>
                          ) : (
                            <span className="text-amber-600 font-semibold">Pending Dispatch</span>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-xs">
                          <span className="font-bold text-slate-900">{formatInrMinor(b.totalMinor)}</span>
                          <p className="text-[11px] text-slate-500">{b.paymentStatus}</p>
                        </td>
                        <td className="px-5 py-3.5">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${statusBadge(
                              b.status,
                            )}`}
                          >
                            {b.status.replace(/_/g, ' ')}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => void openDetails(b)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              View
                            </button>
                            {canAssign ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setTargetBooking(b);
                                  setSelectedPartnerId(partners[0]?.id ?? '');
                                  setAssignNote('');
                                  setAssignModalOpen(true);
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold"
                              >
                                <UserPlus className="w-3.5 h-3.5" />
                                Assign
                              </button>
                            ) : null}
                            {canCancel ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setTargetBooking(b);
                                  setCancelReason('');
                                  setRefundInr(b.paymentStatus === 'PAID' ? String(b.totalMinor / 100) : '');
                                  setCancelModalOpen(true);
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                Cancel
                              </button>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      <ModalDialog
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
        title={bookingDetail ? `Booking ${bookingDetail.reference}` : 'Booking Details'}
        subtitle={bookingDetail ? `${bookingDetail.status.replace(/_/g, ' ')} • ${bookingDetail.paymentStatus}` : undefined}
        maxWidthClass="max-w-3xl"
      >
        {detailLoading || !bookingDetail ? (
          <div className="py-12 text-center text-sm text-slate-400">Loading booking snapshot...</div>
        ) : (
          <div className="space-y-6 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200">
              <div>
                <p className="font-bold text-slate-900">
                  {bookingDetail.vehicle
                    ? `${bookingDetail.vehicle.make} ${bookingDetail.vehicle.model} (${bookingDetail.vehicle.type})`
                    : 'Vehicle details unavailable'}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  {bookingDetail.address.line1}, {bookingDetail.address.city} {bookingDetail.address.postalCode}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleOpenInvoice(bookingDetail.id)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-700"
              >
                <FileText className="w-3.5 h-3.5 text-blue-600" />
                Printable Invoice
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="border border-slate-200 rounded-xl p-4 space-y-2">
                <h2 className="text-xs font-bold uppercase text-slate-500">Services & Add-ons</h2>
                {bookingDetail.items.map((item) => (
                  <div key={item.id} className="space-y-1">
                    <div className="flex justify-between font-semibold text-slate-900">
                      <span>{item.serviceName}</span>
                      <span>{formatInrMinor(item.totalMinor)}</span>
                    </div>
                    {item.addons.map((addon) => (
                      <div key={addon.addonId} className="flex justify-between text-xs text-slate-500 pl-2">
                        <span>+ {addon.name}</span>
                        <span>{formatInrMinor(addon.priceMinor)}</span>
                      </div>
                    ))}
                  </div>
                ))}
                <div className="pt-2 border-t border-slate-100 space-y-1 text-xs">
                  {bookingDetail.priceBreakdown.lines.map((line, i) => (
                    <div key={`${line.label}-${i}`} className="flex justify-between text-slate-600">
                      <span>{line.label}</span>
                      <span className={line.amountMinor < 0 ? 'text-emerald-600 font-semibold' : ''}>
                        {line.amountMinor < 0
                          ? `-${formatInrMinor(Math.abs(line.amountMinor))}`
                          : formatInrMinor(line.amountMinor)}
                      </span>
                    </div>
                  ))}
                  <div className="flex justify-between font-bold text-slate-900 pt-1 text-sm">
                    <span>Total</span>
                    <span>{formatInrMinor(bookingDetail.priceBreakdown.totalMinor)}</span>
                  </div>
                </div>
              </div>

              <div className="border border-slate-200 rounded-xl p-4 space-y-2">
                <h2 className="text-xs font-bold uppercase text-slate-500">Partner & Status Log</h2>
                {bookingDetail.partner ? (
                  <div className="p-2.5 rounded-lg bg-blue-50 text-xs text-blue-900 mb-2">
                    <p className="font-bold">{bookingDetail.partner.partnerName}</p>
                    <p className="font-mono">{bookingDetail.partner.partnerPhone ?? 'Phone private'}</p>
                  </div>
                ) : (
                  <p className="text-xs text-amber-600 font-semibold">No partner assigned yet.</p>
                )}
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {bookingDetail.statusHistory.map((ev, idx) => (
                    <div key={`${ev.status}-${idx}`} className="text-xs border-l-2 border-blue-200 pl-2.5">
                      <p className="font-semibold text-slate-800">{ev.status.replace(/_/g, ' ')}</p>
                      {ev.note ? <p className="text-slate-500">{ev.note}</p> : null}
                      <p className="text-[10px] text-slate-400">
                        {new Date(ev.createdAt).toLocaleString('en-IN')}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <h2 className="text-xs font-bold uppercase text-slate-500 mb-2 flex items-center gap-1.5">
                <Camera className="w-3.5 h-3.5" />
                Before & After Verification Photos ({bookingDetail.photos.length})
              </h2>
              {bookingDetail.photos.length === 0 ? (
                <p className="text-xs text-slate-400">No service photos uploaded yet.</p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {bookingDetail.photos.map((photo) => (
                    <div key={photo.id} className="border border-slate-200 rounded-xl overflow-hidden bg-slate-50">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={photo.url} alt={`${photo.kind} wash evidence`} className="w-full h-28 object-cover" />
                      <div className="px-2 py-1 text-[10px] font-bold uppercase text-slate-600">{photo.kind}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </ModalDialog>

      <ModalDialog
        open={assignModalOpen}
        onClose={() => setAssignModalOpen(false)}
        title={targetBooking ? `Dispatch Partner • ${targetBooking.reference}` : 'Assign Partner'}
        subtitle="Select an approved partner manually or run automatic ranking."
      >
        <div className="space-y-4">
          <button
            type="button"
            disabled={assigning}
            onClick={() => void handleAssignSubmit(true)}
            className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center justify-center gap-2 transition disabled:opacity-60"
          >
            <Zap className="w-4 h-4 text-amber-300" />
            <span>Auto-Assign Best Available Partner</span>
          </button>

          <div className="border-t border-slate-100 pt-4 space-y-3">
            <div>
              <label htmlFor="assign-partner-select" className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Or Pick Approved Partner
              </label>
              <select
                id="assign-partner-select"
                value={selectedPartnerId}
                onChange={(e) => setSelectedPartnerId(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white"
              >
                {partners.length === 0 ? (
                  <option value="">No approved partners available</option>
                ) : (
                  partners.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.fullName} ({p.isOnline ? 'Online' : 'Offline'} • {p.rating.toFixed(1)}★)
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label htmlFor="assign-note" className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Dispatch Note (Optional)
              </label>
              <input
                id="assign-note"
                type="text"
                value={assignNote}
                onChange={(e) => setAssignNote(e.target.value)}
                placeholder="Priority customer slot..."
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAssignModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={assigning || !selectedPartnerId}
                onClick={() => void handleAssignSubmit(false)}
                className="px-4 py-2 text-xs font-semibold bg-[#1668BE] hover:bg-blue-700 text-white rounded-lg flex items-center gap-1.5 disabled:opacity-50"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Send Offer</span>
              </button>
            </div>
          </div>
        </div>
      </ModalDialog>

      <ModalDialog
        open={cancelModalOpen}
        onClose={() => setCancelModalOpen(false)}
        title={targetBooking ? `Cancel Booking • ${targetBooking.reference}` : 'Cancel Booking'}
        subtitle="Cancels the slot, notifies customer & partner, and optionally refunds payment."
      >
        <form onSubmit={handleCancelBooking} className="space-y-4">
          <div>
            <label htmlFor="cancel-reason" className="block text-xs font-bold uppercase text-slate-600 mb-1">
              Cancellation Reason
            </label>
            <textarea
              id="cancel-reason"
              required
              minLength={4}
              rows={3}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Explain why operations is cancelling this booking..."
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
            />
          </div>

          {targetBooking?.paymentStatus === 'PAID' ? (
            <div>
              <label htmlFor="cancel-refund" className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Refund Amount (INR)
              </label>
              <input
                id="cancel-refund"
                type="number"
                step="0.01"
                min={0}
                max={targetBooking.totalMinor / 100}
                value={refundInr}
                onChange={(e) => setRefundInr(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
          ) : null}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCancelModalOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              Keep Booking
            </button>
            <button
              type="submit"
              disabled={cancelling}
              className="px-4 py-2 text-xs font-semibold bg-red-600 hover:bg-red-700 text-white rounded-lg disabled:opacity-50"
            >
              {cancelling ? 'Cancelling...' : 'Confirm Cancellation'}
            </button>
          </div>
        </form>
      </ModalDialog>
    </AdminGuard>
  );
}

export default function BookingsPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-slate-400">Loading bookings workspace...</div>}>
      <BookingsContent />
    </Suspense>
  );
}
