'use client';

import React, { useEffect, useState } from 'react';
import { Tag, Plus, CheckCircle, XCircle, X, Calendar } from 'lucide-react';
import type { Coupon } from '@autowra/shared-types';
import { formatMinorUnits } from '@autowra/shared-types';
import { api } from '../../lib/api';
import { AdminGuard } from '../../components/admin-guard';
import { Header } from '../../components/header';

export default function CouponsPage() {
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [loading, setLoading] = useState(true);

  // New Coupon Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState<'PERCENTAGE' | 'FLAT'>('PERCENTAGE');
  const [value, setValue] = useState(15);
  const [minOrder, setMinOrder] = useState(29900);
  const [maxDiscount, setMaxDiscount] = useState<number | ''>(10000);
  const [firstBookingOnly, setFirstBookingOnly] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const fetchCoupons = async () => {
    setLoading(true);
    try {
      const res = await api.adminListCoupons({ pageSize: 50 });
      setCoupons(res.items || []);
    } catch (err) {
      console.error('Failed to load coupons:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCoupons();
  }, []);

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.adminCreateCoupon({
        code: code.trim().toUpperCase(),
        title,
        description,
        type,
        value,
        minOrderMinor: minOrder,
        maxDiscountMinor: maxDiscount ? Number(maxDiscount) : null,
        firstBookingOnly,
        isActive: true,
        startsAt: new Date().toISOString(),
      });
      setShowAddModal(false);
      setCode('');
      setTitle('');
      setDescription('');
      fetchCoupons();
    } catch (err: any) {
      alert('Failed to create coupon: ' + (err?.message || String(err)));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AdminGuard>
      <Header
        title="Promotions & Coupons"
        description="Manage customer discount codes, welcome offers, and redemption restrictions"
        onRefresh={fetchCoupons}
        actions={
          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold px-3 py-1.5 rounded-lg text-xs transition shadow-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create Promo Code</span>
          </button>
        }
      />

      <main className="flex-1 p-8 space-y-6 max-w-7xl">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {loading ? (
            <div className="col-span-3 text-center py-12 text-slate-400">Loading coupons...</div>
          ) : coupons.length === 0 ? (
            <div className="col-span-3 text-center py-12 text-slate-400">No promo coupons created.</div>
          ) : (
            coupons.map((coupon) => (
              <div key={coupon.id} className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between mb-2">
                    <span className="font-mono font-bold text-sm tracking-wide bg-blue-50 text-blue-700 border border-blue-200 px-2.5 py-1 rounded-md">
                      {coupon.code}
                    </span>
                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded ${
                        coupon.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {coupon.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </div>

                  <h3 className="font-bold text-slate-900 text-sm mb-1">{coupon.title}</h3>
                  <p className="text-xs text-slate-500 mb-3">{coupon.description}</p>

                  <div className="space-y-1.5 pt-3 border-t border-slate-100 text-xs text-slate-600">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Discount:</span>
                      <span className="font-semibold text-slate-900">
                        {coupon.type === 'PERCENTAGE' ? `${coupon.value}% off` : formatMinorUnits(coupon.value, 'INR')}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Min Order:</span>
                      <span className="font-mono">{formatMinorUnits(coupon.minOrderMinor, 'INR')}</span>
                    </div>
                    {coupon.maxDiscountMinor && (
                      <div className="flex justify-between">
                        <span className="text-slate-400">Cap:</span>
                        <span className="font-mono">{formatMinorUnits(coupon.maxDiscountMinor, 'INR')}</span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span className="text-slate-400">Redeemed:</span>
                      <span className="font-mono font-medium text-blue-600">{coupon.usedCount} times</span>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Create Coupon Modal */}
        {showAddModal && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
                <h3 className="text-base font-bold text-slate-900">Create Promotional Coupon</h3>
                <button onClick={() => setShowAddModal(false)} className="p-1 rounded-md text-slate-400 hover:text-slate-600">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleCreateCoupon} className="space-y-4 text-xs">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Coupon Code (Uppercase)</label>
                  <input
                    required
                    type="text"
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    placeholder="e.g. MONSOON20"
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 font-mono font-bold focus:outline-none focus:border-blue-500 uppercase"
                  />
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">Campaign Title</label>
                  <input
                    required
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. 20% Off Monsoon Special"
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">Discount Type</label>
                    <select
                      value={type}
                      onChange={(e) => setType(e.target.value as any)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none focus:border-blue-500"
                    >
                      <option value="PERCENTAGE">Percentage (%)</option>
                      <option value="FLAT">Flat Minor (Paise)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">Value ({type === 'PERCENTAGE' ? '%' : 'Paise'})</label>
                    <input
                      required
                      type="number"
                      value={value}
                      onChange={(e) => setValue(Number(e.target.value))}
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none focus:border-blue-500 font-mono"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">Min Order (Paise)</label>
                    <input
                      required
                      type="number"
                      value={minOrder}
                      onChange={(e) => setMinOrder(Number(e.target.value))}
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none focus:border-blue-500 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">Max Cap (Paise, opt)</label>
                    <input
                      type="number"
                      value={maxDiscount}
                      onChange={(e) => setMaxDiscount(e.target.value === '' ? '' : Number(e.target.value))}
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none focus:border-blue-500 font-mono"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2 cursor-pointer pt-2">
                  <input
                    type="checkbox"
                    checked={firstBookingOnly}
                    onChange={(e) => setFirstBookingOnly(e.target.checked)}
                    className="rounded border-slate-300 text-blue-600"
                  />
                  <span className="text-slate-700 font-medium">Valid only for customer's first booking</span>
                </label>

                <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="px-4 py-2 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-4 py-2 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-50"
                  >
                    {submitting ? 'Creating...' : 'Create Promo Code'}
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
