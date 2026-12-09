'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Tag, Plus, Edit3, Power, Repeat, CheckCircle2 } from 'lucide-react';
import {
  CouponType,
  VehicleType,
  type Coupon,
  type SubscriptionPlan,
} from '@autowra/shared-types';
import { api, formatInrMinor, getErrorMessage } from '../../lib/api';
import { AdminGuard } from '../../components/admin-guard';
import { Header } from '../../components/header';
import { ModalDialog } from '../../components/modal-dialog';

export default function CouponsPage() {
  const [tab, setTab] = useState<'COUPONS' | 'PLANS'>('COUPONS');
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Coupon modal state
  const [couponModalOpen, setCouponModalOpen] = useState(false);
  const [editingCoupon, setEditingCoupon] = useState<Coupon | null>(null);
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState<CouponType>(CouponType.FLAT);
  const [valueInput, setValueInput] = useState('150');
  const [maxDiscountInr, setMaxDiscountInr] = useState('');
  const [minOrderInr, setMinOrderInr] = useState('499');
  const [vehicleFilter, setVehicleFilter] = useState<string>('ALL');
  const [firstBookingOnly, setFirstBookingOnly] = useState(false);
  const [startsDate, setStartsDate] = useState('');
  const [endsDate, setEndsDate] = useState('');
  const [isActive, setIsActive] = useState(true);

  // Plan modal state
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<SubscriptionPlan | null>(null);
  const [planSlug, setPlanSlug] = useState('');
  const [planName, setPlanName] = useState('');
  const [planDesc, setPlanDesc] = useState('');
  const [planPriceInr, setPlanPriceInr] = useState('1499');
  const [planValidityDays, setPlanValidityDays] = useState('30');
  const [planVisits, setPlanVisits] = useState('4');
  const [planVehicleType, setPlanVehicleType] = useState<VehicleType>(VehicleType.CAR);
  const [planServiceSlugs, setPlanServiceSlugs] = useState('complete-car-wash');
  const [planBenefits, setPlanBenefits] = useState('Four scheduled exterior & interior washes\nPriority morning slots');
  const [planActive, setPlanActive] = useState(true);

  const [saving, setSaving] = useState(false);

  const fetchAll = useCallback(async () => {
    const [couponsRes, plansRes] = await Promise.all([
      api.adminListCoupons({ page: 1, pageSize: 100 }),
      api.adminListPlans(),
    ]);
    return { coupons: couponsRes.items, plans: plansRes.items };
  }, []);

  useEffect(() => {
    let active = true;
    void fetchAll()
      .then((res) => {
        if (!active) return;
        setCoupons(res.coupons);
        setPlans(res.plans);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(getErrorMessage(err, 'Failed to load coupons and plans.'));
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
      setCoupons(res.coupons);
      setPlans(res.plans);
      setError(null);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to reload promotions.'));
    } finally {
      setLoading(false);
    }
  };

  const openNewCoupon = () => {
    setEditingCoupon(null);
    setCode('');
    setTitle('');
    setDescription('');
    setType(CouponType.FLAT);
    setValueInput('150');
    setMaxDiscountInr('');
    setMinOrderInr('499');
    setVehicleFilter('ALL');
    setFirstBookingOnly(false);
    setStartsDate(new Date().toISOString().slice(0, 10));
    setEndsDate('');
    setIsActive(true);
    setCouponModalOpen(true);
  };

  const openEditCoupon = (c: Coupon) => {
    setEditingCoupon(c);
    setCode(c.code);
    setTitle(c.title);
    setDescription(c.description);
    setType(c.type);
    setValueInput(c.type === CouponType.FLAT ? String(c.value / 100) : String(c.value));
    setMaxDiscountInr(c.maxDiscountMinor !== null ? String(c.maxDiscountMinor / 100) : '');
    setMinOrderInr(String(c.minOrderMinor / 100));
    setVehicleFilter(c.appliesToVehicleType ?? 'ALL');
    setFirstBookingOnly(c.firstBookingOnly);
    setStartsDate(c.startsAt.slice(0, 10));
    setEndsDate(c.endsAt ? c.endsAt.slice(0, 10) : '');
    setIsActive(c.isActive);
    setCouponModalOpen(true);
  };

  const handleSaveCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const numericVal = Number(valueInput);
      const value = type === CouponType.FLAT ? Math.round(numericVal * 100) : Math.round(numericVal);
      const payload = {
        code: code.trim().toUpperCase(),
        title: title.trim(),
        description: description.trim(),
        type,
        value,
        maxDiscountMinor: maxDiscountInr.trim() ? Math.round(Number(maxDiscountInr) * 100) : null,
        minOrderMinor: Math.round(Number(minOrderInr) * 100),
        appliesToVehicleType: vehicleFilter === 'ALL' ? null : (vehicleFilter as VehicleType),
        firstBookingOnly,
        isActive,
        startsAt: startsDate.trim()
          ? new Date(`${startsDate}T00:00:00.000Z`).toISOString()
          : new Date().toISOString(),
        endsAt: endsDate.trim() ? new Date(`${endsDate}T23:59:59.000Z`).toISOString() : null,
      };
      if (editingCoupon) {
        await api.adminUpdateCoupon(editingCoupon.id, payload);
        setNotice(`Updated coupon ${payload.code}.`);
      } else {
        await api.adminCreateCoupon(payload);
        setNotice(`Created coupon ${payload.code}.`);
      }
      setCouponModalOpen(false);
      await reload();
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to save coupon.'));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleCoupon = async (c: Coupon) => {
    try {
      await api.adminUpdateCoupon(c.id, {
        code: c.code,
        title: c.title,
        description: c.description,
        type: c.type,
        value: c.value,
        maxDiscountMinor: c.maxDiscountMinor,
        minOrderMinor: c.minOrderMinor,
        appliesToVehicleType: c.appliesToVehicleType,
        firstBookingOnly: c.firstBookingOnly,
        isActive: !c.isActive,
        startsAt: c.startsAt,
        endsAt: c.endsAt,
        usageLimitTotal: c.usageLimitTotal,
        usageLimitPerCustomer: c.usageLimitPerCustomer,
      });
      await reload();
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to toggle coupon state.'));
    }
  };

  const openNewPlan = () => {
    setEditingPlan(null);
    setPlanSlug('');
    setPlanName('');
    setPlanDesc('');
    setPlanPriceInr('1499');
    setPlanValidityDays('30');
    setPlanVisits('4');
    setPlanVehicleType(VehicleType.CAR);
    setPlanServiceSlugs('complete-car-wash');
    setPlanBenefits('Four doorstep washes per cycle\nPriority slot selection');
    setPlanActive(true);
    setPlanModalOpen(true);
  };

  const openEditPlan = (p: SubscriptionPlan) => {
    setEditingPlan(p);
    setPlanSlug(p.slug);
    setPlanName(p.name);
    setPlanDesc(p.description);
    setPlanPriceInr(String(p.priceMinor / 100));
    setPlanValidityDays(String(p.validityDays));
    setPlanVisits(String(p.visitAllowance));
    setPlanVehicleType(p.vehicleType);
    setPlanServiceSlugs(p.eligibleServiceSlugs.join(', '));
    setPlanBenefits(p.benefits.join('\n'));
    setPlanActive(p.isActive);
    setPlanModalOpen(true);
  };

  const handleSavePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const slugs = planServiceSlugs
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const benefits = planBenefits
        .split('\n')
        .map((b) => b.trim())
        .filter((b) => b.length >= 2);
      await api.adminUpsertPlan(
        {
          slug: planSlug.trim().toLowerCase(),
          name: planName.trim(),
          description: planDesc.trim(),
          priceMinor: Math.round(Number(planPriceInr) * 100),
          validityDays: Number(planValidityDays),
          visitAllowance: Number(planVisits),
          vehicleType: planVehicleType,
          eligibleServiceSlugs: slugs,
          benefits,
          isActive: planActive,
          sortOrder: editingPlan?.sortOrder ?? plans.length + 1,
        },
        editingPlan?.id,
      );
      setPlanModalOpen(false);
      setNotice(`Saved subscription plan "${planName.trim()}".`);
      await reload();
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to save subscription plan.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminGuard>
      <Header
        title="Promos, Coupons & Wash Plans"
        subtitle="Manage discount codes, flat/percentage caps & recurring subscription memberships"
        onRefresh={() => void reload()}
        actions={
          <button
            type="button"
            onClick={() => (tab === 'COUPONS' ? openNewCoupon() : openNewPlan())}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1668BE] hover:bg-blue-700 text-white text-xs font-semibold transition"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{tab === 'COUPONS' ? 'Create Coupon' : 'Create Plan'}</span>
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

        <div className="flex gap-2 bg-white p-1 rounded-xl border border-slate-200 w-fit shadow-xs">
          <button
            type="button"
            onClick={() => setTab('COUPONS')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition ${
              tab === 'COUPONS' ? 'bg-[#1668BE] text-white' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            Promo Coupons ({coupons.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('PLANS')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition ${
              tab === 'PLANS' ? 'bg-[#1668BE] text-white' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            Subscription Plans ({plans.length})
          </button>
        </div>

        {loading ? (
          <div className="p-12 text-center text-sm text-slate-400">Loading promotions...</div>
        ) : tab === 'COUPONS' ? (
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div tabIndex={0} role="region" aria-label="Promo coupons table" className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <caption className="sr-only">Promotional coupon codes</caption>
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-500 uppercase">
                  <tr>
                    <th scope="col" className="px-6 py-3.5">Code & Title</th>
                    <th scope="col" className="px-6 py-3.5">Discount Rule</th>
                    <th scope="col" className="px-6 py-3.5">Eligibility</th>
                    <th scope="col" className="px-6 py-3.5">Usage</th>
                    <th scope="col" className="px-6 py-3.5">Status</th>
                    <th scope="col" className="px-6 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {coupons.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50">
                      <td className="px-6 py-4">
                        <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold px-2.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-100">
                          <Tag className="w-3 h-3" />
                          {c.code}
                        </span>
                        <p className="font-semibold text-slate-900 mt-1">{c.title}</p>
                      </td>
                      <td className="px-6 py-4 text-xs">
                        <p className="font-bold text-slate-900">
                          {c.type === CouponType.FLAT
                            ? `${formatInrMinor(c.value)} OFF`
                            : `${c.value}% OFF`}
                        </p>
                        <p className="text-slate-500">
                          Min order {formatInrMinor(c.minOrderMinor)}
                          {c.maxDiscountMinor !== null ? ` • Cap ${formatInrMinor(c.maxDiscountMinor)}` : ''}
                        </p>
                      </td>
                      <td className="px-6 py-4 text-xs text-slate-600">
                        {c.appliesToVehicleType || 'ALL VEHICLES'}
                        {c.firstBookingOnly ? ' • First Booking Only' : ''}
                      </td>
                      <td className="px-6 py-4 text-xs font-mono text-slate-700">
                        {c.usedCount} / {c.usageLimitTotal ?? '∞'}
                      </td>
                      <td className="px-6 py-4 text-xs">
                        <span
                          className={`px-2 py-0.5 rounded-full font-bold ${
                            c.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {c.isActive ? 'ACTIVE' : 'DISABLED'}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="inline-flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleToggleCoupon(c)}
                            className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700"
                            title={c.isActive ? 'Disable' : 'Enable'}
                          >
                            <Power className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditCoupon(c)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            Edit
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {plans.map((p) => (
              <div key={p.id} className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded">
                      <Repeat className="w-3 h-3" />
                      {p.vehicleType} • {p.visitAllowance} Washes / {p.validityDays}d
                    </span>
                    <h2 className="font-bold text-slate-900 text-base mt-1.5">{p.name}</h2>
                  </div>
                  <span className="font-bold text-slate-900 text-lg">{formatInrMinor(p.priceMinor)}</span>
                </div>
                <p className="text-xs text-slate-500">{p.description}</p>
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded ${
                      p.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {p.isActive ? 'ACTIVE' : 'INACTIVE'}
                  </span>
                  <button
                    type="button"
                    onClick={() => openEditPlan(p)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Edit Plan
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      <ModalDialog
        open={couponModalOpen}
        onClose={() => setCouponModalOpen(false)}
        title={editingCoupon ? `Edit Coupon • ${editingCoupon.code}` : 'Create Promo Coupon'}
      >
        <form onSubmit={handleSaveCoupon} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="coupon-code" className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Code
              </label>
              <input
                id="coupon-code"
                required
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="MONSOON25"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-mono uppercase"
              />
            </div>
            <div>
              <label htmlFor="coupon-type" className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Discount Type
              </label>
              <select
                id="coupon-type"
                value={type}
                onChange={(e) => setType(e.target.value as CouponType)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white"
              >
                <option value={CouponType.FLAT}>FLAT (Rupees Off)</option>
                <option value={CouponType.PERCENTAGE}>PERCENTAGE (% Off)</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="coupon-title" className="block text-xs font-bold uppercase text-slate-600 mb-1">
              Display Title
            </label>
            <input
              id="coupon-title"
              required
              minLength={3}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="₹150 off your wash"
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
            />
          </div>

          <div>
            <label htmlFor="coupon-desc" className="block text-xs font-bold uppercase text-slate-600 mb-1">
              Description
            </label>
            <input
              id="coupon-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="coupon-val" className="block text-xs font-bold uppercase text-slate-600 mb-1">
                {type === CouponType.FLAT ? 'Discount (INR)' : 'Discount (%)'}
              </label>
              <input
                id="coupon-val"
                type="number"
                required
                min={1}
                max={type === CouponType.PERCENTAGE ? 100 : 10000}
                value={valueInput}
                onChange={(e) => setValueInput(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
            <div>
              <label htmlFor="coupon-min" className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Min Order (INR)
              </label>
              <input
                id="coupon-min"
                type="number"
                required
                min={0}
                value={minOrderInr}
                onChange={(e) => setMinOrderInr(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
            <div>
              <label htmlFor="coupon-cap" className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Max Cap (INR)
              </label>
              <input
                id="coupon-cap"
                type="number"
                min={0}
                value={maxDiscountInr}
                onChange={(e) => setMaxDiscountInr(e.target.value)}
                placeholder="Optional"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="coupon-veh" className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Vehicle Scope
              </label>
              <select
                id="coupon-veh"
                value={vehicleFilter}
                onChange={(e) => setVehicleFilter(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white"
              >
                <option value="ALL">All Vehicles</option>
                <option value="CAR">Cars Only</option>
                <option value="BIKE">Bikes Only</option>
              </select>
            </div>
            <div>
              <label htmlFor="coupon-start" className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Starts
              </label>
              <input
                id="coupon-start"
                type="date"
                required
                value={startsDate}
                onChange={(e) => setStartsDate(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
            <div>
              <label htmlFor="coupon-end" className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Expires (Opt.)
              </label>
              <input
                id="coupon-end"
                type="date"
                value={endsDate}
                onChange={(e) => setEndsDate(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
          </div>

          <div className="flex gap-4">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={firstBookingOnly}
                onChange={(e) => setFirstBookingOnly(e.target.checked)}
              />
              First Booking Only
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
              <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
              Coupon Active
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCouponModalOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-xs font-semibold bg-[#1668BE] hover:bg-blue-700 text-white rounded-lg flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{saving ? 'Saving...' : 'Save Coupon'}</span>
            </button>
          </div>
        </form>
      </ModalDialog>

      <ModalDialog
        open={planModalOpen}
        onClose={() => setPlanModalOpen(false)}
        title={editingPlan ? `Edit Plan • ${editingPlan.name}` : 'Create Wash Subscription Plan'}
      >
        <form onSubmit={handleSavePlan} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="plan-name" className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Plan Name
              </label>
              <input
                id="plan-name"
                required
                minLength={3}
                value={planName}
                onChange={(e) => setPlanName(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
            <div>
              <label htmlFor="plan-slug" className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Slug
              </label>
              <input
                id="plan-slug"
                required
                value={planSlug}
                onChange={(e) => setPlanSlug(e.target.value)}
                placeholder="car-monthly-4"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-4 gap-3">
            <div>
              <label htmlFor="plan-price" className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Price (INR)
              </label>
              <input
                id="plan-price"
                type="number"
                required
                min={1}
                value={planPriceInr}
                onChange={(e) => setPlanPriceInr(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
            <div>
              <label htmlFor="plan-visits" className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Visits
              </label>
              <input
                id="plan-visits"
                type="number"
                required
                min={1}
                value={planVisits}
                onChange={(e) => setPlanVisits(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
            <div>
              <label htmlFor="plan-days" className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Validity (d)
              </label>
              <input
                id="plan-days"
                type="number"
                required
                min={7}
                value={planValidityDays}
                onChange={(e) => setPlanValidityDays(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
            <div>
              <label htmlFor="plan-vtype" className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Vehicle
              </label>
              <select
                id="plan-vtype"
                value={planVehicleType}
                onChange={(e) => setPlanVehicleType(e.target.value as VehicleType)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white"
              >
                <option value={VehicleType.CAR}>CAR</option>
                <option value={VehicleType.BIKE}>BIKE</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="plan-desc" className="block text-xs font-bold uppercase text-slate-600 mb-1">
              Description
            </label>
            <input
              id="plan-desc"
              required
              minLength={5}
              value={planDesc}
              onChange={(e) => setPlanDesc(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
            />
          </div>

          <div>
            <label htmlFor="plan-slugs" className="block text-xs font-bold uppercase text-slate-600 mb-1">
              Eligible Service Slugs (comma-separated)
            </label>
            <input
              id="plan-slugs"
              required
              value={planServiceSlugs}
              onChange={(e) => setPlanServiceSlugs(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-mono"
            />
          </div>

          <div>
            <label htmlFor="plan-benefits" className="block text-xs font-bold uppercase text-slate-600 mb-1">
              Benefits (one per line)
            </label>
            <textarea
              id="plan-benefits"
              rows={2}
              value={planBenefits}
              onChange={(e) => setPlanBenefits(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
            />
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
            <input type="checkbox" checked={planActive} onChange={(e) => setPlanActive(e.target.checked)} />
            Plan Active
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setPlanModalOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-xs font-semibold bg-[#1668BE] hover:bg-blue-700 text-white rounded-lg"
            >
              {saving ? 'Saving...' : 'Save Plan'}
            </button>
          </div>
        </form>
      </ModalDialog>
    </AdminGuard>
  );
}
