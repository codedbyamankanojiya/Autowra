'use client';

import React, { useEffect, useState } from 'react';
import {
  Search,
  UserCheck,
  ShieldAlert,
  CheckCircle,
  XCircle,
  FileText,
  X,
  Clock,
  MapPin,
  Star,
  Phone,
  Mail,
  AlertCircle,
} from 'lucide-react';
import type { AdminPartnerRow, PartnerProfile, PartnerStatus } from '@autowra/shared-types';
import { api } from '../../lib/api';
import { AdminGuard } from '../../components/admin-guard';
import { Header } from '../../components/header';

export default function PartnersPage() {
  const [partners, setPartners] = useState<AdminPartnerRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');

  // Selected partner for KYC drawer/modal
  const [inspectingPartner, setInspectingPartner] = useState<PartnerProfile | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [complianceNote, setComplianceNote] = useState('');
  const [submittingDecision, setSubmittingDecision] = useState(false);

  const fetchPartners = async () => {
    setLoading(true);
    try {
      const query: any = { pageSize: 50 };
      if (search.trim()) query.search = search.trim();
      if (statusFilter) query.status = statusFilter;

      const res = await api.adminListPartners(query);
      setPartners(res.items || []);
    } catch (err) {
      console.error('Failed to load partners:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPartners();
  }, [statusFilter]);

  const inspectPartner = async (partnerId: string) => {
    setLoadingProfile(true);
    try {
      const profile = await api.adminGetPartner(partnerId);
      setInspectingPartner(profile);
      setComplianceNote('');
    } catch (err) {
      alert('Failed to load partner details: ' + String(err));
    } finally {
      setLoadingProfile(false);
    }
  };

  const handleDocumentReview = async (documentId: string, decision: 'APPROVE' | 'REJECT') => {
    if (!inspectingPartner) return;
    try {
      const updated = await api.adminReviewPartnerDocument(inspectingPartner.id, documentId, {
        decision,
        note: decision === 'REJECT' ? 'Document image unclear or expired.' : undefined,
      });
      setInspectingPartner(updated);
      fetchPartners();
    } catch (err) {
      alert('Document review failed: ' + String(err));
    }
  };

  const handlePartnerDecision = async (decision: 'APPROVE' | 'REJECT') => {
    if (!inspectingPartner) return;
    setSubmittingDecision(true);
    try {
      const updated = await api.adminApprovePartner(inspectingPartner.id, {
        decision,
        note: complianceNote || undefined,
      });
      setInspectingPartner(updated);
      fetchPartners();
    } catch (err) {
      alert('Approval action failed: ' + String(err));
    } finally {
      setSubmittingDecision(false);
    }
  };

  return (
    <AdminGuard>
      <Header
        title="Partners & KYC Compliance"
        description="Verify washing professionals, review identity documents, and manage fleet"
        onRefresh={fetchPartners}
      />

      <main className="flex-1 p-8 space-y-6 max-w-7xl">
        {/* Filter bar */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-4 shadow-xs">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              fetchPartners();
            }}
            className="flex-1 min-w-[280px] max-w-md relative"
          >
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search partner name or phone..."
              className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-9 pr-3.5 py-2 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-blue-500 focus:bg-white transition"
            />
          </form>

          <div className="flex items-center gap-3">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 focus:outline-none focus:border-blue-500 transition"
            >
              <option value="">All Partner States</option>
              <option value="PENDING_VERIFICATION">Pending Verification (KYC)</option>
              <option value="APPROVED">Approved / Certified</option>
              <option value="REJECTED">Rejected</option>
              <option value="SUSPENDED">Suspended</option>
              <option value="DRAFT">Draft</option>
            </select>
          </div>
        </div>

        {/* Partners Table */}
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider">
                  <th className="p-3.5 pl-5">Partner Name</th>
                  <th className="p-3.5">Phone</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5">Duty</th>
                  <th className="p-3.5">Rating & Jobs</th>
                  <th className="p-3.5">Assigned Areas</th>
                  <th className="p-3.5">Pending Docs</th>
                  <th className="p-3.5 pr-5 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="p-12 text-center text-slate-400">
                      <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                      Loading partners fleet...
                    </td>
                  </tr>
                ) : partners.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-12 text-center text-slate-400">
                      No partners matching current filter.
                    </td>
                  </tr>
                ) : (
                  partners.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/70 transition">
                      <td className="p-3.5 pl-5 font-semibold text-slate-900">
                        {p.fullName}
                      </td>
                      <td className="p-3.5 font-mono text-slate-600">
                        {p.phone}
                      </td>
                      <td className="p-3.5">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                            p.status === 'APPROVED'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : p.status === 'PENDING_VERIFICATION'
                                ? 'bg-amber-50 text-amber-700 border border-amber-200 animate-pulse'
                                : p.status === 'REJECTED'
                                  ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                  : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {p.status}
                        </span>
                      </td>
                      <td className="p-3.5">
                        <span className="flex items-center gap-1.5 font-medium">
                          <span
                            className={`w-2 h-2 rounded-full ${p.isOnline ? 'bg-emerald-500' : 'bg-slate-300'}`}
                          />
                          {p.isOnline ? 'Online' : 'Offline'}
                        </span>
                      </td>
                      <td className="p-3.5">
                        <div className="font-semibold text-slate-800 flex items-center gap-1">
                          <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                          <span>{p.rating.toFixed(1)}</span>
                          <span className="text-slate-400 font-normal font-mono">({p.completedJobs} jobs)</span>
                        </div>
                      </td>
                      <td className="p-3.5 text-slate-600 max-w-xs truncate">
                        {p.areas.length > 0 ? p.areas.join(', ') : 'None'}
                      </td>
                      <td className="p-3.5 font-mono">
                        {p.pendingDocuments > 0 ? (
                          <span className="text-amber-600 font-semibold bg-amber-50 px-2 py-0.5 rounded">
                            {p.pendingDocuments} pending
                          </span>
                        ) : (
                          <span className="text-emerald-600">All reviewed</span>
                        )}
                      </td>
                      <td className="p-3.5 pr-5 text-center">
                        <button
                          onClick={() => inspectPartner(p.id)}
                          className="bg-slate-100 hover:bg-blue-50 hover:text-blue-600 font-semibold px-3 py-1 rounded text-xs transition"
                        >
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

        {/* KYC Inspection Modal */}
        {inspectingPartner && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-slate-100 max-h-[90vh] flex flex-col">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div>
                  <h3 className="text-base font-bold text-slate-900">{inspectingPartner.fullName}</h3>
                  <p className="text-xs text-slate-500 font-mono">{inspectingPartner.phone} • Status: {inspectingPartner.status}</p>
                </div>
                <button
                  onClick={() => setInspectingPartner(null)}
                  className="p-1 rounded-md text-slate-400 hover:text-slate-600"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto py-4 space-y-5 text-xs">
                {/* Details grid */}
                <div className="grid grid-cols-2 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                  <div>
                    <span className="text-slate-500 block">Experience</span>
                    <span className="font-semibold text-slate-800">{inspectingPartner.experienceYears} Years</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Vehicle</span>
                    <span className="font-semibold text-slate-800">{inspectingPartner.vehicleLabel ?? 'Not provided'}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Bank Account / UPI</span>
                    <span className="font-mono font-medium text-slate-800">
                      {inspectingPartner.upiId || inspectingPartner.maskedBankAccount || 'None'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Covered Areas</span>
                    <span className="font-semibold text-slate-800">
                      {inspectingPartner.serviceAreaNames?.join(', ') || 'None'}
                    </span>
                  </div>
                </div>

                {/* Documents section */}
                <div>
                  <h4 className="font-bold text-slate-900 mb-2 uppercase tracking-wider text-[11px]">
                    Uploaded KYC Verification Documents
                  </h4>
                  <div className="space-y-2">
                    {inspectingPartner.documents.length === 0 ? (
                      <p className="text-slate-400 italic">No KYC documents uploaded yet.</p>
                    ) : (
                      inspectingPartner.documents.map((doc) => (
                        <div
                          key={doc.id}
                          className="flex items-center justify-between p-3 rounded-lg border border-slate-200 bg-white"
                        >
                          <div className="flex items-center gap-3">
                            <FileText className="w-5 h-5 text-slate-500" />
                            <div>
                              <p className="font-semibold text-slate-900">{doc.type}</p>
                              <p className="text-[11px] text-slate-400 font-mono">{doc.fileName}</p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <span
                              className={`text-[11px] font-semibold px-2 py-0.5 rounded ${
                                doc.status === 'APPROVED'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : doc.status === 'REJECTED'
                                    ? 'bg-rose-50 text-rose-700'
                                    : 'bg-amber-50 text-amber-700'
                              }`}
                            >
                              {doc.status}
                            </span>
                            {doc.status !== 'APPROVED' && (
                              <button
                                onClick={() => handleDocumentReview(doc.id, 'APPROVE')}
                                className="px-2 py-1 rounded bg-emerald-600 text-white hover:bg-emerald-700 text-[11px]"
                              >
                                Approve
                              </button>
                            )}
                            {doc.status !== 'REJECTED' && (
                              <button
                                onClick={() => handleDocumentReview(doc.id, 'REJECT')}
                                className="px-2 py-1 rounded bg-rose-600 text-white hover:bg-rose-700 text-[11px]"
                              >
                                Reject
                              </button>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Overall Compliance Note */}
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Compliance Notes</label>
                  <textarea
                    value={complianceNote}
                    onChange={(e) => setComplianceNote(e.target.value)}
                    placeholder="Provide operational notes or reason for approval/rejection..."
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none focus:border-blue-500 h-16"
                  />
                </div>
              </div>

              {/* Modal footer decision buttons */}
              <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                <span className="text-xs text-slate-500">Decision records an immutable audit log.</span>
                <div className="flex items-center gap-2">
                  <button
                    disabled={submittingDecision}
                    onClick={() => handlePartnerDecision('REJECT')}
                    className="px-4 py-2 rounded-lg bg-rose-100 hover:bg-rose-200 text-rose-800 font-semibold transition"
                  >
                    Reject Applicant
                  </button>
                  <button
                    disabled={submittingDecision}
                    onClick={() => handlePartnerDecision('APPROVE')}
                    className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold transition"
                  >
                    Approve & Certify Partner
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </AdminGuard>
  );
}
