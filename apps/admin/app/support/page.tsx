'use client';

import React, { useEffect, useState } from 'react';
import { LifeBuoy, MessageSquare, Send, CheckCircle, Clock, X, User } from 'lucide-react';
import type { SupportTicket } from '@autowra/shared-types';
import { api } from '../../lib/api';
import { AdminGuard } from '../../components/admin-guard';
import { Header } from '../../components/header';

export default function SupportPage() {
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');

  // Selected ticket drawer/chat
  const [activeTicket, setActiveTicket] = useState<SupportTicket | null>(null);
  const [replyBody, setReplyBody] = useState('');
  const [internalNote, setInternalNote] = useState('');
  const [sendingReply, setSendingReply] = useState(false);

  const fetchTickets = async () => {
    setLoading(true);
    try {
      const res = await api.adminListTickets({
        status: statusFilter || undefined,
        pageSize: 50,
      });
      setTickets(res.items || []);
      if (activeTicket) {
        const refreshed = res.items.find((t) => t.id === activeTicket.id);
        if (refreshed) setActiveTicket(refreshed);
      }
    } catch (err) {
      console.error('Failed to load tickets:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTickets();
  }, [statusFilter]);

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTicket || !replyBody.trim()) return;
    setSendingReply(true);
    try {
      const updated = await api.adminReplyTicket(activeTicket.id, replyBody.trim());
      setActiveTicket(updated);
      setReplyBody('');
      fetchTickets();
    } catch (err) {
      alert('Failed to send reply: ' + String(err));
    } finally {
      setSendingReply(false);
    }
  };

  const handleUpdateStatus = async (status: string) => {
    if (!activeTicket) return;
    try {
      const updated = await api.adminUpdateTicket(activeTicket.id, {
        status,
        note: internalNote.trim() || undefined,
      });
      setActiveTicket(updated);
      setInternalNote('');
      fetchTickets();
    } catch (err) {
      alert('Failed to update status: ' + String(err));
    }
  };

  return (
    <AdminGuard>
      <Header
        title="Customer Support Queue"
        description="Handle customer grievances, service complaints, and booking inquiries"
        onRefresh={fetchTickets}
      />

      <main className="flex-1 p-8 space-y-6 max-w-7xl">
        {/* Filter bar */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-3">
            <span className="text-xs font-semibold text-slate-500">Filter By Status:</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-xs text-slate-700 focus:outline-none focus:border-blue-500"
            >
              <option value="">All Tickets</option>
              <option value="OPEN">Open (New)</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="WAITING_CUSTOMER">Waiting Customer</option>
              <option value="RESOLVED">Resolved</option>
              <option value="CLOSED">Closed</option>
            </select>
          </div>
          <span className="text-xs font-mono text-slate-400">{tickets.length} tickets in queue</span>
        </div>

        {/* Tickets and Chat split view */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Ticket list */}
          <div className="lg:col-span-1 bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs max-h-[700px] flex flex-col">
            <div className="p-3.5 border-b border-slate-100 bg-slate-50 text-xs font-bold text-slate-600 uppercase">
              Inbox Threads
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
              {loading ? (
                <div className="p-8 text-center text-slate-400 text-xs">Loading tickets...</div>
              ) : tickets.length === 0 ? (
                <div className="p-8 text-center text-slate-400 text-xs">No support tickets found.</div>
              ) : (
                tickets.map((t) => (
                  <div
                    key={t.id}
                    onClick={() => setActiveTicket(t)}
                    className={`p-4 cursor-pointer transition text-xs ${
                      activeTicket?.id === t.id ? 'bg-blue-50/80 border-l-4 border-blue-600' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-mono text-slate-500">{t.reference}</span>
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded ${
                          t.status === 'RESOLVED' || t.status === 'CLOSED'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {t.status}
                      </span>
                    </div>

                    <h4 className="font-bold text-slate-900 line-clamp-1 mb-1">{t.subject}</h4>
                    <p className="text-slate-500 line-clamp-2 text-[11px] mb-2">{t.description}</p>

                    <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono">
                      <span>{t.createdByName ?? 'Customer'}</span>
                      <span>{new Date(t.updatedAt).toLocaleDateString()}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Chat thread / message inspector */}
          <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs flex flex-col max-h-[700px]">
            {activeTicket ? (
              <>
                {/* Header */}
                <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-blue-600">{activeTicket.reference}</span>
                      <span className="text-xs px-2 py-0.5 rounded bg-slate-200 text-slate-700 font-medium">
                        {activeTicket.category}
                      </span>
                    </div>
                    <h3 className="font-bold text-sm text-slate-900 mt-0.5">{activeTicket.subject}</h3>
                  </div>

                  <div className="flex items-center gap-2">
                    {activeTicket.status !== 'RESOLVED' && (
                      <button
                        onClick={() => handleUpdateStatus('RESOLVED')}
                        className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-medium rounded text-xs transition"
                      >
                        Mark Resolved
                      </button>
                    )}
                    {activeTicket.status !== 'CLOSED' && (
                      <button
                        onClick={() => handleUpdateStatus('CLOSED')}
                        className="px-2.5 py-1 bg-slate-200 hover:bg-slate-300 text-slate-700 font-medium rounded text-xs transition"
                      >
                        Close
                      </button>
                    )}
                  </div>
                </div>

                {/* Messages Feed */}
                <div className="flex-1 p-4 overflow-y-auto space-y-3 bg-slate-50/50">
                  {/* Initial description */}
                  <div className="p-3.5 bg-white rounded-lg border border-slate-200 text-xs shadow-2xs">
                    <div className="font-semibold text-slate-800 mb-1 flex items-center justify-between">
                      <span>{activeTicket.createdByName ?? 'Customer'} (Original Complaint)</span>
                      <span className="text-[10px] text-slate-400 font-mono">
                        {new Date(activeTicket.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-slate-600 leading-relaxed">{activeTicket.description}</p>
                  </div>

                  {/* Messages */}
                  {activeTicket.messages.map((m) => {
                    const isAdmin = m.authorRole === 'ADMIN';
                    return (
                      <div
                        key={m.id}
                        className={`flex flex-col ${isAdmin ? 'items-end' : 'items-start'}`}
                      >
                        <div
                          className={`max-w-md p-3.5 rounded-xl text-xs shadow-2xs ${
                            isAdmin
                              ? 'bg-blue-600 text-white rounded-br-xs'
                              : 'bg-white text-slate-800 border border-slate-200 rounded-bl-xs'
                          }`}
                        >
                          <div className={`font-semibold mb-1 text-[11px] ${isAdmin ? 'text-blue-100' : 'text-slate-500'}`}>
                            {m.authorName ?? (isAdmin ? 'Operations Staff' : 'Customer')}
                          </div>
                          <p className="leading-relaxed whitespace-pre-wrap">{m.body}</p>
                          <div className={`text-[9px] mt-1 text-right font-mono ${isAdmin ? 'text-blue-200' : 'text-slate-400'}`}>
                            {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Reply Form */}
                <form onSubmit={handleSendReply} className="p-3.5 border-t border-slate-200 bg-white flex gap-2">
                  <input
                    type="text"
                    required
                    value={replyBody}
                    onChange={(e) => setReplyBody(e.target.value)}
                    placeholder="Type official response to customer..."
                    className="flex-1 bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2 text-xs text-slate-800 focus:outline-none focus:border-blue-500 focus:bg-white"
                  />
                  <button
                    type="submit"
                    disabled={sendingReply}
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 transition disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Send Reply</span>
                  </button>
                </form>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center text-slate-400 text-xs p-12">
                Select a ticket from the inbox to read messages and respond.
              </div>
            )}
          </div>
        </div>
      </main>
    </AdminGuard>
  );
}
