'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { LifeBuoy, MessageSquare, Send, Star, CheckCircle2 } from 'lucide-react';
import { SupportTicketStatus, type Review, type SupportTicket } from '@autowra/shared-types';
import { api, getErrorMessage } from '../../lib/api';
import { AdminGuard } from '../../components/admin-guard';
import { Header } from '../../components/header';
import { ModalDialog } from '../../components/modal-dialog';

export default function SupportPage() {
  const [tab, setTab] = useState<'TICKETS' | 'REVIEWS'>('TICKETS');
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedTicket, setSelectedTicket] = useState<SupportTicket | null>(null);
  const [replyText, setReplyText] = useState('');
  const [nextStatus, setNextStatus] = useState<SupportTicketStatus>(SupportTicketStatus.IN_PROGRESS);
  const [updating, setUpdating] = useState(false);

  const fetchAll = useCallback(async (status: string) => {
    const [ticketsRes, reviewsRes] = await Promise.all([
      api.adminListTickets({ page: 1, pageSize: 80, status: status || undefined }),
      api.adminListReviews({ page: 1, pageSize: 60 }),
    ]);
    return { tickets: ticketsRes.items, reviews: reviewsRes.items };
  }, []);

  useEffect(() => {
    let active = true;
    void fetchAll(statusFilter)
      .then((res) => {
        if (!active) return;
        setTickets(res.tickets);
        setReviews(res.reviews);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(getErrorMessage(err, 'Failed to load support queue.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [statusFilter, fetchAll]);

  const reload = async () => {
    setLoading(true);
    try {
      const res = await fetchAll(statusFilter);
      setTickets(res.tickets);
      setReviews(res.reviews);
      setError(null);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to refresh support queue.'));
    } finally {
      setLoading(false);
    }
  };

  const openTicket = (t: SupportTicket) => {
    setSelectedTicket(t);
    setNextStatus(t.status);
    setReplyText('');
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || !replyText.trim()) return;
    setUpdating(true);
    try {
      const updated = await api.adminReplyTicket(selectedTicket.id, replyText.trim());
      setSelectedTicket(updated);
      setReplyText('');
      setTickets((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to send support reply.'));
    } finally {
      setUpdating(false);
    }
  };

  const handleUpdateStatus = async () => {
    if (!selectedTicket) return;
    setUpdating(true);
    try {
      const updated = await api.adminUpdateTicket(selectedTicket.id, { status: nextStatus });
      setSelectedTicket(updated);
      setTickets((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to update ticket status.'));
    } finally {
      setUpdating(false);
    }
  };

  const statusBadge = (st: string) => {
    switch (st) {
      case 'RESOLVED':
      case 'CLOSED':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'IN_PROGRESS':
      case 'WAITING_CUSTOMER':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      default:
        return 'bg-amber-50 text-amber-800 border-amber-200';
    }
  };

  return (
    <AdminGuard>
      <Header
        title="Support Queue & Reviews"
        subtitle="Resolve customer & partner tickets and monitor service quality ratings"
        onRefresh={() => void reload()}
      />

      <main className="p-8 space-y-6 max-w-7xl mx-auto w-full">
        {error ? (
          <div role="alert" className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm">
            {error}
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex gap-2 bg-white p-1 rounded-xl border border-slate-200 shadow-xs">
            <button
              type="button"
              onClick={() => setTab('TICKETS')}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition ${
                tab === 'TICKETS' ? 'bg-[#1668BE] text-white' : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              Support Tickets ({tickets.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('REVIEWS')}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition ${
                tab === 'REVIEWS' ? 'bg-[#1668BE] text-white' : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              Customer Reviews ({reviews.length})
            </button>
          </div>

          {tab === 'TICKETS' ? (
            <select
              aria-label="Filter support ticket status"
              value={statusFilter}
              onChange={(e) => {
                setLoading(true);
                setStatusFilter(e.target.value);
              }}
              className="px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white"
            >
              <option value="">All Statuses</option>
              {Object.values(SupportTicketStatus).map((st) => (
                <option key={st} value={st}>
                  {st.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          ) : null}
        </div>

        {loading ? (
          <div className="p-12 text-center text-sm text-slate-400">Loading queue...</div>
        ) : tab === 'TICKETS' ? (
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div tabIndex={0} role="region" aria-label="Support tickets queue" className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <caption className="sr-only">Customer and partner support tickets</caption>
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-500 uppercase">
                  <tr>
                    <th scope="col" className="px-6 py-3.5">Ticket</th>
                    <th scope="col" className="px-6 py-3.5">Raised By</th>
                    <th scope="col" className="px-6 py-3.5">Category</th>
                    <th scope="col" className="px-6 py-3.5">Status</th>
                    <th scope="col" className="px-6 py-3.5 text-right">Respond</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {tickets.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-6 py-10 text-center text-slate-400">
                        No support tickets in this queue.
                      </td>
                    </tr>
                  ) : (
                    tickets.map((t) => (
                      <tr key={t.id} className="hover:bg-slate-50">
                        <td className="px-6 py-3.5">
                          <span className="font-mono text-xs font-bold text-blue-700">{t.reference}</span>
                          <p className="font-semibold text-slate-900">{t.subject}</p>
                        </td>
                        <td className="px-6 py-3.5 text-xs">
                          <p className="font-semibold text-slate-800">{t.createdByName || 'User'}</p>
                          <p className="text-slate-400">{t.createdByRole}</p>
                        </td>
                        <td className="px-6 py-3.5 text-xs text-slate-600">{t.category}</td>
                        <td className="px-6 py-3.5">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${statusBadge(
                              t.status,
                            )}`}
                          >
                            {t.status.replace(/_/g, ' ')}
                          </span>
                        </td>
                        <td className="px-6 py-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => openTicket(t)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                            Open ({t.messages.length})
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {reviews.length === 0 ? (
              <div className="col-span-full p-12 text-center text-sm text-slate-400 bg-white rounded-xl border border-slate-200">
                No customer reviews submitted yet.
              </div>
            ) : (
              reviews.map((r) => (
                <div key={r.id} className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 font-bold text-amber-600">
                      <Star className="w-4 h-4 fill-amber-400" />
                      <span>{r.rating}.0 / 5</span>
                    </div>
                    <span className="font-mono text-xs text-slate-400">{r.bookingReference || r.bookingId}</span>
                  </div>
                  <p className="text-sm text-slate-700">{r.comment || 'Customer rated without comment.'}</p>
                  <div className="text-xs text-slate-500 pt-1 flex justify-between">
                    <span>By {r.customerName || 'Customer'}</span>
                    <span>Partner: {r.partnerName || 'Unassigned'}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </main>

      <ModalDialog
        open={Boolean(selectedTicket)}
        onClose={() => setSelectedTicket(null)}
        title={selectedTicket ? `${selectedTicket.reference} • ${selectedTicket.subject}` : 'Support Ticket'}
        subtitle={
          selectedTicket
            ? `${selectedTicket.category} • Raised by ${selectedTicket.createdByName || selectedTicket.createdByRole}`
            : undefined
        }
        maxWidthClass="max-w-2xl"
      >
        {selectedTicket ? (
          <div className="space-y-4">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700">
              {selectedTicket.description}
            </div>

            <div className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 bg-white">
              <LifeBuoy className="w-4 h-4 text-blue-600 shrink-0" />
              <label htmlFor="ticket-status-select" className="text-xs font-bold uppercase text-slate-600">
                Status
              </label>
              <select
                id="ticket-status-select"
                value={nextStatus}
                onChange={(e) => setNextStatus(e.target.value as SupportTicketStatus)}
                className="flex-1 px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs bg-white"
              >
                {Object.values(SupportTicketStatus).map((st) => (
                  <option key={st} value={st}>
                    {st.replace(/_/g, ' ')}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={updating}
                onClick={() => void handleUpdateStatus()}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Save Status
              </button>
            </div>

            <div className="space-y-2.5 max-h-60 overflow-y-auto p-1">
              {selectedTicket.messages.map((m) => (
                <div
                  key={m.id}
                  className={`p-3 rounded-xl text-xs ${
                    m.authorRole === 'ADMIN'
                      ? 'bg-blue-50 border border-blue-100 ml-8'
                      : 'bg-slate-100 border border-slate-200 mr-8'
                  }`}
                >
                  <div className="flex justify-between font-bold text-slate-700 mb-1">
                    <span>
                      {m.authorName || m.authorRole} ({m.authorRole})
                    </span>
                    <span className="font-normal text-slate-400">
                      {new Date(m.createdAt).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <p className="text-slate-800 whitespace-pre-wrap">{m.body}</p>
                </div>
              ))}
            </div>

            <form onSubmit={handleSendReply} className="flex gap-2 pt-2 border-t border-slate-200">
              <input
                type="text"
                required
                aria-label="Reply to ticket"
                placeholder="Write a reply visible to the user..."
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                className="flex-1 px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
              <button
                type="submit"
                disabled={updating || !replyText.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1668BE] hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                Send
              </button>
            </form>
          </div>
        ) : null}
      </ModalDialog>
    </AdminGuard>
  );
}
