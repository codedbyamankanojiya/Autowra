'use client';

import React, { useEffect, useState } from 'react';
import { MapPin, Plus, CheckCircle, XCircle, X } from 'lucide-react';
import type { ServiceArea } from '@autowra/shared-types';
import { api } from '../../lib/api';
import { AdminGuard } from '../../components/admin-guard';
import { Header } from '../../components/header';

export default function AreasPage() {
  const [areas, setAreas] = useState<ServiceArea[]>([]);
  const [loading, setLoading] = useState(true);

  // New Area Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [postalCodesStr, setPostalCodesStr] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchAreas = async () => {
    setLoading(true);
    try {
      const res = await api.adminListAreas();
      setAreas(res.items || []);
    } catch (err) {
      console.error('Failed to load service areas:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAreas();
  }, []);

  const handleCreateArea = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const postalCodes = postalCodesStr
        .split(',')
        .map((p) => p.trim())
        .filter((p) => /^\d{6}$/.test(p));

      if (postalCodes.length === 0) {
        alert('Please provide at least one valid 6-digit Indian PIN code.');
        setSubmitting(false);
        return;
      }

      await api.adminCreateArea({
        name,
        city,
        state,
        postalCodes,
        status: 'ACTIVE',
      });
      setShowAddModal(false);
      setName('');
      setCity('');
      setState('');
      setPostalCodesStr('');
      fetchAreas();
    } catch (err: any) {
      alert('Failed to add area: ' + (err?.message || String(err)));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AdminGuard>
      <Header
        title="Service Areas & Geofences"
        description="Manage serviceable metropolitan regions, coverage boundaries, and active PIN codes"
        onRefresh={fetchAreas}
        actions={
          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold px-3 py-1.5 rounded-lg text-xs transition shadow-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Coverage Area</span>
          </button>
        }
      />

      <main className="flex-1 p-8 space-y-6 max-w-7xl">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {loading ? (
            <div className="col-span-3 text-center py-12 text-slate-400">Loading service areas...</div>
          ) : areas.length === 0 ? (
            <div className="col-span-3 text-center py-12 text-slate-400">No coverage areas defined.</div>
          ) : (
            areas.map((area) => (
              <div key={area.id} className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between mb-2">
                    <div className="p-2 rounded-lg bg-blue-50 text-blue-600">
                      <MapPin className="w-4 h-4" />
                    </div>
                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded ${
                        area.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {area.isActive ? 'Serviceable' : 'Paused'}
                    </span>
                  </div>

                  <h3 className="font-bold text-slate-900 text-sm mb-1">{area.name}</h3>
                  <p className="text-xs text-slate-500 mb-3">{area.city}, {area.state}</p>

                  <div className="pt-3 border-t border-slate-100">
                    <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider block mb-1.5">
                      Covered PIN Codes ({area.postalCodes.length})
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {area.postalCodes.slice(0, 8).map((pin) => (
                        <span key={pin} className="px-2 py-0.5 bg-slate-50 border border-slate-200 rounded text-[11px] font-mono text-slate-700">
                          {pin}
                        </span>
                      ))}
                      {area.postalCodes.length > 8 && (
                        <span className="text-[11px] text-slate-400 font-mono self-center">
                          +{area.postalCodes.length - 8} more
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Add Area Modal */}
        {showAddModal && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
                <h3 className="text-base font-bold text-slate-900">Add Service Coverage Area</h3>
                <button onClick={() => setShowAddModal(false)} className="p-1 rounded-md text-slate-400 hover:text-slate-600">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleCreateArea} className="space-y-4 text-xs">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Area / Cluster Name</label>
                  <input
                    required
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Koramangala & Indiranagar"
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">City</label>
                    <input
                      required
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="e.g. Bengaluru"
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">State</label>
                    <input
                      required
                      type="text"
                      value={state}
                      onChange={(e) => setState(e.target.value)}
                      placeholder="e.g. Karnataka"
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Postal PIN Codes (comma-separated, 6-digits)
                  </label>
                  <textarea
                    required
                    value={postalCodesStr}
                    onChange={(e) => setPostalCodesStr(e.target.value)}
                    placeholder="560034, 560038, 560095"
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none focus:border-blue-500 h-20 font-mono"
                  />
                </div>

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
                    {submitting ? 'Creating...' : 'Create Area'}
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
