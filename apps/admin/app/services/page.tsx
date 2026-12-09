'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Sparkles,
  Plus,
  Edit3,
  Clock,
  Tag,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import {
  VehicleSize,
  VehicleType,
  type Service,
  type ServiceAddon,
  type ServiceCategory,
} from '@autowra/shared-types';
import { api, formatInrMinor, getErrorMessage } from '../../lib/api';
import { AdminGuard } from '../../components/admin-guard';
import { Header } from '../../components/header';
import { ModalDialog } from '../../components/modal-dialog';

const CAR_SIZES = [
  VehicleSize.HATCHBACK,
  VehicleSize.SEDAN,
  VehicleSize.SUV,
  VehicleSize.MUV,
  VehicleSize.LUXURY,
];
const BIKE_SIZES = [
  VehicleSize.BIKE_SMALL,
  VehicleSize.BIKE_MEDIUM,
  VehicleSize.BIKE_LARGE,
];

export default function ServicesPage() {
  const [tab, setTab] = useState<'SERVICES' | 'CATEGORIES' | 'ADDONS'>('SERVICES');
  const [services, setServices] = useState<Service[]>([]);
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [addons, setAddons] = useState<ServiceAddon[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Service modal state
  const [serviceModalOpen, setServiceModalOpen] = useState(false);
  const [editingService, setEditingService] = useState<Service | null>(null);
  const [svcCategoryId, setSvcCategoryId] = useState('');
  const [svcSlug, setSvcSlug] = useState('');
  const [svcName, setSvcName] = useState('');
  const [svcShortDesc, setSvcShortDesc] = useState('');
  const [svcDesc, setSvcDesc] = useState('');
  const [svcVehicleType, setSvcVehicleType] = useState<VehicleType>(VehicleType.CAR);
  const [svcSizes, setSvcSizes] = useState<VehicleSize[]>(CAR_SIZES);
  const [svcBasePriceInr, setSvcBasePriceInr] = useState('499');
  const [svcSizePricesInr, setSvcSizePricesInr] = useState<Record<string, string>>({});
  const [svcTasks, setSvcTasks] = useState('Exterior foam wash\nMicrofibre dry\nTyre dressing');
  const [svcAddonIds, setSvcAddonIds] = useState<string[]>([]);
  const [svcDuration, setSvcDuration] = useState('45');
  const [svcTax, setSvcTax] = useState('18');
  const [svcPopular, setSvcPopular] = useState(false);
  const [svcActive, setSvcActive] = useState(true);

  // Category modal state
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<ServiceCategory | null>(null);
  const [catSlug, setCatSlug] = useState('');
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catVehicleType, setCatVehicleType] = useState<VehicleType>(VehicleType.CAR);
  const [catActive, setCatActive] = useState(true);

  // Addon modal state
  const [addonModalOpen, setAddonModalOpen] = useState(false);
  const [editingAddon, setEditingAddon] = useState<ServiceAddon | null>(null);
  const [addonSlug, setAddonSlug] = useState('');
  const [addonName, setAddonName] = useState('');
  const [addonDesc, setAddonDesc] = useState('');
  const [addonPriceInr, setAddonPriceInr] = useState('199');
  const [addonDuration, setAddonDuration] = useState('15');
  const [addonActive, setAddonActive] = useState(true);

  const [saving, setSaving] = useState(false);

  const fetchAll = useCallback(async () => {
    const [svcRes, catRes, addonRes] = await Promise.all([
      api.adminListServices(),
      api.adminListCategories(),
      api.adminListAddons(),
    ]);
    return {
      services: svcRes.items,
      categories: catRes.items,
      addons: addonRes.items,
    };
  }, []);

  useEffect(() => {
    let active = true;
    void fetchAll()
      .then((res) => {
        if (!active) return;
        setServices(res.services);
        setCategories(res.categories);
        setAddons(res.addons);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(getErrorMessage(err, 'Failed to load service catalog.'));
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
      setServices(res.services);
      setCategories(res.categories);
      setAddons(res.addons);
      setError(null);
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to refresh catalog.'));
    } finally {
      setLoading(false);
    }
  };

  const openNewService = () => {
    setEditingService(null);
    setSvcCategoryId(categories[0]?.id ?? '');
    setSvcSlug('');
    setSvcName('');
    setSvcShortDesc('');
    setSvcDesc('');
    setSvcVehicleType(VehicleType.CAR);
    setSvcSizes(CAR_SIZES);
    setSvcBasePriceInr('499');
    setSvcSizePricesInr({});
    setSvcTasks('High-pressure foam wash\nGlass & mirror polish\nMicrofibre dry');
    setSvcAddonIds([]);
    setSvcDuration('45');
    setSvcTax('18');
    setSvcPopular(false);
    setSvcActive(true);
    setServiceModalOpen(true);
  };

  const openEditService = (svc: Service) => {
    setEditingService(svc);
    setSvcCategoryId(svc.categoryId);
    setSvcSlug(svc.slug);
    setSvcName(svc.name);
    setSvcShortDesc(svc.shortDescription);
    setSvcDesc(svc.description);
    setSvcVehicleType(svc.vehicleType);
    setSvcSizes(svc.eligibleVehicleSizes);
    setSvcBasePriceInr(String(svc.basePriceMinor / 100));
    const map: Record<string, string> = {};
    for (const sp of svc.sizePrices) {
      map[sp.vehicleSize] = String(sp.priceMinor / 100);
    }
    setSvcSizePricesInr(map);
    setSvcTasks(svc.includedTasks.join('\n'));
    setSvcAddonIds(svc.addons.map((a) => a.id));
    setSvcDuration(String(svc.durationMinutes));
    setSvcTax(String(svc.taxPercent));
    setSvcPopular(svc.isPopular);
    setSvcActive(svc.isActive);
    setServiceModalOpen(true);
  };

  const handleSaveService = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const baseMinor = Math.round(Number(svcBasePriceInr) * 100);
      const tasks = svcTasks
        .split('\n')
        .map((s) => s.trim())
        .filter((s) => s.length >= 2);

      const payload = {
        categoryId: svcCategoryId,
        slug: svcSlug.trim().toLowerCase(),
        name: svcName.trim(),
        shortDescription: svcShortDesc.trim(),
        description: svcDesc.trim(),
        vehicleType: svcVehicleType,
        eligibleVehicleSizes: svcSizes,
        includedTasks: tasks,
        basePriceMinor: baseMinor,
        durationMinutes: Number(svcDuration),
        taxPercent: Number(svcTax),
        sizePrices: svcSizes.map((size) => ({
          vehicleSize: size,
          priceMinor: svcSizePricesInr[size]
            ? Math.round(Number(svcSizePricesInr[size]) * 100)
            : baseMinor,
        })),
        addonIds: svcAddonIds,
        isPopular: svcPopular,
        isActive: svcActive,
        sortOrder: editingService?.sortOrder ?? services.length + 1,
      };

      if (editingService) {
        await api.adminUpdateService(editingService.id, payload);
      } else {
        await api.adminCreateService(payload);
      }
      setServiceModalOpen(false);
      await reload();
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to save service.'));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleServiceActive = async (svc: Service) => {
    try {
      await api.adminUpdateService(svc.id, {
        categoryId: svc.categoryId,
        slug: svc.slug,
        name: svc.name,
        shortDescription: svc.shortDescription,
        description: svc.description,
        vehicleType: svc.vehicleType,
        eligibleVehicleSizes: svc.eligibleVehicleSizes,
        includedTasks: svc.includedTasks,
        basePriceMinor: svc.basePriceMinor,
        durationMinutes: svc.durationMinutes,
        taxPercent: svc.taxPercent,
        sizePrices: svc.sizePrices,
        addonIds: svc.addons.map((a) => a.id),
        isPopular: svc.isPopular,
        isActive: !svc.isActive,
        sortOrder: svc.sortOrder,
        imageUrl: svc.imageUrl ?? null,
      });
      await reload();
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to toggle service visibility.'));
    }
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        slug: catSlug.trim().toLowerCase(),
        name: catName.trim(),
        description: catDesc.trim(),
        vehicleType: catVehicleType,
        iconKey: catVehicleType === VehicleType.CAR ? 'car' : 'bike',
        isActive: catActive,
        sortOrder: editingCat?.sortOrder ?? categories.length + 1,
      };
      if (editingCat) {
        await api.adminUpdateCategory(editingCat.id, payload);
      } else {
        await api.adminCreateCategory(payload);
      }
      setCatModalOpen(false);
      await reload();
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to save category.'));
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAddon = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        slug: addonSlug.trim().toLowerCase(),
        name: addonName.trim(),
        description: addonDesc.trim(),
        priceMinor: Math.round(Number(addonPriceInr) * 100),
        durationMinutes: Number(addonDuration),
        isActive: addonActive,
      };
      if (editingAddon) {
        await api.adminUpdateAddon(editingAddon.id, payload);
      } else {
        await api.adminCreateAddon(payload);
      }
      setAddonModalOpen(false);
      await reload();
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to save add-on.'));
    } finally {
      setSaving(false);
    }
  };

  const sizePool = svcVehicleType === VehicleType.CAR ? CAR_SIZES : BIKE_SIZES;

  return (
    <AdminGuard>
      <Header
        title="Services, Categories & Add-ons"
        subtitle="Configure car & bike wash packages, vehicle-size pricing tiers & optional add-ons"
        onRefresh={() => void reload()}
        actions={
          <button
            type="button"
            onClick={() => {
              if (tab === 'SERVICES') openNewService();
              else if (tab === 'CATEGORIES') {
                setEditingCat(null);
                setCatSlug('');
                setCatName('');
                setCatDesc('');
                setCatVehicleType(VehicleType.CAR);
                setCatActive(true);
                setCatModalOpen(true);
              } else {
                setEditingAddon(null);
                setAddonSlug('');
                setAddonName('');
                setAddonDesc('');
                setAddonPriceInr('199');
                setAddonDuration('15');
                setAddonActive(true);
                setAddonModalOpen(true);
              }
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1668BE] hover:bg-blue-700 text-white text-xs font-semibold transition"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>
              {tab === 'SERVICES' ? 'New Service' : tab === 'CATEGORIES' ? 'New Category' : 'New Add-on'}
            </span>
          </button>
        }
      />

      <main className="p-8 space-y-6 max-w-7xl mx-auto w-full">
        {error ? (
          <div role="alert" className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm">
            {error}
          </div>
        ) : null}

        <div className="flex gap-2 bg-white p-1 rounded-xl border border-slate-200 w-fit shadow-xs">
          {(['SERVICES', 'CATEGORIES', 'ADDONS'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition ${
                tab === t ? 'bg-[#1668BE] text-white' : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              {t === 'SERVICES'
                ? `Services (${services.length})`
                : t === 'CATEGORIES'
                  ? `Categories (${categories.length})`
                  : `Add-ons (${addons.length})`}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="p-12 text-center text-sm text-slate-400">Loading catalog...</div>
        ) : tab === 'SERVICES' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {services.map((svc) => (
              <div
                key={svc.id}
                className={`bg-white rounded-xl border p-5 shadow-xs flex flex-col justify-between ${
                  svc.isActive ? 'border-slate-200' : 'border-slate-200 opacity-65'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 text-[11px] font-bold">
                      {svc.vehicleType} • {svc.categoryName}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleToggleServiceActive(svc)}
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-full inline-flex items-center gap-1 ${
                        svc.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {svc.isActive ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                      {svc.isActive ? 'Active' : 'Disabled'}
                    </button>
                  </div>
                  <h2 className="font-bold text-slate-900 text-base">{svc.name}</h2>
                  <p className="text-xs text-slate-500 mt-1 line-clamp-2">{svc.shortDescription}</p>

                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {svc.sizePrices.map((sp) => (
                      <span key={sp.vehicleSize} className="text-[11px] px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium">
                        {sp.vehicleSize}: {formatInrMinor(sp.priceMinor)}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                  <div className="flex items-center gap-3 text-xs text-slate-500">
                    <span className="font-bold text-slate-900 text-sm">Base {formatInrMinor(svc.basePriceMinor)}</span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {svc.durationMinutes}m
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => openEditService(svc)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Edit
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : tab === 'CATEGORIES' ? (
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
            <div tabIndex={0} role="region" aria-label="Service categories table" className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <caption className="sr-only">Service categories</caption>
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-500 uppercase">
                  <tr>
                    <th scope="col" className="px-6 py-3.5">Category</th>
                    <th scope="col" className="px-6 py-3.5">Slug</th>
                    <th scope="col" className="px-6 py-3.5">Vehicle Type</th>
                    <th scope="col" className="px-6 py-3.5">Status</th>
                    <th scope="col" className="px-6 py-3.5 text-right">Edit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {categories.map((cat) => (
                    <tr key={cat.id} className="hover:bg-slate-50">
                      <td className="px-6 py-3.5">
                        <p className="font-bold text-slate-900">{cat.name}</p>
                        <p className="text-xs text-slate-500">{cat.description}</p>
                      </td>
                      <td className="px-6 py-3.5 font-mono text-xs text-slate-600">{cat.slug}</td>
                      <td className="px-6 py-3.5 text-xs font-semibold">{cat.vehicleType}</td>
                      <td className="px-6 py-3.5 text-xs">
                        {cat.isActive ? (
                          <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-semibold">Active</span>
                        ) : (
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-500 font-semibold">Inactive</span>
                        )}
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCat(cat);
                            setCatSlug(cat.slug);
                            setCatName(cat.name);
                            setCatDesc(cat.description);
                            setCatVehicleType(cat.vehicleType);
                            setCatActive(cat.isActive);
                            setCatModalOpen(true);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700"
                        >
                          Edit
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
            <div tabIndex={0} role="region" aria-label="Service add-ons table" className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <caption className="sr-only">Service add-ons</caption>
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-500 uppercase">
                  <tr>
                    <th scope="col" className="px-6 py-3.5">Add-on</th>
                    <th scope="col" className="px-6 py-3.5">Price</th>
                    <th scope="col" className="px-6 py-3.5">Extra Time</th>
                    <th scope="col" className="px-6 py-3.5">Status</th>
                    <th scope="col" className="px-6 py-3.5 text-right">Edit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {addons.map((addon) => (
                    <tr key={addon.id} className="hover:bg-slate-50">
                      <td className="px-6 py-3.5">
                        <p className="font-bold text-slate-900 flex items-center gap-1.5">
                          <Tag className="w-3.5 h-3.5 text-blue-600" />
                          {addon.name}
                        </p>
                        <p className="text-xs text-slate-500">{addon.description}</p>
                      </td>
                      <td className="px-6 py-3.5 font-bold text-slate-900">{formatInrMinor(addon.priceMinor)}</td>
                      <td className="px-6 py-3.5 text-xs text-slate-600">+{addon.durationMinutes} min</td>
                      <td className="px-6 py-3.5 text-xs">
                        {addon.isActive ? (
                          <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-semibold">Active</span>
                        ) : (
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-500 font-semibold">Disabled</span>
                        )}
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingAddon(addon);
                            setAddonSlug(addon.slug);
                            setAddonName(addon.name);
                            setAddonDesc(addon.description);
                            setAddonPriceInr(String(addon.priceMinor / 100));
                            setAddonDuration(String(addon.durationMinutes));
                            setAddonActive(addon.isActive);
                            setAddonModalOpen(true);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700"
                        >
                          Edit
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>

      <ModalDialog
        open={serviceModalOpen}
        onClose={() => setServiceModalOpen(false)}
        title={editingService ? `Edit ${editingService.name}` : 'Create New Service'}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSaveService} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="svc-name" className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Service Name
              </label>
              <input
                id="svc-name"
                required
                minLength={3}
                value={svcName}
                onChange={(e) => setSvcName(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
            <div>
              <label htmlFor="svc-slug" className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Slug (lowercase-dashes)
              </label>
              <input
                id="svc-slug"
                required
                value={svcSlug}
                onChange={(e) => setSvcSlug(e.target.value)}
                placeholder="car-foam-detail"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-mono"
              />
            </div>
            <div>
              <label htmlFor="svc-cat" className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Category
              </label>
              <select
                id="svc-cat"
                required
                value={svcCategoryId}
                onChange={(e) => setSvcCategoryId(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.vehicleType})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="svc-vtype" className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Vehicle Type
              </label>
              <select
                id="svc-vtype"
                value={svcVehicleType}
                onChange={(e) => {
                  const vt = e.target.value as VehicleType;
                  setSvcVehicleType(vt);
                  setSvcSizes(vt === VehicleType.CAR ? CAR_SIZES : BIKE_SIZES);
                }}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white"
              >
                <option value={VehicleType.CAR}>Car</option>
                <option value={VehicleType.BIKE}>Bike / Two-Wheeler</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="svc-short" className="block text-xs font-bold uppercase text-slate-600 mb-1">
              Short Tagline
            </label>
            <input
              id="svc-short"
              required
              minLength={5}
              value={svcShortDesc}
              onChange={(e) => setSvcShortDesc(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
            />
          </div>

          <div>
            <label htmlFor="svc-desc" className="block text-xs font-bold uppercase text-slate-600 mb-1">
              Full Description
            </label>
            <textarea
              id="svc-desc"
              required
              minLength={10}
              rows={2}
              value={svcDesc}
              onChange={(e) => setSvcDesc(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="svc-base" className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Base Price (INR)
              </label>
              <input
                id="svc-base"
                type="number"
                required
                min={0}
                value={svcBasePriceInr}
                onChange={(e) => setSvcBasePriceInr(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
            <div>
              <label htmlFor="svc-dur" className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Duration (Min)
              </label>
              <input
                id="svc-dur"
                type="number"
                required
                min={15}
                max={600}
                value={svcDuration}
                onChange={(e) => setSvcDuration(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
            <div>
              <label htmlFor="svc-tax" className="block text-xs font-bold uppercase text-slate-600 mb-1">
                GST (%)
              </label>
              <input
                id="svc-tax"
                type="number"
                required
                min={0}
                max={50}
                value={svcTax}
                onChange={(e) => setSvcTax(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
          </div>

          <div>
            <p className="text-xs font-bold uppercase text-slate-600 mb-2">Vehicle Size Tiers & Pricing (INR)</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {sizePool.map((sz) => {
                const checked = svcSizes.includes(sz);
                return (
                  <div key={sz} className="p-2 rounded-lg border border-slate-200 bg-slate-50 space-y-1">
                    <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) =>
                          setSvcSizes((prev) =>
                            e.target.checked ? [...prev, sz] : prev.filter((item) => item !== sz),
                          )
                        }
                      />
                      {sz}
                    </label>
                    {checked ? (
                      <input
                        type="number"
                        min={0}
                        placeholder={svcBasePriceInr}
                        value={svcSizePricesInr[sz] ?? ''}
                        onChange={(e) =>
                          setSvcSizePricesInr((prev) => ({ ...prev, [sz]: e.target.value }))
                        }
                        className="w-full px-2 py-1 border border-slate-200 rounded text-xs bg-white"
                      />
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>

          <div>
            <label htmlFor="svc-tasks" className="block text-xs font-bold uppercase text-slate-600 mb-1">
              Included Tasks (one per line)
            </label>
            <textarea
              id="svc-tasks"
              rows={3}
              value={svcTasks}
              onChange={(e) => setSvcTasks(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
            />
          </div>

          <div>
            <p className="text-xs font-bold uppercase text-slate-600 mb-1.5">Compatible Add-ons</p>
            <div className="flex flex-wrap gap-2">
              {addons.map((a) => (
                <label
                  key={a.id}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200 text-xs"
                >
                  <input
                    type="checkbox"
                    checked={svcAddonIds.includes(a.id)}
                    onChange={(e) =>
                      setSvcAddonIds((prev) =>
                        e.target.checked ? [...prev, a.id] : prev.filter((id) => id !== a.id),
                      )
                    }
                  />
                  {a.name} ({formatInrMinor(a.priceMinor)})
                </label>
              ))}
            </div>
          </div>

          <div className="flex gap-4">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
              <input type="checkbox" checked={svcPopular} onChange={(e) => setSvcPopular(e.target.checked)} />
              Mark Popular
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
              <input type="checkbox" checked={svcActive} onChange={(e) => setSvcActive(e.target.checked)} />
              Active in Catalog
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setServiceModalOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || svcSizes.length === 0}
              className="px-4 py-2 text-xs font-semibold bg-[#1668BE] hover:bg-blue-700 text-white rounded-lg flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{saving ? 'Saving...' : 'Save Service'}</span>
            </button>
          </div>
        </form>
      </ModalDialog>

      <ModalDialog
        open={catModalOpen}
        onClose={() => setCatModalOpen(false)}
        title={editingCat ? `Edit Category • ${editingCat.name}` : 'New Service Category'}
      >
        <form onSubmit={handleSaveCategory} className="space-y-4">
          <div>
            <label htmlFor="cat-name" className="block text-xs font-bold uppercase text-slate-600 mb-1">
              Category Name
            </label>
            <input
              id="cat-name"
              required
              minLength={2}
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
            />
          </div>
          <div>
            <label htmlFor="cat-slug" className="block text-xs font-bold uppercase text-slate-600 mb-1">
              Slug
            </label>
            <input
              id="cat-slug"
              required
              value={catSlug}
              onChange={(e) => setCatSlug(e.target.value)}
              placeholder="car-detailing"
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-mono"
            />
          </div>
          <div>
            <label htmlFor="cat-vtype" className="block text-xs font-bold uppercase text-slate-600 mb-1">
              Vehicle Type
            </label>
            <select
              id="cat-vtype"
              value={catVehicleType}
              onChange={(e) => setCatVehicleType(e.target.value as VehicleType)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white"
            >
              <option value={VehicleType.CAR}>CAR</option>
              <option value={VehicleType.BIKE}>BIKE</option>
            </select>
          </div>
          <div>
            <label htmlFor="cat-desc" className="block text-xs font-bold uppercase text-slate-600 mb-1">
              Description
            </label>
            <textarea
              id="cat-desc"
              required
              minLength={5}
              rows={2}
              value={catDesc}
              onChange={(e) => setCatDesc(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
            />
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
            <input type="checkbox" checked={catActive} onChange={(e) => setCatActive(e.target.checked)} />
            Category Active
          </label>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCatModalOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-xs font-semibold bg-[#1668BE] hover:bg-blue-700 text-white rounded-lg"
            >
              {saving ? 'Saving...' : 'Save Category'}
            </button>
          </div>
        </form>
      </ModalDialog>

      <ModalDialog
        open={addonModalOpen}
        onClose={() => setAddonModalOpen(false)}
        title={editingAddon ? `Edit Add-on • ${editingAddon.name}` : 'New Service Add-on'}
      >
        <form onSubmit={handleSaveAddon} className="space-y-4">
          <div>
            <label htmlFor="addon-name" className="block text-xs font-bold uppercase text-slate-600 mb-1">
              Add-on Name
            </label>
            <input
              id="addon-name"
              required
              minLength={3}
              value={addonName}
              onChange={(e) => setAddonName(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
            />
          </div>
          <div>
            <label htmlFor="addon-slug" className="block text-xs font-bold uppercase text-slate-600 mb-1">
              Slug
            </label>
            <input
              id="addon-slug"
              required
              value={addonSlug}
              onChange={(e) => setAddonSlug(e.target.value)}
              placeholder="engine-bay-clean"
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-mono"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="addon-price" className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Price (INR)
              </label>
              <input
                id="addon-price"
                type="number"
                required
                min={0}
                value={addonPriceInr}
                onChange={(e) => setAddonPriceInr(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
            <div>
              <label htmlFor="addon-dur" className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Duration (Min)
              </label>
              <input
                id="addon-dur"
                type="number"
                required
                min={0}
                max={300}
                value={addonDuration}
                onChange={(e) => setAddonDuration(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
          </div>
          <div>
            <label htmlFor="addon-desc" className="block text-xs font-bold uppercase text-slate-600 mb-1">
              Description
            </label>
            <textarea
              id="addon-desc"
              required
              minLength={5}
              rows={2}
              value={addonDesc}
              onChange={(e) => setAddonDesc(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
            />
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
            <input type="checkbox" checked={addonActive} onChange={(e) => setAddonActive(e.target.checked)} />
            Add-on Active
          </label>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAddonModalOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-xs font-semibold bg-[#1668BE] hover:bg-blue-700 text-white rounded-lg"
            >
              {saving ? 'Saving...' : 'Save Add-on'}
            </button>
          </div>
        </form>
      </ModalDialog>
    </AdminGuard>
  );
}
