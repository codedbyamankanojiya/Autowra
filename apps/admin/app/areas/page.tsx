'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { MapPin, Plus, CalendarClock, Edit3, Power } from 'lucide-react';
import { ServiceAreaStatus, type ServiceArea } from '@autowra/shared-types';
import { api, getErrorMessage } from '../../lib/api';
import { AdminGuard } from '../../components/admin-guard';
import { Header } from '../../components/header';
import { ModalDialog } from '../../components/modal-dialog';

export default function AreasPage() {
  const [areas, setAreas] = useState<ServiceArea[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [areaModalOpen, setAreaModalOpen] = useState(false);
  const [editingArea, setEditingArea] = useState<ServiceArea | null>(null);
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [postalCodes, setPostalCodes] = useState('');
  const [status, setStatus] = useState<ServiceAreaStatus>(ServiceAreaStatus.ACTIVE);
  const [saving, setSaving] = useState(false);

  const [slotsModalArea, setSlotsModalArea] = useState<ServiceArea | null>(null);
  const [slotDays, setSlotDays] = useState('7');
  const [slotCapacity, setSlotCapacity] = useState('3');
  const [slotStartHour, setSlotStartHour] = useState('7');
  const [slotEndHour, setSlotEndHour] = useState('20');
  const [generatingSlots, setGeneratingSlots] = useState(false);

  const loadAreas = useCallback(async () => {
    const res = await api.adminListAreas();
    return res.items;
  }, []);

  useEffect(() => {
    let active = true;
    void loadAreas()
      .then((items) => {
        if (!active) return;
        setAreas(items);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(getErrorMessage(err, 'Failed to load service areas.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [loadAreas]);

  const reload = async () => {
    setLoading(true);
    try {
      setAreas(await loadAreas());
      setError(null);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to refresh service areas.'));
    } finally {
      setLoading(false);
    }
  };

  const openNewArea = () => {
    setEditingArea(null);
    setName('');
    setCity('');
    setStateName('');
    setPostalCodes('');
    setStatus(ServiceAreaStatus.ACTIVE);
    setAreaModalOpen(true);
  };

  const openEditArea = (area: ServiceArea) => {
    setEditingArea(area);
    setName(area.name);
    setCity(area.city);
    setStateName(area.state);
    setPostalCodes(area.postalCodes.join(', '));
    setStatus(area.isActive ? ServiceAreaStatus.ACTIVE : ServiceAreaStatus.INACTIVE);
    setAreaModalOpen(true);
  };

  const handleSaveArea = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const codes = postalCodes
        .split(/[,\s]+/)
        .map((c) => c.trim())
        .filter((c) => /^\d{6}$/.test(c));
      if (codes.length === 0) {
        setError('Enter at least one valid 6-digit Indian PIN code.');
        setSaving(false);
        return;
      }

      const payload = {
        name: name.trim(),
        city: city.trim(),
        state: stateName.trim(),
        postalCodes: codes,
        status,
      };
      if (editingArea) {
        await api.adminUpdateArea(editingArea.id, payload);
        setNotice(`Updated service zone "${payload.name}".`);
      } else {
        await api.adminCreateArea(payload);
        setNotice(`Created service zone "${payload.name}".`);
      }
      setAreaModalOpen(false);
      await reload();
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to save service area.'));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (area: ServiceArea) => {
    try {
      await api.adminUpdateArea(area.id, {
        name: area.name,
        city: area.city,
        state: area.state,
        postalCodes: area.postalCodes,
        status: area.isActive ? ServiceAreaStatus.INACTIVE : ServiceAreaStatus.ACTIVE,
      });
      await reload();
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to change area status.'));
    }
  };

  const handleGenerateSlots = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!slotsModalArea) return;
    setGeneratingSlots(true);
    setError(null);
    try {
      const res = await api.adminGenerateAreaSlots(slotsModalArea.id, {
        days: Number(slotDays),
        capacity: Number(slotCapacity),
        startHour: Number(slotStartHour),
        endHour: Number(slotEndHour),
        intervalMinutes: 60,
      });
      setNotice(
        `Generated slots for ${slotsModalArea.name}: ${res.created} created, ${res.updated} updated.`,
      );
      setSlotsModalArea(null);
    } catch (err) {
      setError(getErrorMessage(err, 'Slot generation failed.'));
    } finally {
      setGeneratingSlots(false);
    }
  };

  return (
    <AdminGuard>
      <Header
        title="Service Areas & Slot Capacity"
        subtitle="Manage serviceable cities, PIN code coverage & hourly doorstep booking windows"
        onRefresh={() => void reload()}
        actions={
          <button
            type="button"
            onClick={openNewArea}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1668BE] hover:bg-blue-700 text-white text-xs font-semibold transition"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Service Zone</span>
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

        {loading ? (
          <div className="p-12 text-center text-sm text-slate-400">Loading service zones...</div>
        ) : areas.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-400 bg-white rounded-xl border border-slate-200">
            No service zones configured yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {areas.map((area) => (
              <div
                key={area.id}
                className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2">
                      <div className="p-2 rounded-lg bg-blue-50 text-blue-600">
                        <MapPin className="w-4 h-4" />
                      </div>
                      <div>
                        <h2 className="font-bold text-slate-900 text-sm">{area.name}</h2>
                        <p className="text-xs text-slate-500">
                          {area.city}, {area.state}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                        area.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      {area.isActive ? 'ACTIVE' : 'PAUSED'}
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {area.postalCodes.map((pin) => (
                      <span
                        key={pin}
                        className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[11px]"
                      >
                        {pin}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setSlotsModalArea(area)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold"
                  >
                    <CalendarClock className="w-3.5 h-3.5" />
                    Generate Slots
                  </button>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleToggleActive(area)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700"
                    >
                      <Power className="w-3.5 h-3.5" />
                      {area.isActive ? 'Pause' : 'Resume'}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditArea(area)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Edit
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      <ModalDialog
        open={areaModalOpen}
        onClose={() => setAreaModalOpen(false)}
        title={editingArea ? `Edit Zone • ${editingArea.name}` : 'Create Service Zone'}
      >
        <form onSubmit={handleSaveArea} className="space-y-4">
          <div>
            <label htmlFor="area-name" className="block text-xs font-bold uppercase text-slate-600 mb-1">
              Zone Name
            </label>
            <input
              id="area-name"
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Koramangala & Indiranagar"
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="area-city" className="block text-xs font-bold uppercase text-slate-600 mb-1">
                City
              </label>
              <input
                id="area-city"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Bengaluru"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
            <div>
              <label htmlFor="area-state" className="block text-xs font-bold uppercase text-slate-600 mb-1">
                State
              </label>
              <input
                id="area-state"
                required
                value={stateName}
                onChange={(e) => setStateName(e.target.value)}
                placeholder="Karnataka"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
          </div>
          <div>
            <label htmlFor="area-pins" className="block text-xs font-bold uppercase text-slate-600 mb-1">
              6-Digit PIN Codes (comma-separated)
            </label>
            <textarea
              id="area-pins"
              required
              rows={2}
              value={postalCodes}
              onChange={(e) => setPostalCodes(e.target.value)}
              placeholder="560034, 560038, 560095"
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-mono"
            />
          </div>
          <div>
            <label htmlFor="area-status" className="block text-xs font-bold uppercase text-slate-600 mb-1">
              Operational Status
            </label>
            <select
              id="area-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as ServiceAreaStatus)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white"
            >
              <option value={ServiceAreaStatus.ACTIVE}>ACTIVE</option>
              <option value={ServiceAreaStatus.INACTIVE}>INACTIVE (Paused)</option>
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAreaModalOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-xs font-semibold bg-[#1668BE] hover:bg-blue-700 text-white rounded-lg"
            >
              {saving ? 'Saving...' : 'Save Service Zone'}
            </button>
          </div>
        </form>
      </ModalDialog>

      <ModalDialog
        open={Boolean(slotsModalArea)}
        onClose={() => setSlotsModalArea(null)}
        title={slotsModalArea ? `Generate Slots • ${slotsModalArea.name}` : 'Generate Availability Slots'}
        subtitle="Creates or updates hourly booking windows in IST (+05:30) without altering existing bookings."
      >
        <form onSubmit={handleGenerateSlots} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="slot-days" className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Days Ahead (1–30)
              </label>
              <input
                id="slot-days"
                type="number"
                min={1}
                max={30}
                required
                value={slotDays}
                onChange={(e) => setSlotDays(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
            <div>
              <label htmlFor="slot-cap" className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Capacity / Slot
              </label>
              <input
                id="slot-cap"
                type="number"
                min={1}
                max={50}
                required
                value={slotCapacity}
                onChange={(e) => setSlotCapacity(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
            <div>
              <label htmlFor="slot-start" className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Opening Hour (24h)
              </label>
              <input
                id="slot-start"
                type="number"
                min={5}
                max={12}
                required
                value={slotStartHour}
                onChange={(e) => setSlotStartHour(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
            <div>
              <label htmlFor="slot-end" className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Closing Hour (24h)
              </label>
              <input
                id="slot-end"
                type="number"
                min={13}
                max={23}
                required
                value={slotEndHour}
                onChange={(e) => setSlotEndHour(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setSlotsModalArea(null)}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={generatingSlots}
              className="px-4 py-2 text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg"
            >
              {generatingSlots ? 'Generating...' : 'Generate Slots'}
            </button>
          </div>
        </form>
      </ModalDialog>
    </AdminGuard>
  );
}
