'use client';

import React, { useEffect, useState } from 'react';
import { CreditCard, ArrowDownRight, ArrowUpRight, CheckCircle2, Clock, X, AlertCircle } from 'lucide-react';
import type { LedgerEntry, PartnerPayout } from '@autowra/shared-types';
import { formatMinorUnits } from '@autowra/shared-types';
import { api } from '../../lib/api';
import { AdminGuard } from '../../components/admin-guard';
import { Header } from '../../components/header';

export default function FinancePage() {
  const [ledgerEntries, setLedgerEntries] = useState<LedgerEntry[]>([]);
  const [payouts, setPayouts] = useState<PartnerPayout[]>([]);
  const [activeTab, setActiveTab] = useState<'payouts' | 'ledger'>('payouts');
  const [loading, setLoading] = useState(true);

  // Mark payout paid modal
  const [markingPayout, setMarkingPayout] = useState<PartnerPayout | null>(null);
  const [reference, setReference] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchFinanceData = async () => {
    setLoading(true);
    try {
      const [ledgerRes, payoutRes] = await Promise.all([
        api.adminListEarnings({ pageSize: 50 }),
        api.adminListPayouts({ pageSize: 50 }),
      ]);
      setLedgerEntries(ledgerRes.items || []);
      setPayouts(payoutRes.items || []);
    } catch (err) {
      console.error('Failed to load finance data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFinanceData();
  }, []);

  const handleMarkPayoutPaid = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!markingPayout) return;
    setSubmitting(true);
    try {
      await api.adminUpdatePayout(markingPayout.id, {
        status: 'PAID',
        reference: reference.trim() || undefined,
      });
      setMarkingPayout(null);
      setReference('');
      fetchFinanceData();
    } catch (err: any) {
      alert('Failed to update payout: ' + (err?.message || String(err)));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AdminGuard>
      <Header
        title="Financial Settlements & Ledgers"
        description="Inspect partner balance ledgers, platform commission deductions, and execute payouts"
        onRefresh={fetchFinanceData}
      />

      <main className="flex-1 p-8 space-y-6 max-w-7xl">
        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
          <button
            onClick={() => setActiveTab('payouts')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition ${
              activeTab === 'payouts'
                ? 'bg-blue-600 text-white shadow-2xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Partner Payout Batches ({payouts.length})
          </button>
          <button
            onClick={() => setActiveTab('ledger')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition ${
              activeTab === 'ledger'
                ? 'bg-blue-600 text-white shadow-2xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Real-Time Audit Ledger ({ledgerEntries.length})
          </button>
        </div>

        {activeTab === 'payouts' ? (
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider">
                    <th className="p-3.5 pl-5">Payout ID</th>
                    <th className="p-3.5">Status</th>
                    <th className="p-3.5">Period Window</th>
                    <th className="p-3.5">Settled Jobs</th>
                    <th className="p-3.5">Reference / UTR</th>
                    <th className="p-3.5 text-right">Payout Amount</th>
                    <th className="p-3.5 pr-5 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {loading ? (
                    <tr>
                      <td colSpan={7} className="p-12 text-center text-slate-400">Loading payouts...</td>
                    </tr>
                  ) : payouts.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-12 text-center text-slate-400">No payouts found.</td>
                    </tr>
                  ) : (
                    payouts.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50/70 transition">
                        <td className="p-3.5 pl-5 font-mono text-slate-900">{p.id.slice(0, 8)}...</td>
                        <td className="p-3.5">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                              p.status === 'PAID'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : p.status === 'FAILED'
                                  ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                  : 'bg-amber-50 text-amber-700 border border-amber-200'
                            }`}
                          >
                            {p.status}
                          </span>
                        </td>
                        <td className="p-3.5 text-slate-600">
                          {new Date(p.periodStart).toLocaleDateString()} — {new Date(p.periodEnd).toLocaleDateString()}
                        </td>
                        <td className="p-3.5 font-mono">{p.entryCount} ledger items</td>
                        <td className="p-3.5 font-mono text-slate-500">{p.reference ?? 'Pending'}</td>
                        <td className="p-3.5 text-right font-semibold text-slate-900 font-mono">
                          {formatMinorUnits(p.amountMinor, p.currency)}
                        </td>
                        <td className="p-3.5 pr-5 text-center">
                          {p.status === 'PENDING' && (
                            <button
                              onClick={() => {
                                setMarkingPayout(p);
                                setReference('');
                              }}
                              className="px-2.5 py-1 bg-emerald-600 text-white rounded font-medium hover:bg-emerald-700 transition"
                            >
                              Mark Paid
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider">
                    <th className="p-3.5 pl-5">Timestamp</th>
                    <th className="p-3.5">Entry Type</th>
                    <th className="p-3.5">Description</th>
                    <th className="p-3.5">Booking Ref</th>
                    <th className="p-3.5 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {loading ? (
                    <tr>
                      <td colSpan={5} className="p-12 text-center text-slate-400">Loading ledger...</td>
                    </tr>
                  ) : ledgerEntries.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-12 text-center text-slate-400">No ledger entries recorded.</td>
                    </tr>
                  ) : (
                    ledgerEntries.map((e) => (
                      <tr key={e.id} className="hover:bg-slate-50/70 transition">
                        <td className="p-3.5 pl-5 text-slate-500 font-mono">
                          {new Date(e.createdAt).toLocaleString()}
                        </td>
                        <td className="p-3.5">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-mono font-bold ${
                              e.type === 'JOB_EARNING'
                                ? 'bg-emerald-50 text-emerald-700'
                                : e.type === 'COMMISSION'
                                  ? 'bg-blue-50 text-blue-700'
                                  : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {e.type}
                          </span>
                        </td>
                        <td className="p-3.5 text-slate-800">{e.description}</td>
                        <td className="p-3.5 font-mono text-slate-600">{e.bookingReference ?? '—'}</td>
                        <td
                          className={`p-3.5 pr-5 text-right font-mono font-semibold ${
                            e.amountMinor >= 0 ? 'text-emerald-700' : 'text-slate-800'
                          }`}
                        >
                          {e.amountMinor >= 0 ? '+' : ''}
                          {formatMinorUnits(e.amountMinor, e.currency)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Mark Payout Modal */}
        {markingPayout && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
                <h3 className="text-base font-bold text-slate-900">Mark Payout as Transferred</h3>
                <button onClick={() => setMarkingPayout(null)} className="p-1 rounded-md text-slate-400 hover:text-slate-600">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleMarkPayoutPaid} className="space-y-4 text-xs">
                <div>
                  <span className="text-slate-500 block mb-1">Transfer Amount</span>
                  <span className="font-mono text-lg font-bold text-slate-900">
                    {formatMinorUnits(markingPayout.amountMinor, markingPayout.currency)}
                  </span>
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Bank UTR / UPI Transaction Reference (Optional)
                  </label>
                  <input
                    type="text"
                    value={reference}
                    onChange={(e) => setReference(e.target.value)}
                    placeholder="e.g. UTR492819208129"
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 font-mono focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setMarkingPayout(null)}
                    className="px-4 py-2 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50"
                  >
                    {submitting ? 'Confirming...' : 'Confirm Bank Transfer'}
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
