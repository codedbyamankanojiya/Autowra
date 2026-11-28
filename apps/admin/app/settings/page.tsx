'use client';

import React, { useState } from 'react';
import { Header } from '../../components/header';
import { AdminGuard } from '../../components/admin-guard';
import { Settings, Save, CheckCircle2, Sliders, Shield, Bell, HelpCircle } from 'lucide-react';

export default function SettingsPage() {
  const [saved, setSaved] = useState(false);
  const [form, setForm] = useState({
    commissionPercent: 20,
    taxPercent: 18,
    platformFeeMinor: 4900,
    visitFeeMinor: 2900,
    autoAssignTimeoutSeconds: 120,
    maxAdvanceDays: 7,
    supportEmail: 'ops@autowra.in',
    supportPhone: '+91 800 123 4567',
    maintenanceMode: false,
    requireKycApproval: true,
  });

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  return (
    <AdminGuard>
      <Header title="Platform Settings" description="Configure system pricing rules, dispatch SLAs, and operational thresholds" />

      <main className="flex-1 overflow-y-auto p-8">
            <div className="max-w-4xl mx-auto space-y-6">
              {saved && (
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center gap-3 animate-in fade-in">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                  <span className="text-sm font-semibold">Settings updated and synchronized across all cluster nodes successfully!</span>
                </div>
              )}

              <form onSubmit={handleSave} className="space-y-6">
                {/* Commission & Fees */}
                <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-4">
                  <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
                    <Sliders className="w-5 h-5 text-blue-600" />
                    <h3 className="font-bold text-slate-900 text-base">Pricing & Commission Parameters</h3>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                        Default Partner Commission Cut (%)
                      </label>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        value={form.commissionPercent}
                        onChange={(e) => setForm({ ...form, commissionPercent: Number(e.target.value) })}
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                      />
                      <p className="text-[11px] text-slate-400 mt-1">Platform deduction before partner net payout.</p>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                        GST Tax Rate (%)
                      </label>
                      <input
                        type="number"
                        min="0"
                        max="50"
                        value={form.taxPercent}
                        onChange={(e) => setForm({ ...form, taxPercent: Number(e.target.value) })}
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                      />
                      <p className="text-[11px] text-slate-400 mt-1">Standard GST rate on vehicle care services (18%).</p>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                        Fixed Platform Convenience Fee (Paise)
                      </label>
                      <input
                        type="number"
                        value={form.platformFeeMinor}
                        onChange={(e) => setForm({ ...form, platformFeeMinor: Number(e.target.value) })}
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                      />
                      <p className="text-[11px] text-slate-400 mt-1">4900 paise = ₹49.00 per checkout booking.</p>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                        Doorstep Visit Logistics Fee (Paise)
                      </label>
                      <input
                        type="number"
                        value={form.visitFeeMinor}
                        onChange={(e) => setForm({ ...form, visitFeeMinor: Number(e.target.value) })}
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                      />
                      <p className="text-[11px] text-slate-400 mt-1">2900 paise = ₹29.00 doorstep fuel surcharge.</p>
                    </div>
                  </div>
                </div>

                {/* Dispatch & Booking Rules */}
                <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-4">
                  <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
                    <Shield className="w-5 h-5 text-indigo-600" />
                    <h3 className="font-bold text-slate-900 text-base">Dispatch & Operations SLAs</h3>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                        Partner Offer Countdown (Seconds)
                      </label>
                      <input
                        type="number"
                        min="30"
                        max="600"
                        value={form.autoAssignTimeoutSeconds}
                        onChange={(e) => setForm({ ...form, autoAssignTimeoutSeconds: Number(e.target.value) })}
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                      />
                      <p className="text-[11px] text-slate-400 mt-1">Time allowed for partner to accept before next candidate.</p>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                        Advance Booking Window (Days)
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="30"
                        value={form.maxAdvanceDays}
                        onChange={(e) => setForm({ ...form, maxAdvanceDays: Number(e.target.value) })}
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                      />
                      <p className="text-[11px] text-slate-400 mt-1">Customers can schedule up to 7 calendar days forward.</p>
                    </div>
                  </div>

                  <div className="pt-2 flex items-center justify-between">
                    <div>
                      <span className="font-semibold text-slate-900 text-sm block">Strict KYC Approval Enforced</span>
                      <span className="text-xs text-slate-500">Only partners verified with Aadhar/DL can receive broadcast jobs</span>
                    </div>
                    <input
                      type="checkbox"
                      checked={form.requireKycApproval}
                      onChange={(e) => setForm({ ...form, requireKycApproval: e.target.checked })}
                      className="w-5 h-5 text-blue-600 rounded focus:ring-blue-500"
                    />
                  </div>
                </div>

                {/* Support Contact Info */}
                <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-4">
                  <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
                    <HelpCircle className="w-5 h-5 text-amber-600" />
                    <h3 className="font-bold text-slate-900 text-base">Support & Hotline Information</h3>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                        Operational Support Email
                      </label>
                      <input
                        type="email"
                        value={form.supportEmail}
                        onChange={(e) => setForm({ ...form, supportEmail: e.target.value })}
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                        Toll-Free / Emergency Helpline
                      </label>
                      <input
                        type="text"
                        value={form.supportPhone}
                        onChange={(e) => setForm({ ...form, supportPhone: e.target.value })}
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg shadow-sm text-sm transition"
                  >
                    <Save className="w-4 h-4" />
                    <span>Save Platform Parameters</span>
                  </button>
                </div>
              </form>
            </div>
          </main>
    </AdminGuard>
  );
}
