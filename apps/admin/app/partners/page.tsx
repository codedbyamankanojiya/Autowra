'use client';

import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  Search,
  UserCheck,
  ShieldCheck,
  ShieldAlert,
  Star,
  FileText,
  CheckCircle2,
  XCircle,
  Eye,
  Ban,
} from 'lucide-react';
import type { AdminPartnerRow, PartnerProfile } from '@autowra/shared-types';
import { api, getErrorMessage } from '../../lib/api';
import { AdminGuard } from '../../components/admin-guard';
import { Header } from '../../components/header';
import { ModalDialog } from '../../components/modal-dialog';

function PartnersContent() {
  const searchParams = useSearchParams();
  const initialStatus = searchParams.get('status') ?? '';

  const [partners, setPartners] = useState<AdminPartnerRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState(initialStatus);
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [selectedPartner, setSelectedPartner] = useState<PartnerProfile | null>(null);
  const [decisionNote, setDecisionNote] = useState('');
  const [acting, setActing] = useState(false);

  const [previewDoc, setPreviewDoc] = useState<{ title: string; url: string; mime: string } | null>(null);
  const previewUrlRef = useRef<string | null>(null);

  const fetchPartners = useCallback(async (status: string, search: string) => {
    const res = await api.adminListPartners({
      page: 1,
      pageSize: 100,
      status: status || undefined,
      search: search || undefined,
    });
    return res.items;
  }, []);

  useEffect(() => {
    let active = true;
    void fetchPartners(statusFilter, searchQuery)
      .then((items) => {
        if (!active) return;
        setPartners(items);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(getErrorMessage(err, 'Unable to load partners list.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [statusFilter, searchQuery, fetchPartners]);

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    };
  }, []);

  const clearPreview = () => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setPreviewDoc(null);
  };

  const reload = async () => {
    setLoading(true);
    try {
      setPartners(await fetchPartners(statusFilter, searchQuery));
      setError(null);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to refresh partners.'));
    } finally {
      setLoading(false);
    }
  };

  const openPartnerDetail = async (row: AdminPartnerRow) => {
    clearPreview();
    setDecisionNote('');
    setDetailOpen(true);
    setDetailLoading(true);
    setSelectedPartner(null);
    try {
      setSelectedPartner(await api.adminGetPartner(row.id));
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load partner KYC dossier.'));
      setDetailOpen(false);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleReviewDocument = async (documentId: string, decision: 'APPROVE' | 'REJECT') => {
    if (!selectedPartner) return;
    setActing(true);
    try {
      const updated = await api.adminReviewPartnerDocument(selectedPartner.id, documentId, {
        decision,
        note: decision === 'REJECT' ? decisionNote.trim() || 'Document unclear or invalid.' : undefined,
      });
      setSelectedPartner(updated);
      await reload();
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to update KYC document review.'));
    } finally {
      setActing(false);
    }
  };

  const handlePreviewDocument = async (partnerId: string, documentId: string, label: string) => {
    clearPreview();
    try {
      const blob = await api.adminDownloadPartnerDocument(partnerId, documentId);
      const url = URL.createObjectURL(blob);
      previewUrlRef.current = url;
      setPreviewDoc({ title: label, url, mime: blob.type || 'image/jpeg' });
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to load private KYC document.'));
    }
  };

  const handleApproveOrReject = async (decision: 'APPROVE' | 'REJECT') => {
    if (!selectedPartner) return;
    setActing(true);
    try {
      const updated = await api.adminApprovePartner(selectedPartner.id, {
        decision,
        note: decisionNote.trim() || undefined,
      });
      setSelectedPartner(updated);
      setNotice(`Partner ${updated.fullName} marked ${updated.status}.`);
      await reload();
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to update partner verification decision.'));
    } finally {
      setActing(false);
    }
  };

  const handleToggleSuspension = async (status: 'SUSPENDED' | 'APPROVED') => {
    if (!selectedPartner) return;
    const reason = status === 'SUSPENDED' ? decisionNote.trim() || 'Suspended by operations team.' : undefined;
    setActing(true);
    try {
      const updated = await api.adminUpdatePartnerStatus(selectedPartner.id, { status, reason });
      setSelectedPartner(updated);
      setNotice(`Partner ${updated.fullName} is now ${updated.status}.`);
      await reload();
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to update partner account status.'));
    } finally {
      setActing(false);
    }
  };

  const statusBadge = (status: string) => {
    switch (status) {
      case 'APPROVED':
        return 'bg-emerald-100 text-emerald-800 border-emerald-200';
      case 'PENDING_VERIFICATION':
        return 'bg-amber-100 text-amber-800 border-amber-200';
      case 'REJECTED':
      case 'SUSPENDED':
        return 'bg-red-100 text-red-800 border-red-200';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  return (
    <AdminGuard>
      <Header
        title="Partners & KYC Verification"
        subtitle="Inspect identity documents, approve technicians, manage service areas & handle suspensions"
        onRefresh={() => void reload()}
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

        <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-4 shadow-xs">
          <search className="w-full max-w-xl">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setLoading(true);
                setSearchQuery(searchInput.trim());
              }}
              className="flex flex-wrap items-center gap-3"
            >
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  aria-label="Search partners"
                  placeholder="Search name or phone..."
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-lg text-sm"
                />
              </div>

              <select
                aria-label="Filter partner status"
                value={statusFilter}
                onChange={(e) => {
                  setLoading(true);
                  setStatusFilter(e.target.value);
                }}
                className="px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white"
              >
                <option value="">All Statuses</option>
                <option value="PENDING_VERIFICATION">Pending KYC Review</option>
                <option value="APPROVED">Approved</option>
                <option value="REJECTED">Rejected</option>
                <option value="SUSPENDED">Suspended</option>
                <option value="DRAFT">Draft</option>
              </select>

              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#1668BE] hover:bg-blue-700 text-white text-xs font-semibold transition"
              >
                Filter
              </button>
            </form>
          </search>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div tabIndex={0} role="region" aria-label="Service partners directory" className="overflow-x-auto max-h-[600px]">
            <table className="w-full text-left border-collapse">
              <caption className="sr-only">Service partner accounts and verification state</caption>
              <thead className="sticky top-0 z-10 bg-slate-50 border-b border-slate-200">
                <tr className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <th scope="col" className="px-6 py-3.5">Partner</th>
                  <th scope="col" className="px-6 py-3.5">Service Areas</th>
                  <th scope="col" className="px-6 py-3.5">Performance</th>
                  <th scope="col" className="px-6 py-3.5">KYC Docs</th>
                  <th scope="col" className="px-6 py-3.5">Status</th>
                  <th scope="col" className="px-6 py-3.5 text-right">Review</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-12 text-center text-slate-400">
                      Loading partner fleet...
                    </td>
                  </tr>
                ) : partners.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-12 text-center text-slate-400">
                      No partners match this filter.
                    </td>
                  </tr>
                ) : (
                  partners.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/70 transition">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2.5">
                          <span
                            className={`w-2.5 h-2.5 rounded-full ${
                              p.isOnline ? 'bg-emerald-500 animate-pulse' : 'bg-slate-300'
                            }`}
                            title={p.isOnline ? 'Online' : 'Offline'}
                          />
                          <div>
                            <p className="font-bold text-slate-900">{p.fullName}</p>
                            <p className="text-xs text-slate-500 font-mono">{p.phone}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-xs text-slate-600">
                        {p.areas.length > 0 ? p.areas.join(', ') : 'None assigned'}
                      </td>
                      <td className="px-6 py-4 text-xs">
                        <div className="flex items-center gap-1 font-semibold text-slate-800">
                          <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400" />
                          <span>{p.rating.toFixed(1)}</span>
                        </div>
                        <p className="text-slate-400">{p.completedJobs} completed jobs</p>
                      </td>
                      <td className="px-6 py-4 text-xs">
                        {p.pendingDocuments > 0 ? (
                          <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-semibold">
                            {p.pendingDocuments} pending
                          </span>
                        ) : (
                          <span className="text-slate-500">All reviewed</span>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${statusBadge(
                            p.status,
                          )}`}
                        >
                          {p.status.replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <button
                          type="button"
                          onClick={() => void openPartnerDetail(p)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Inspect KYC
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      <ModalDialog
        open={detailOpen}
        onClose={() => {
          clearPreview();
          setDetailOpen(false);
        }}
        title={selectedPartner ? selectedPartner.fullName : 'Partner KYC Dossier'}
        subtitle={
          selectedPartner
            ? `${selectedPartner.phone} • ${selectedPartner.status.replace(/_/g, ' ')}`
            : undefined
        }
        maxWidthClass="max-w-3xl"
      >
        {detailLoading || !selectedPartner ? (
          <div className="py-12 text-center text-sm text-slate-400">Loading partner dossier...</div>
        ) : (
          <div className="space-y-6 text-sm">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs">
              <div className="space-y-1">
                <p>
                  <span className="font-bold text-slate-500">Experience:</span> {selectedPartner.experienceYears} years
                </p>
                <p>
                  <span className="font-bold text-slate-500">Vehicle:</span>{' '}
                  {selectedPartner.vehicleLabel || 'Not specified'}
                </p>
                <p>
                  <span className="font-bold text-slate-500">Areas:</span>{' '}
                  {selectedPartner.serviceAreaNames.join(', ') || 'None'}
                </p>
              </div>
              <div className="space-y-1">
                <p>
                  <span className="font-bold text-slate-500">Bank Account:</span>{' '}
                  {selectedPartner.maskedBankAccount || 'Not provided'}
                </p>
                <p>
                  <span className="font-bold text-slate-500">UPI ID:</span> {selectedPartner.upiId || 'Not provided'}
                </p>
                <p>
                  <span className="font-bold text-slate-500">Completed / Cancelled:</span>{' '}
                  {selectedPartner.completedJobs} / {selectedPartner.cancelledJobs}
                </p>
              </div>
            </div>

            <div>
              <h2 className="text-xs font-bold uppercase text-slate-500 mb-3 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5" />
                Submitted KYC Documents ({selectedPartner.documents.length})
              </h2>

              {selectedPartner.documents.length === 0 ? (
                <p className="text-xs text-slate-400">No KYC documents uploaded yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {selectedPartner.documents.map((doc) => (
                    <div
                      key={doc.id}
                      className="p-3.5 rounded-xl border border-slate-200 bg-white flex flex-wrap items-center justify-between gap-3"
                    >
                      <div>
                        <p className="font-bold text-xs text-slate-900">
                          {doc.type.replace(/_/g, ' ')} • <span className="font-mono text-slate-500">{doc.fileName}</span>
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Status: <span className="font-semibold">{doc.status}</span>
                          {doc.reviewNote ? ` • Note: ${doc.reviewNote}` : ''}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handlePreviewDocument(selectedPartner.id, doc.id, doc.type)}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700"
                        >
                          Preview
                        </button>
                        <button
                          type="button"
                          disabled={acting}
                          onClick={() => void handleReviewDocument(doc.id, 'APPROVE')}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold inline-flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Pass
                        </button>
                        <button
                          type="button"
                          disabled={acting}
                          onClick={() => void handleReviewDocument(doc.id, 'REJECT')}
                          className="px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold inline-flex items-center gap-1"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Reject
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {previewDoc ? (
              <div className="border border-blue-200 rounded-xl p-4 bg-blue-50/40 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800">{previewDoc.title}</span>
                  <button
                    type="button"
                    onClick={clearPreview}
                    className="text-xs text-slate-500 hover:text-slate-800 underline"
                  >
                    Close preview
                  </button>
                </div>
                {previewDoc.mime.startsWith('image/') ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={previewDoc.url}
                    alt={`${previewDoc.title} preview`}
                    className="max-h-72 rounded-lg border border-slate-200 bg-white mx-auto"
                  />
                ) : (
                  <a
                    href={previewDoc.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 text-xs font-semibold text-blue-700 underline"
                  >
                    Open KYC file in new tab
                  </a>
                )}
              </div>
            ) : null}

            <div className="pt-4 border-t border-slate-200 space-y-3">
              <div>
                <label htmlFor="partner-review-note" className="block text-xs font-bold uppercase text-slate-600 mb-1">
                  Compliance Decision / Rejection / Suspension Note
                </label>
                <input
                  id="partner-review-note"
                  type="text"
                  value={decisionNote}
                  onChange={(e) => setDecisionNote(e.target.value)}
                  placeholder="Optional approval note, or reason for rejection/suspension..."
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                />
              </div>

              <div className="flex flex-wrap justify-between gap-2">
                <div className="flex gap-2">
                  {selectedPartner.status === 'APPROVED' ? (
                    <button
                      type="button"
                      disabled={acting}
                      onClick={() => void handleToggleSuspension('SUSPENDED')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-semibold"
                    >
                      <Ban className="w-3.5 h-3.5" />
                      Suspend Partner
                    </button>
                  ) : selectedPartner.status === 'SUSPENDED' ? (
                    <button
                      type="button"
                      disabled={acting}
                      onClick={() => void handleToggleSuspension('APPROVED')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-semibold"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Reactivate Partner
                    </button>
                  ) : null}
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={acting}
                    onClick={() => void handleApproveOrReject('REJECT')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-semibold"
                  >
                    <ShieldAlert className="w-3.5 h-3.5" />
                    Reject Application
                  </button>
                  <button
                    type="button"
                    disabled={acting}
                    onClick={() => void handleApproveOrReject('APPROVE')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    Approve Partner
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </ModalDialog>
    </AdminGuard>
  );
}

export default function PartnersPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-slate-400">Loading partner directory...</div>}>
      <PartnersContent />
    </Suspense>
  );
}
