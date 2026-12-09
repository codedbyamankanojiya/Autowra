'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { CreditCard, Plus, RotateCcw, CheckCircle2, XCircle, BarChart3 } from 'lucide-react';
import type {
  AdminPartnerRow,
  AdminReport,
  LedgerEntry,
  PartnerPayout,
  Refund,
} from '@autowra/shared-types';
import { api, formatInrMinor, getErrorMessage } from '../../lib/api';
import { AdminGuard } from '../../components/admin-guard';
import { Header } from '../../components/header';
import { ModalDialog } from '../../components/modal-dialog';

interface AdminPaymentRow {
  id: string;
  bookingId: string | null;
  bookingReference: string;
  amountMinor: number;
  refundedMinor: number;
  status: string;
  method: string;
  createdAt: string;
}

export default function FinancePage() {
  const [tab, setTab] = useState<'PAYOUTS' | 'PAYMENTS' | 'REFUNDS' | 'REPORTS'>('PAYOUTS');
  const [payouts, setPayouts] = useState<PartnerPayout[]>([]);
  const [payments, setPayments] = useState<AdminPaymentRow[]>([]);
  const [refunds, setRefunds] = useState<Refund[]>([]);
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [report, setReport] = useState<AdminReport | null>(null);
  const [partners, setPartners] = useState<AdminPartnerRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Create Payout Modal
  const [createPayoutOpen, setCreatePayoutOpen] = useState(false);
  const [payoutPartnerId, setPayoutPartnerId] = useState('');
  const [periodStart, setPeriodStart] = useState('');
  const [periodEnd, setPeriodEnd] = useState('');
  const [payoutNote, setPayoutNote] = useState('');

  // Settle / Update Payout Modal
  const [settleTarget, setSettleTarget] = useState<{ payout: PartnerPayout; nextStatus: 'PAID' | 'FAILED' } | null>(null);
  const [settleRef, setSettleRef] = useState('');
  const [settleNote, setSettleNote] = useState('');

  // Issue Refund Modal
  const [refundTarget, setRefundTarget] = useState<AdminPaymentRow | null>(null);
  const [refundInr, setRefundInr] = useState('');
  const [refundReason, setRefundReason] = useState('');

  const [submitting, setSubmitting] = useState(false);

  const fetchAll = useCallback(async () => {
    const [payoutsRes, paymentsRes, refundsRes, ledgerRes, reportRes, partnersRes] = await Promise.all([
      api.adminListPayouts({ page: 1, pageSize: 60 }),
      api.adminListPayments({ page: 1, pageSize: 60 }),
      api.adminListRefunds({ page: 1, pageSize: 60 }),
      api.adminListEarnings({ page: 1, pageSize: 60 }),
      api.adminReport({ days: 30 }),
      api.adminListPartners({ page: 1, pageSize: 100, status: 'APPROVED' }),
    ]);
    return {
      payouts: payoutsRes.items,
      payments: paymentsRes.items,
      refunds: refundsRes.items,
      ledger: ledgerRes.items,
      report: reportRes,
      partners: partnersRes.items,
    };
  }, []);

  useEffect(() => {
    let active = true;
    void fetchAll()
      .then((res) => {
        if (!active) return;
        setPayouts(res.payouts);
        setPayments(res.payments);
        setRefunds(res.refunds);
        setLedger(res.ledger);
        setReport(res.report);
        setPartners(res.partners);
        setPayoutPartnerId(res.partners[0]?.id ?? '');
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(getErrorMessage(err, 'Failed to load financial operations data.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchAll]);

  const reload = async () => {
    setLoading(true);
    try {
      const res = await fetchAll();
      setPayouts(res.payouts);
      setPayments(res.payments);
      setRefunds(res.refunds);
      setLedger(res.ledger);
      setReport(res.report);
      setPartners(res.partners);
      setError(null);
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to refresh finance data.'));
    } finally {
      setLoading(false);
    }
  };

  const handleCreatePayout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payoutPartnerId) return;
    setSubmitting(true);
    setError(null);
    try {
      const created = await api.adminCreatePayout({
        partnerId: payoutPartnerId,
        periodStart: new Date(`${periodStart}T00:00:00.000Z`).toISOString(),
        periodEnd: new Date(`${periodEnd}T23:59:59.000Z`).toISOString(),
        note: payoutNote.trim() || undefined,
      });
      setNotice(`Created payout batch of ${formatInrMinor(created.amountMinor)}.`);
      setCreatePayoutOpen(false);
      await reload();
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to generate partner payout (ensure unsettled ledger earnings exist).'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdatePayout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settleTarget) return;
    setSubmitting(true);
    setError(null);
    try {
      await api.adminUpdatePayout(settleTarget.payout.id, {
        status: settleTarget.nextStatus,
        reference: settleRef.trim() || null,
        note: settleNote.trim() || null,
      });
      setNotice(`Payout marked ${settleTarget.nextStatus}.`);
      setSettleTarget(null);
      await reload();
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to update payout settlement.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleIssueRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refundTarget) return;
    setSubmitting(true);
    setError(null);
    try {
      const amountMinor = refundInr.trim() ? Math.round(Number(refundInr) * 100) : undefined;
      const refund = await api.adminCreateRefund({
        paymentId: refundTarget.id,
        amountMinor,
        reason: refundReason.trim(),
      });
      setNotice(`Issued refund of ${formatInrMinor(refund.amountMinor)}.`);
      setRefundTarget(null);
      await reload();
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to process refund.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AdminGuard>
      <Header
        title="Finance, Payouts & Reports"
        subtitle="Settle partner bank transfers, inspect customer payments, issue refunds & audit ledgers"
        onRefresh={() => void reload()}
        actions={
          <button
            type="button"
            onClick={() => {
              if (!periodStart) {
                setPeriodStart(new Date(Date.now() - 14 * 86_400_000).toISOString().slice(0, 10));
              }
              if (!periodEnd) {
                setPeriodEnd(new Date().toISOString().slice(0, 10));
              }
              setCreatePayoutOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1668BE] hover:bg-blue-700 text-white text-xs font-semibold transition"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Generate Partner Payout</span>
          </button>
        }
      />

      <main className="p-8 space-y-6 max-w-7xl mx-auto w-full">
        {error ? (
          <div role="alert" className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm">
            {error}
          </div>
        ) : null}

        {notice ? (
          <div role="status" className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">
            {notice}
          </div>
        ) : null}

        {report ? (
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <span className="text-[11px] font-bold uppercase text-slate-400">30d Gross Collected</span>
              <p className="text-lg font-bold text-slate-900 mt-1">{formatInrMinor(report.totals.grossRevenueMinor)}</p>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <span className="text-[11px] font-bold uppercase text-slate-400">GST Tax</span>
              <p className="text-lg font-bold text-slate-900 mt-1">{formatInrMinor(report.totals.taxMinor)}</p>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <span className="text-[11px] font-bold uppercase text-slate-400">Platform Commission</span>
              <p className="text-lg font-bold text-emerald-700 mt-1">{formatInrMinor(report.totals.commissionMinor)}</p>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <span className="text-[11px] font-bold uppercase text-slate-400">Partner Payouts Paid</span>
              <p className="text-lg font-bold text-blue-700 mt-1">{formatInrMinor(report.totals.partnerPayoutMinor)}</p>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <span className="text-[11px] font-bold uppercase text-slate-400">Refunds Issued</span>
              <p className="text-lg font-bold text-rose-700 mt-1">{formatInrMinor(report.totals.refundsMinor)}</p>
            </div>
          </div>
        ) : null}

        <div className="flex flex-wrap gap-2 bg-white p-1 rounded-xl border border-slate-200 w-fit shadow-xs">
          {(['PAYOUTS', 'PAYMENTS', 'REFUNDS', 'REPORTS'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition ${
                tab === t ? 'bg-[#1668BE] text-white' : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              {t === 'PAYOUTS'
                ? `Payouts (${payouts.length})`
                : t === 'PAYMENTS'
                  ? `Payments (${payments.length})`
                  : t === 'REFUNDS'
                    ? `Refunds (${refunds.length})`
                    : 'Ledger & Performance'}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="p-12 text-center text-sm text-slate-400">Loading financial records...</div>
        ) : tab === 'PAYOUTS' ? (
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div tabIndex={0} role="region" aria-label="Partner payouts table" className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <caption className="sr-only">Partner settlement payouts</caption>
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-500 uppercase">
                  <tr>
                    <th scope="col" className="px-6 py-3.5">Partner</th>
                    <th scope="col" className="px-6 py-3.5">Period</th>
                    <th scope="col" className="px-6 py-3.5">Net Payout</th>
                    <th scope="col" className="px-6 py-3.5">Bank / UTR Reference</th>
                    <th scope="col" className="px-6 py-3.5">Status</th>
                    <th scope="col" className="px-6 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {payouts.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-6 py-10 text-center text-slate-400">
                        No payouts generated yet.
                      </td>
                    </tr>
                  ) : (
                    payouts.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50">
                        <td className="px-6 py-3.5">
                          <p className="font-mono text-xs font-bold text-slate-900">#{p.id.slice(0, 8)}</p>
                          <p className="text-xs text-slate-500">{p.entryCount} ledger entr{p.entryCount === 1 ? 'y' : 'ies'}</p>
                        </td>
                        <td className="px-6 py-3.5 text-xs text-slate-600">
                          {new Date(p.periodStart).toLocaleDateString('en-IN')} –{' '}
                          {new Date(p.periodEnd).toLocaleDateString('en-IN')}
                        </td>
                        <td className="px-6 py-3.5 font-bold text-slate-900">{formatInrMinor(p.amountMinor)}</td>
                        <td className="px-6 py-3.5 text-xs font-mono text-slate-600">
                          {p.reference || p.note || '—'}
                        </td>
                        <td className="px-6 py-3.5 text-xs">
                          <span
                            className={`px-2 py-0.5 rounded-full font-bold ${
                              p.status === 'PAID'
                                ? 'bg-emerald-50 text-emerald-700'
                                : p.status === 'FAILED'
                                  ? 'bg-red-50 text-red-700'
                                  : 'bg-amber-50 text-amber-700'
                            }`}
                          >
                            {p.status}
                          </span>
                        </td>
                        <td className="px-6 py-3.5 text-right">
                          {p.status === 'PENDING' || p.status === 'PROCESSING' ? (
                            <div className="inline-flex gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setSettleTarget({ payout: p, nextStatus: 'PAID' });
                                  setSettleRef(`UTR-${Date.now().toString().slice(-8)}`);
                                  setSettleNote('Bank NEFT settled');
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Mark Paid
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setSettleTarget({ payout: p, nextStatus: 'FAILED' });
                                  setSettleRef('');
                                  setSettleNote('Bank transfer failed');
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                Reject
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400">
                              {p.paidAt ? new Date(p.paidAt).toLocaleDateString('en-IN') : 'Settled'}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : tab === 'PAYMENTS' ? (
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div tabIndex={0} role="region" aria-label="Customer payments table" className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <caption className="sr-only">Customer payment transactions</caption>
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-500 uppercase">
                  <tr>
                    <th scope="col" className="px-6 py-3.5">Booking / Target</th>
                    <th scope="col" className="px-6 py-3.5">Method</th>
                    <th scope="col" className="px-6 py-3.5">Amount</th>
                    <th scope="col" className="px-6 py-3.5">Refunded</th>
                    <th scope="col" className="px-6 py-3.5">Status</th>
                    <th scope="col" className="px-6 py-3.5 text-right">Refund</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {payments.map((pay) => {
                    const remainingMinor = Math.max(0, pay.amountMinor - (pay.refundedMinor ?? 0));
                    const canRefund =
                      (pay.status === 'PAID' || pay.status === 'PARTIALLY_REFUNDED') && remainingMinor > 0;
                    return (
                      <tr key={pay.id} className="hover:bg-slate-50">
                        <td className="px-6 py-3.5 font-mono text-xs font-bold text-blue-700">
                          {pay.bookingReference}
                        </td>
                        <td className="px-6 py-3.5 text-xs text-slate-600">{pay.method}</td>
                        <td className="px-6 py-3.5 font-bold text-slate-900">{formatInrMinor(pay.amountMinor)}</td>
                        <td className="px-6 py-3.5 text-xs text-rose-700 font-medium">
                          {formatInrMinor(pay.refundedMinor ?? 0)}
                        </td>
                        <td className="px-6 py-3.5 text-xs font-semibold">{pay.status}</td>
                        <td className="px-6 py-3.5 text-right">
                          {canRefund ? (
                            <button
                              type="button"
                              onClick={() => {
                                setRefundTarget(pay);
                                setRefundInr(String(remainingMinor / 100));
                                setRefundReason('');
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              Issue Refund
                            </button>
                          ) : (
                            <span className="text-xs text-slate-400">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : tab === 'REFUNDS' ? (
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div tabIndex={0} role="region" aria-label="Refunds table" className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <caption className="sr-only">Processed and requested refunds</caption>
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-500 uppercase">
                  <tr>
                    <th scope="col" className="px-6 py-3.5">Refund ID</th>
                    <th scope="col" className="px-6 py-3.5">Amount</th>
                    <th scope="col" className="px-6 py-3.5">Reason</th>
                    <th scope="col" className="px-6 py-3.5">Status</th>
                    <th scope="col" className="px-6 py-3.5">Requested</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {refunds.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-6 py-10 text-center text-slate-400">
                        No refunds issued.
                      </td>
                    </tr>
                  ) : (
                    refunds.map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50">
                        <td className="px-6 py-3.5 font-mono text-xs text-slate-600">{r.id.slice(0, 8)}…</td>
                        <td className="px-6 py-3.5 font-bold text-rose-700">{formatInrMinor(r.amountMinor)}</td>
                        <td className="px-6 py-3.5 text-xs text-slate-700">{r.reason}</td>
                        <td className="px-6 py-3.5 text-xs font-bold">{r.status}</td>
                        <td className="px-6 py-3.5 text-xs text-slate-500">
                          {new Date(r.requestedAt).toLocaleString('en-IN')}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {report ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
                  <h2 className="text-xs font-bold uppercase text-slate-500 mb-3 flex items-center gap-1.5">
                    <BarChart3 className="w-4 h-4 text-blue-600" />
                    Top Services (30 Days)
                  </h2>
                  {report.topServices.length === 0 ? (
                    <p className="text-xs text-slate-400">No service revenue in window.</p>
                  ) : (
                    <div className="space-y-2">
                      {report.topServices.map((s) => (
                        <div key={s.serviceName} className="flex justify-between text-xs py-1.5 border-b border-slate-100">
                          <span className="font-semibold text-slate-800">
                            {s.serviceName} ({s.bookings})
                          </span>
                          <span className="font-bold text-slate-900">{formatInrMinor(s.revenueMinor)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
                  <h2 className="text-xs font-bold uppercase text-slate-500 mb-3 flex items-center gap-1.5">
                    <CreditCard className="w-4 h-4 text-emerald-600" />
                    Top Partner Earnings (30 Days)
                  </h2>
                  {report.partnerPerformance.length === 0 ? (
                    <p className="text-xs text-slate-400">No completed jobs in window.</p>
                  ) : (
                    <div className="space-y-2">
                      {report.partnerPerformance.map((p) => (
                        <div key={p.partnerId} className="flex justify-between text-xs py-1.5 border-b border-slate-100">
                          <span className="font-semibold text-slate-800">
                            {p.partnerName} ({p.jobs} jobs • {p.rating.toFixed(1)}★)
                          </span>
                          <span className="font-bold text-emerald-700">{formatInrMinor(p.earningsMinor)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : null}

            <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="px-6 py-3.5 border-b border-slate-200">
                <h2 className="text-xs font-bold uppercase text-slate-600">Recent Partner Ledger Entries</h2>
              </div>
              <div tabIndex={0} role="region" aria-label="Partner earnings ledger" className="overflow-x-auto max-h-96">
                <table className="w-full text-left border-collapse">
                  <caption className="sr-only">Partner double-entry earnings ledger</caption>
                  <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-500 uppercase">
                    <tr>
                      <th scope="col" className="px-6 py-3">Date</th>
                      <th scope="col" className="px-6 py-3">Type</th>
                      <th scope="col" className="px-6 py-3">Booking Ref</th>
                      <th scope="col" className="px-6 py-3">Description</th>
                      <th scope="col" className="px-6 py-3 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {ledger.map((e) => (
                      <tr key={e.id}>
                        <td className="px-6 py-3 text-slate-500">{new Date(e.createdAt).toLocaleString('en-IN')}</td>
                        <td className="px-6 py-3 font-semibold">{e.type}</td>
                        <td className="px-6 py-3 font-mono text-blue-700">{e.bookingReference || '—'}</td>
                        <td className="px-6 py-3 text-slate-700">{e.description}</td>
                        <td
                          className={`px-6 py-3 text-right font-bold ${
                            e.amountMinor >= 0 ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          {e.amountMinor >= 0 ? `+${formatInrMinor(e.amountMinor)}` : `-${formatInrMinor(Math.abs(e.amountMinor))}`}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </main>

      <ModalDialog
        open={createPayoutOpen}
        onClose={() => setCreatePayoutOpen(false)}
        title="Generate Partner Payout Batch"
        subtitle="Aggregates unsettled partner net earnings inside the chosen period."
      >
        <form onSubmit={handleCreatePayout} className="space-y-4">
          <div>
            <label htmlFor="payout-partner" className="block text-xs font-bold uppercase text-slate-600 mb-1">
              Partner
            </label>
            <select
              id="payout-partner"
              required
              value={payoutPartnerId}
              onChange={(e) => setPayoutPartnerId(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white"
            >
              {partners.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.fullName} ({p.phone})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="payout-start" className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Period Start
              </label>
              <input
                id="payout-start"
                type="date"
                required
                value={periodStart}
                onChange={(e) => setPeriodStart(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
            <div>
              <label htmlFor="payout-end" className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Period End
              </label>
              <input
                id="payout-end"
                type="date"
                required
                value={periodEnd}
                onChange={(e) => setPeriodEnd(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
          </div>
          <div>
            <label htmlFor="payout-note" className="block text-xs font-bold uppercase text-slate-600 mb-1">
              Settlement Note (Optional)
            </label>
            <input
              id="payout-note"
              value={payoutNote}
              onChange={(e) => setPayoutNote(e.target.value)}
              placeholder="Weekly bank settlement"
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreatePayoutOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || !payoutPartnerId}
              className="px-4 py-2 text-xs font-semibold bg-[#1668BE] hover:bg-blue-700 text-white rounded-lg"
            >
              {submitting ? 'Generating...' : 'Generate Payout'}
            </button>
          </div>
        </form>
      </ModalDialog>

      <ModalDialog
        open={Boolean(settleTarget)}
        onClose={() => setSettleTarget(null)}
        title={
          settleTarget?.nextStatus === 'PAID' ? 'Confirm Bank Payout Settled' : 'Mark Payout Failed'
        }
      >
        <form onSubmit={handleUpdatePayout} className="space-y-4">
          {settleTarget?.nextStatus === 'PAID' ? (
            <div>
              <label htmlFor="settle-ref" className="block text-xs font-bold uppercase text-slate-600 mb-1">
                UTR / Bank Reference Number
              </label>
              <input
                id="settle-ref"
                required
                value={settleRef}
                onChange={(e) => setSettleRef(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-mono"
              />
            </div>
          ) : null}
          <div>
            <label htmlFor="settle-note" className="block text-xs font-bold uppercase text-slate-600 mb-1">
              Note
            </label>
            <input
              id="settle-note"
              required
              value={settleNote}
              onChange={(e) => setSettleNote(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setSettleTarget(null)}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={`px-4 py-2 text-xs font-semibold text-white rounded-lg ${
                settleTarget?.nextStatus === 'PAID' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-red-600 hover:bg-red-700'
              }`}
            >
              {submitting ? 'Updating...' : 'Confirm'}
            </button>
          </div>
        </form>
      </ModalDialog>

      <ModalDialog
        open={Boolean(refundTarget)}
        onClose={() => setRefundTarget(null)}
        title={refundTarget ? `Refund Payment • ${refundTarget.bookingReference}` : 'Issue Refund'}
      >
        <form onSubmit={handleIssueRefund} className="space-y-4">
          <div>
            <label htmlFor="refund-amount" className="block text-xs font-bold uppercase text-slate-600 mb-1">
              Refund Amount (INR)
            </label>
            <input
              id="refund-amount"
              type="number"
              step="0.01"
              min={1}
              max={refundTarget ? (refundTarget.amountMinor - refundTarget.refundedMinor) / 100 : undefined}
              required
              value={refundInr}
              onChange={(e) => setRefundInr(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
            />
          </div>
          <div>
            <label htmlFor="refund-reason" className="block text-xs font-bold uppercase text-slate-600 mb-1">
              Reason
            </label>
            <textarea
              id="refund-reason"
              required
              minLength={4}
              rows={2}
              value={refundReason}
              onChange={(e) => setRefundReason(e.target.value)}
              placeholder="Customer service adjustment or partial wash refund..."
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setRefundTarget(null)}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white rounded-lg"
            >
              {submitting ? 'Processing...' : 'Process Refund'}
            </button>
          </div>
        </form>
      </ModalDialog>
    </AdminGuard>
  );
}
