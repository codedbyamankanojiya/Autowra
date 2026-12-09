'use client';

import React, { useEffect, useState } from 'react';
import { Save, CheckCircle2, Sliders, Clock, HelpCircle, AlertCircle } from 'lucide-react';
import type { BusinessSettings } from '@autowra/shared-types';
import { api, getErrorMessage } from '../../lib/api';
import { AdminGuard } from '../../components/admin-guard';
import { Header } from '../../components/header';

export default function SettingsPage() {
  const [form, setForm] = useState<BusinessSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void api
      .adminGetSettings()
      .then((settings) => {
        if (!active) return;
        setForm(settings);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(getErrorMessage(err, 'Failed to load business settings.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    setSavedMessage(null);
    setError(null);
    try {
      const updated = await api.adminUpdateSettings({
        taxPercent: form.taxPercent,
        platformCommissionPercent: form.platformCommissionPercent,
        platformFeeMinor: form.platformFeeMinor,
        visitFeeMinor: form.visitFeeMinor,
        cancellationWindowHours: form.cancellationWindowHours,
        cancellationFeePercent: form.cancellationFeePercent,
        rescheduleWindowHours: form.rescheduleWindowHours,
        maxReschedulesPerBooking: form.maxReschedulesPerBooking,
        assignmentOfferTtlSeconds: form.assignmentOfferTtlSeconds,
        maxConcurrentPartnerJobs: form.maxConcurrentPartnerJobs,
        supportPhone: form.supportPhone,
        supportEmail: form.supportEmail,
      });
      setForm(updated);
      setSavedMessage('Settings saved to database and applied across quotes, dispatches, and settlements.');
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to save business settings.'));
    } finally {
      setSaving(false);
    }
  };

  const updateField = <K extends keyof BusinessSettings>(key: K, value: BusinessSettings[K]) => {
    setForm((prev) => (prev ? { ...prev, [key]: value } : prev));
  };

  return (
    <AdminGuard>
      <Header
        title="Platform Settings"
        description="Server-authoritative pricing rules, cancellation policies, dispatch SLAs & support contacts"
      />

      <main className="flex-1 overflow-y-auto p-8">
        <div className="max-w-4xl mx-auto space-y-6">
          {savedMessage ? (
            <div
              role="status"
              aria-live="polite"
              className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center gap-3 text-sm font-medium"
            >
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <span>{savedMessage}</span>
            </div>
          ) : null}

          {error ? (
            <div
              role="alert"
              className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 flex items-center gap-3 text-sm font-medium"
            >
              <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
              <span>{error}</span>
            </div>
          ) : null}

          {loading || !form ? (
            <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-400">
              Loading platform configuration...
            </div>
          ) : (
            <form onSubmit={handleSave} className="space-y-6">
              <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 space-y-4">
                <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
                  <Sliders className="w-5 h-5 text-blue-600" />
                  <h2 className="font-bold text-slate-900 text-base">Pricing, Tax & Commission Parameters</h2>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="setting-commission" className="block text-xs font-bold text-slate-700 uppercase mb-1">
                      Default Partner Commission (%)
                    </label>
                    <input
                      id="setting-commission"
                      name="platformCommissionPercent"
                      type="number"
                      min={0}
                      max={100}
                      step="0.5"
                      required
                      value={form.platformCommissionPercent}
                      onChange={(e) => updateField('platformCommissionPercent', Number(e.target.value))}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                    />
                    <p className="text-[11px] text-slate-400 mt-1">Default platform share deducted from net partner jobs.</p>
                  </div>

                  <div>
                    <label htmlFor="setting-tax" className="block text-xs font-bold text-slate-700 uppercase mb-1">
                      GST Tax Rate (%)
                    </label>
                    <input
                      id="setting-tax"
                      name="taxPercent"
                      type="number"
                      min={0}
                      max={50}
                      step="0.5"
                      required
                      value={form.taxPercent}
                      onChange={(e) => updateField('taxPercent', Number(e.target.value))}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div>
                    <label htmlFor="setting-platform-fee" className="block text-xs font-bold text-slate-700 uppercase mb-1">
                      Platform Convenience Fee (Paise)
                    </label>
                    <input
                      id="setting-platform-fee"
                      name="platformFeeMinor"
                      type="number"
                      min={0}
                      required
                      value={form.platformFeeMinor}
                      onChange={(e) => updateField('platformFeeMinor', Number(e.target.value))}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                    />
                    <p className="text-[11px] text-slate-400 mt-1">Current: ₹{(form.platformFeeMinor / 100).toFixed(2)}</p>
                  </div>

                  <div>
                    <label htmlFor="setting-visit-fee" className="block text-xs font-bold text-slate-700 uppercase mb-1">
                      Doorstep Visit Fee (Paise)
                    </label>
                    <input
                      id="setting-visit-fee"
                      name="visitFeeMinor"
                      type="number"
                      min={0}
                      required
                      value={form.visitFeeMinor}
                      onChange={(e) => updateField('visitFeeMinor', Number(e.target.value))}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                    />
                    <p className="text-[11px] text-slate-400 mt-1">Current: ₹{(form.visitFeeMinor / 100).toFixed(2)}</p>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 space-y-4">
                <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
                  <Clock className="w-5 h-5 text-indigo-600" />
                  <h2 className="font-bold text-slate-900 text-base">Dispatch & Booking Policies</h2>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label htmlFor="setting-offer-ttl" className="block text-xs font-bold text-slate-700 uppercase mb-1">
                      Partner Offer Timeout (Sec)
                    </label>
                    <input
                      id="setting-offer-ttl"
                      name="assignmentOfferTtlSeconds"
                      type="number"
                      min={30}
                      max={900}
                      required
                      value={form.assignmentOfferTtlSeconds}
                      onChange={(e) => updateField('assignmentOfferTtlSeconds', Number(e.target.value))}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div>
                    <label htmlFor="setting-concurrent" className="block text-xs font-bold text-slate-700 uppercase mb-1">
                      Max Concurrent Partner Jobs
                    </label>
                    <input
                      id="setting-concurrent"
                      name="maxConcurrentPartnerJobs"
                      type="number"
                      min={1}
                      max={20}
                      required
                      value={form.maxConcurrentPartnerJobs}
                      onChange={(e) => updateField('maxConcurrentPartnerJobs', Number(e.target.value))}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div>
                    <label htmlFor="setting-max-reschedule" className="block text-xs font-bold text-slate-700 uppercase mb-1">
                      Max Reschedules / Booking
                    </label>
                    <input
                      id="setting-max-reschedule"
                      name="maxReschedulesPerBooking"
                      type="number"
                      min={0}
                      max={5}
                      required
                      value={form.maxReschedulesPerBooking}
                      onChange={(e) => updateField('maxReschedulesPerBooking', Number(e.target.value))}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div>
                    <label htmlFor="setting-cancel-window" className="block text-xs font-bold text-slate-700 uppercase mb-1">
                      Free Cancel Window (Hours)
                    </label>
                    <input
                      id="setting-cancel-window"
                      name="cancellationWindowHours"
                      type="number"
                      min={0}
                      max={72}
                      required
                      value={form.cancellationWindowHours}
                      onChange={(e) => updateField('cancellationWindowHours', Number(e.target.value))}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div>
                    <label htmlFor="setting-cancel-fee" className="block text-xs font-bold text-slate-700 uppercase mb-1">
                      Late Cancel Fee (%)
                    </label>
                    <input
                      id="setting-cancel-fee"
                      name="cancellationFeePercent"
                      type="number"
                      min={0}
                      max={100}
                      required
                      value={form.cancellationFeePercent}
                      onChange={(e) => updateField('cancellationFeePercent', Number(e.target.value))}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div>
                    <label htmlFor="setting-reschedule-window" className="block text-xs font-bold text-slate-700 uppercase mb-1">
                      Reschedule Window (Hours)
                    </label>
                    <input
                      id="setting-reschedule-window"
                      name="rescheduleWindowHours"
                      type="number"
                      min={0}
                      max={72}
                      required
                      value={form.rescheduleWindowHours}
                      onChange={(e) => updateField('rescheduleWindowHours', Number(e.target.value))}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 space-y-4">
                <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
                  <HelpCircle className="w-5 h-5 text-emerald-600" />
                  <h2 className="font-bold text-slate-900 text-base">Customer & Partner Support Desk</h2>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="setting-support-email" className="block text-xs font-bold text-slate-700 uppercase mb-1">
                      Support Contact Email
                    </label>
                    <input
                      id="setting-support-email"
                      name="supportEmail"
                      type="email"
                      required
                      value={form.supportEmail}
                      onChange={(e) => updateField('supportEmail', e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div>
                    <label htmlFor="setting-support-phone" className="block text-xs font-bold text-slate-700 uppercase mb-1">
                      Support Hotline
                    </label>
                    <input
                      id="setting-support-phone"
                      name="supportPhone"
                      type="tel"
                      required
                      value={form.supportPhone}
                      onChange={(e) => updateField('supportPhone', e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="bg-[#1668BE] hover:bg-blue-700 disabled:opacity-60 text-white px-6 py-2.5 rounded-xl font-bold text-sm flex items-center gap-2 shadow-sm transition"
                >
                  <Save className="w-4 h-4" />
                  <span>{saving ? 'Saving Settings...' : 'Save Business Settings'}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </main>
    </AdminGuard>
  );
}
