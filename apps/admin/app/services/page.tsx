'use client';

import React, { useEffect, useState } from 'react';
import { Sparkles, Plus, Edit2, Trash2, Check, X, Tag, Clock } from 'lucide-react';
import type { Service, ServiceAddon } from '@autowra/shared-types';
import { formatMinorUnits } from '@autowra/shared-types';
import { api } from '../../lib/api';
import { AdminGuard } from '../../components/admin-guard';
import { Header } from '../../components/header';

export default function ServicesPage() {
  const [services, setServices] = useState<Service[]>([]);
  const [addons, setAddons] = useState<ServiceAddon[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchCatalog = async () => {
    setLoading(true);
    try {
      const [srvRes, addonRes] = await Promise.all([
        api.adminListServices(),
        api.adminListAddons(),
      ]);
      setServices(srvRes.items || []);
      setAddons((addonRes.items as ServiceAddon[]) || []);
    } catch (err) {
      console.error('Failed to load services:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCatalog();
  }, []);

  const toggleServiceActive = async (service: Service) => {
    try {
      if (service.isActive) {
        await api.adminDeleteService(service.id);
      } else {
        await api.adminUpdateService(service.id, {
          categoryId: service.categoryId,
          slug: service.slug,
          name: service.name,
          shortDescription: service.shortDescription,
          description: service.description,
          vehicleType: service.vehicleType,
          eligibleVehicleSizes: service.eligibleVehicleSizes,
          includedTasks: service.includedTasks,
          basePriceMinor: service.basePriceMinor,
          durationMinutes: service.durationMinutes,
          taxPercent: service.taxPercent,
          sizePrices: service.sizePrices,
          addonIds: service.addons.map((a) => a.id),
          isPopular: service.isPopular,
          isActive: true,
          sortOrder: service.sortOrder,
          imageUrl: service.imageUrl,
        });
      }
      fetchCatalog();
    } catch (err) {
      alert('Failed to update service: ' + String(err));
    }
  };

  return (
    <AdminGuard>
      <Header
        title="Services & Pricing Catalog"
        description="Configure doorstep washing packages, vehicle size tiers, and add-on treatments"
        onRefresh={fetchCatalog}
      />

      <main className="flex-1 p-8 space-y-8 max-w-7xl">
        {/* Services Section */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">Wash & Detailing Packages</h2>
              <p className="text-xs text-slate-500">Live service packages shown on customer mobile app</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {loading ? (
              <div className="col-span-3 text-center py-12 text-slate-400">Loading catalog...</div>
            ) : services.length === 0 ? (
              <div className="col-span-3 text-center py-12 text-slate-400">No services created yet.</div>
            ) : (
              services.map((service) => (
                <div
                  key={service.id}
                  className={`bg-white rounded-xl border p-5 shadow-xs flex flex-col justify-between transition ${
                    service.isActive ? 'border-slate-200' : 'border-slate-200 opacity-60 bg-slate-50'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] uppercase font-mono font-bold px-2 py-0.5 rounded bg-blue-50 text-blue-700">
                          {service.vehicleType}
                        </span>
                        {service.isPopular && (
                          <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-amber-50 text-amber-700">
                            Popular
                          </span>
                        )}
                      </div>
                      <span className="text-xs font-mono font-bold text-slate-900">
                        {formatMinorUnits(service.basePriceMinor, 'INR')}
                      </span>
                    </div>

                    <h3 className="font-bold text-slate-900 text-sm mb-1">{service.name}</h3>
                    <p className="text-xs text-slate-500 line-clamp-2 mb-3">{service.shortDescription}</p>

                    <div className="flex items-center gap-3 text-xs text-slate-500 mb-3">
                      <span className="flex items-center gap-1 font-mono">
                        <Clock className="w-3.5 h-3.5" />
                        {service.durationMinutes} min
                      </span>
                      <span>•</span>
                      <span>Tax: {service.taxPercent}%</span>
                    </div>

                    {/* Included tasks checklist preview */}
                    <div className="space-y-1 mb-4 pt-3 border-t border-slate-100">
                      <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider block">
                        Included Tasks:
                      </span>
                      {service.includedTasks.slice(0, 3).map((task, idx) => (
                        <div key={idx} className="flex items-center gap-1.5 text-xs text-slate-600">
                          <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span className="truncate">{task}</span>
                        </div>
                      ))}
                      {service.includedTasks.length > 3 && (
                        <span className="text-[11px] text-slate-400 font-mono block">
                          +{service.includedTasks.length - 3} more tasks
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Footer actions */}
                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                    <span
                      className={`text-[11px] font-semibold ${
                        service.isActive ? 'text-emerald-600' : 'text-slate-400'
                      }`}
                    >
                      {service.isActive ? 'Active' : 'Inactive'}
                    </span>

                    <button
                      onClick={() => toggleServiceActive(service)}
                      className="text-xs font-medium px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
                    >
                      {service.isActive ? 'Deactivate' : 'Activate'}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Addons Section */}
        <div className="pt-6 border-t border-slate-200">
          <div className="mb-4">
            <h2 className="text-base font-bold text-slate-900">Catalogue Add-ons</h2>
            <p className="text-xs text-slate-500">Extra detailing treatments available during booking</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {addons.map((addon) => (
              <div key={addon.id} className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                <div className="flex items-center justify-between mb-1">
                  <h4 className="font-semibold text-xs text-slate-900">{addon.name}</h4>
                  <span className="font-mono text-xs font-bold text-blue-600">
                    {formatMinorUnits(addon.priceMinor, 'INR')}
                  </span>
                </div>
                <p className="text-xs text-slate-500 line-clamp-2">{addon.description}</p>
                <div className="mt-2 text-[11px] text-slate-400 font-mono">
                  Duration: +{addon.durationMinutes} min
                </div>
              </div>
            ))}
          </div>
        </div>
      </main>
    </AdminGuard>
  );
}
