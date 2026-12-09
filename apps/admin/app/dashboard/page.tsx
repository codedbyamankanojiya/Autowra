'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  CalendarDays,
  CreditCard,
  UserCheck,
  LifeBuoy,
  TrendingUp,
  AlertTriangle,
  ArrowRight,
  Clock,
  CheckCircle2,
  XCircle,
  Car,
  Send,
  Star,
} from 'lucide-react';
import { BookingStatus, type AdminDashboardMetrics, type AdminBookingRow } from '@autowra/shared-types';
import { api, formatInrMinor, getErrorMessage } from '../../lib/api';
import { AdminGuard } from '../../components/admin-guard';
import { Header } from '../../components/header';
import { ModalDialog } from '../../components/modal-dialog';

export default function DashboardPage() {
  const [rangeDays, setRangeDays] = useState(30);
  const [metrics, setMetrics] = useState<AdminDashboardMetrics | null>(null);
  const [recentBookings, setRecentBookings] = useState<AdminBookingRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [broadcastOpen, setBroadcastOpen] = useState(false);
  const [broadcastAudience, setBroadcastAudience] = useState<'ALL_CUSTOMERS' | 'ALL_PARTNERS'>('ALL_CUSTOMERS');
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastBody, setBroadcastBody] = useState('');
  const [broadcastResult, setBroadcastResult] = useState<string | null>(null);
  const [broadcastSending, setBroadcastSending] = useState(false);

  const loadDashboard = useCallback(async (days: number) => {
    const [m, b] = await Promise.all([
      api.adminDashboard({ rangeDays: days }),
      api.adminListBookings({ page: 1, pageSize: 8 }),
    ]);
    return { m, b };
  }, []);

  useEffect(() => {
    let active = true;
    void loadDashboard(rangeDays)
      .then(({ m, b }) => {
        if (!active) return;
        setMetrics(m);
        setRecentBookings(b.items);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(getErrorMessage(err, 'Failed to load dashboard telemetry.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [rangeDays, loadDashboard]);

  const handleRefresh = async () => {
    setLoading(true);
    try {
      const { m, b } = await loadDashboard(rangeDays);
      setMetrics(m);
      setRecentBookings(b.items);
      setError(null);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to refresh dashboard metrics.'));
    } finally {
      setLoading(false);
    }
  };

  const handleSendBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    setBroadcastSending(true);
    setBroadcastResult(null);
    try {
      const res = await api.adminBroadcast({
        audience: broadcastAudience,
        title: broadcastTitle.trim(),
        body: broadcastBody.trim(),
      });
      setBroadcastResult(`Sent to ${res.recipients} active recipient(s).`);
      setBroadcastTitle('');
      setBroadcastBody('');
    } catch (err) {
      setBroadcastResult(getErrorMessage(err, 'Unable to send notification broadcast.'));
    } finally {
      setBroadcastSending(false);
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
        title="Command Overview"
        subtitle="Real-time marketplace metrics, dispatch alerts & financial summary"
        onRefresh={() => void handleRefresh()}
        actions={
          <div className="flex items-center gap-2">
            <select
              aria-label="Date range"
              value={rangeDays}
              onChange={(e) => {
                setLoading(true);
                setRangeDays(Number(e.target.value));
              }}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700"
            >
              <option value={7}>Last 7 days</option>
              <option value={30}>Last 30 days</option>
              <option value={90}>Last 90 days</option>
            </select>
            <button
              type="button"
              onClick={() => {
                setBroadcastResult(null);
                setBroadcastOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1668BE] hover:bg-blue-700 text-white text-xs font-semibold transition"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Broadcast</span>
            </button>
          </div>
        }
      />

      <main className="p-8 space-y-8 max-w-7xl mx-auto w-full">
        {error ? (
          <div role="alert" className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm flex items-center justify-between gap-4">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => void handleRefresh()}
              className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700"
            >
              Retry
            </button>
          </div>
        ) : null}

        {loading && !metrics ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {[1, 2, 3, 4].map((key) => (
              <div key={key} className="h-32 rounded-xl bg-white border border-slate-200 animate-pulse p-5" />
            ))}
          </div>
        ) : null}

        {metrics && (metrics.bookings.unassigned > 0 || metrics.partners.pendingVerification > 0 || metrics.operations.openTickets > 0) ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {metrics.bookings.unassigned > 0 ? (
              <Link
                href="/bookings?unassignedOnly=true"
                className="flex items-center justify-between p-4 rounded-xl bg-amber-50 border border-amber-200 hover:bg-amber-100/70 transition group"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-amber-500 text-white">
                    <AlertTriangle className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-amber-900">
                      {metrics.bookings.unassigned} Unassigned Bookings
                    </p>
                    <p className="text-xs text-amber-700">Needs immediate partner dispatch</p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-amber-700 group-hover:translate-x-1 transition-transform" />
              </Link>
            ) : null}

            {metrics.partners.pendingVerification > 0 ? (
              <Link
                href="/partners?status=PENDING_VERIFICATION"
                className="flex items-center justify-between p-4 rounded-xl bg-blue-50 border border-blue-200 hover:bg-blue-100/70 transition group"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-blue-600 text-white">
                    <UserCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-blue-900">
                      {metrics.partners.pendingVerification} Partner KYC Pending
                    </p>
                    <p className="text-xs text-blue-700">Review Aadhaar, DL & Bank Docs</p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-blue-700 group-hover:translate-x-1 transition-transform" />
              </Link>
            ) : null}

            {metrics.operations.openTickets > 0 ? (
              <Link
                href="/support"
                className="flex items-center justify-between p-4 rounded-xl bg-rose-50 border border-rose-200 hover:bg-rose-100/70 transition group"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-rose-600 text-white">
                    <LifeBuoy className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-rose-900">
                      {metrics.operations.openTickets} Open Support Tickets
                    </p>
                    <p className="text-xs text-rose-700">Customer & partner escalation queue</p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-rose-700 group-hover:translate-x-1 transition-transform" />
              </Link>
            ) : null}
          </div>
        ) : null}

        {metrics ? (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Bookings</span>
                  <div className="p-2 rounded-lg bg-blue-50 text-blue-600">
                    <CalendarDays className="w-4 h-4" />
                  </div>
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="text-2xl font-bold text-slate-900">{metrics.bookings.total}</span>
                  <span className="text-xs font-medium text-emerald-600">+{metrics.bookings.today} today</span>
                </div>
                <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                  <span>Upcoming: {metrics.bookings.upcoming}</span>
                  <span className="text-red-600">Cancelled: {metrics.bookings.cancelled}</span>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    Revenue ({metrics.rangeDays}d)
                  </span>
                  <div className="p-2 rounded-lg bg-emerald-50 text-emerald-600">
                    <CreditCard className="w-4 h-4" />
                  </div>
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="text-2xl font-bold text-slate-900">
                    {formatInrMinor(metrics.revenue.collectedMinor)}
                  </span>
                </div>
                <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                  <span>Avg order: {formatInrMinor(metrics.revenue.averageOrderValueMinor)}</span>
                  <span className="text-amber-600">Pending: {formatInrMinor(metrics.revenue.pendingMinor)}</span>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Partner Fleet</span>
                  <div className="p-2 rounded-lg bg-indigo-50 text-indigo-600">
                    <UserCheck className="w-4 h-4" />
                  </div>
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="text-2xl font-bold text-slate-900">{metrics.partners.approved}</span>
                  <span className="text-xs text-slate-500 font-medium">/ {metrics.partners.total} registered</span>
                </div>
                <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                  <span className="flex items-center gap-1 text-emerald-600 font-medium">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    {metrics.partners.online} Online Now
                  </span>
                  <span>Rating: {metrics.operations.averageRating.toFixed(1)}</span>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    Customers & Payouts
                  </span>
                  <div className="p-2 rounded-lg bg-cyan-50 text-cyan-700">
                    <TrendingUp className="w-4 h-4" />
                  </div>
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="text-2xl font-bold text-slate-900">{metrics.customers.total}</span>
                  <span className="text-xs text-emerald-600 font-medium">+{metrics.customers.newInRange} new</span>
                </div>
                <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                  <span>Repeat rate: {metrics.customers.repeatRate}%</span>
                  <span className="text-slate-700 font-medium">
                    Payouts due: {formatInrMinor(metrics.operations.pendingPayoutMinor)}
                  </span>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs">
              <h2 className="text-sm font-bold text-slate-900 mb-4 flex items-center gap-2">
                <Clock className="w-4 h-4 text-slate-400" />
                Live Operational Pipeline
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-8 gap-3">
                {[
                  { label: 'Pending Pay', key: BookingStatus.PENDING_PAYMENT, color: 'text-amber-600 bg-amber-50' },
                  { label: 'Confirmed', key: BookingStatus.CONFIRMED, color: 'text-blue-600 bg-blue-50' },
                  { label: 'Assigned', key: BookingStatus.ASSIGNED, color: 'text-indigo-600 bg-indigo-50' },
                  { label: 'Accepted', key: BookingStatus.PARTNER_ACCEPTED, color: 'text-violet-600 bg-violet-50' },
                  { label: 'Travelling', key: BookingStatus.TRAVELLING, color: 'text-cyan-600 bg-cyan-50' },
                  { label: 'Washing', key: BookingStatus.IN_PROGRESS, color: 'text-sky-700 bg-sky-50' },
                  { label: 'Completed', key: BookingStatus.COMPLETED, color: 'text-emerald-600 bg-emerald-50' },
                  { label: 'Cancelled', key: BookingStatus.CANCELLED, color: 'text-red-600 bg-red-50' },
                ].map((step) => (
                  <div key={step.key} className={`p-3 rounded-lg border border-slate-100 ${step.color}`}>
                    <p className="text-[11px] font-medium uppercase opacity-80">{step.label}</p>
                    <p className="text-lg font-bold mt-1">{metrics.bookings.byStatus[step.key] ?? 0}</p>
                  </div>
                ))}
              </div>
            </div>
          </>
        ) : null}

        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Car className="w-4 h-4 text-slate-400" />
              Recent Marketplace Bookings
            </h2>
            <Link href="/bookings" className="text-xs font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-1">
              View All Bookings
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div tabIndex={0} role="region" aria-label="Recent marketplace bookings" className="overflow-x-auto max-h-[480px]">
            <table className="w-full text-left border-collapse">
              <caption className="sr-only">Recent marketplace bookings</caption>
              <thead className="sticky top-0 z-10 bg-slate-50 border-b border-slate-200">
                <tr className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <th scope="col" className="px-6 py-3">Reference</th>
                  <th scope="col" className="px-6 py-3">Customer</th>
                  <th scope="col" className="px-6 py-3">Scheduled</th>
                  <th scope="col" className="px-6 py-3">Area</th>
                  <th scope="col" className="px-6 py-3">Partner</th>
                  <th scope="col" className="px-6 py-3">Total</th>
                  <th scope="col" className="px-6 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {recentBookings.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-10 text-center text-slate-400">
                      {loading ? 'Loading bookings...' : 'No bookings recorded yet.'}
                    </td>
                  </tr>
                ) : (
                  recentBookings.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50/80 transition">
                      <td className="px-6 py-3.5 font-mono text-xs font-bold text-blue-700">
                        <Link href={`/bookings?search=${encodeURIComponent(b.reference)}`} className="hover:underline">
                          {b.reference}
                        </Link>
                      </td>
                      <td className="px-6 py-3.5">
                        <p className="font-medium text-slate-900">{b.customerName || 'Guest Customer'}</p>
                        <p className="text-xs text-slate-400 font-mono">{b.customerPhone}</p>
                      </td>
                      <td className="px-6 py-3.5 text-xs text-slate-600">
                        {new Date(b.scheduledStart).toLocaleString('en-IN', {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                      <td className="px-6 py-3.5 text-xs text-slate-600">{b.areaName || '—'}</td>
                      <td className="px-6 py-3.5 text-xs">
                        {b.partnerName ? (
                          <span className="font-medium text-slate-800">{b.partnerName}</span>
                        ) : (
                          <span className="text-amber-600 font-medium">Unassigned</span>
                        )}
                      </td>
                      <td className="px-6 py-3.5 font-medium text-slate-900">
                        <div className="flex items-center gap-1.5">
                          <span>{formatInrMinor(b.totalMinor)}</span>
                          {b.paymentStatus === 'PAID' ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                          ) : b.paymentStatus === 'FAILED' ? (
                            <XCircle className="w-3.5 h-3.5 text-red-500" />
                          ) : null}
                        </div>
                      </td>
                      <td className="px-6 py-3.5">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${statusBadge(
                            b.status,
                          )}`}
                        >
                          {b.status.replace(/_/g, ' ')}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-slate-500">
          <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center justify-between">
            <span className="flex items-center gap-2 font-medium text-slate-700">
              <Star className="w-4 h-4 text-amber-500" />
              Customer Rating Average
            </span>
            <span className="font-bold text-slate-900 text-sm">
              {metrics ? metrics.operations.averageRating.toFixed(1) : '—'} / 5.0
            </span>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center justify-between">
            <span>Low-Rated Flagged Reviews (≤ 2★)</span>
            <span className="font-bold text-slate-900 text-sm">{metrics?.operations.lowRatedBookings ?? 0}</span>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center justify-between">
            <span>Refunded In Window</span>
            <span className="font-bold text-slate-900 text-sm">
              {metrics ? formatInrMinor(metrics.revenue.refundedMinor) : '—'}
            </span>
          </div>
        </div>
      </main>

      <ModalDialog
        open={broadcastOpen}
        onClose={() => setBroadcastOpen(false)}
        title="Send Push & In-App Broadcast"
        subtitle="Delivers an announcement to active marketplace participants."
      >
        <form onSubmit={handleSendBroadcast} className="space-y-4">
          <div>
            <label htmlFor="broadcast-audience" className="block text-xs font-bold text-slate-700 uppercase mb-1">
              Target Audience
            </label>
            <select
              id="broadcast-audience"
              name="audience"
              value={broadcastAudience}
              onChange={(e) => setBroadcastAudience(e.target.value as 'ALL_CUSTOMERS' | 'ALL_PARTNERS')}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
            >
              <option value="ALL_CUSTOMERS">All Active Customers</option>
              <option value="ALL_PARTNERS">All Active Partners</option>
            </select>
          </div>
          <div>
            <label htmlFor="broadcast-title" className="block text-xs font-bold text-slate-700 uppercase mb-1">
              Notification Title
            </label>
            <input
              id="broadcast-title"
              name="title"
              type="text"
              required
              minLength={3}
              maxLength={120}
              value={broadcastTitle}
              onChange={(e) => setBroadcastTitle(e.target.value)}
              placeholder="e.g. Weekend Detailing Offer — 20% Off"
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
            />
          </div>
          <div>
            <label htmlFor="broadcast-body" className="block text-xs font-bold text-slate-700 uppercase mb-1">
              Message Body
            </label>
            <textarea
              id="broadcast-body"
              name="body"
              required
              minLength={3}
              maxLength={500}
              rows={3}
              value={broadcastBody}
              onChange={(e) => setBroadcastBody(e.target.value)}
              placeholder="Use code SHINE20 before Sunday midnight."
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
            />
          </div>
          {broadcastResult ? (
            <div role="status" className="p-3 rounded-lg bg-blue-50 border border-blue-200 text-xs text-blue-800">
              {broadcastResult}
            </div>
          ) : null}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setBroadcastOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={broadcastSending}
              className="px-4 py-2 text-xs font-semibold bg-[#1668BE] hover:bg-blue-700 text-white rounded-lg disabled:opacity-60"
            >
              {broadcastSending ? 'Sending...' : 'Send Broadcast'}
            </button>
          </div>
        </form>
      </ModalDialog>
    </AdminGuard>
  );
}
