'use client';

import React, { useState, useEffect } from 'react';
import { Header } from '../../components/header';
import { AdminGuard } from '../../components/admin-guard';
import { Users, Search, Car, Calendar, Phone, Mail, ChevronRight, X, ShieldAlert } from 'lucide-react';

interface CustomerItem {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  createdAt: string;
  vehicleCount: number;
  totalBookings: number;
  vehicles: Array<{
    id: string;
    make: string;
    model: string;
    type: string;
    registrationNumber: string;
    isDefault: boolean;
  }>;
}

const MOCK_CUSTOMERS: CustomerItem[] = [
  {
    id: 'cust-1',
    name: 'Aarav Sharma',
    phone: '+91 98765 43210',
    email: 'aarav.sharma@example.com',
    createdAt: '2026-01-15T10:30:00Z',
    vehicleCount: 2,
    totalBookings: 8,
    vehicles: [
      { id: 'v1', make: 'Hyundai', model: 'Creta', type: 'SUV_MID', registrationNumber: 'DL 01 AB 1234', isDefault: true },
      { id: 'v2', make: 'Royal Enfield', model: 'Classic 350', type: 'BIKE_COMMUTER', registrationNumber: 'DL 01 CD 5678', isDefault: false },
    ],
  },
  {
    id: 'cust-2',
    name: 'Priya Patel',
    phone: '+91 98220 11223',
    email: 'priya.patel@example.com',
    createdAt: '2026-02-10T14:15:00Z',
    vehicleCount: 1,
    totalBookings: 4,
    vehicles: [
      { id: 'v3', make: 'Honda', model: 'City', type: 'SEDAN', registrationNumber: 'MH 12 XY 9081', isDefault: true },
    ],
  },
  {
    id: 'cust-3',
    name: 'Rohit Verma',
    phone: '+91 91234 56789',
    email: 'rohit.v@example.com',
    createdAt: '2026-02-28T09:00:00Z',
    vehicleCount: 1,
    totalBookings: 1,
    vehicles: [
      { id: 'v4', make: 'Tata', model: 'Nexon EV', type: 'SUV_COMPACT', registrationNumber: 'KA 03 MN 4455', isDefault: true },
    ],
  },
  {
    id: 'cust-4',
    name: 'Meera Iyer',
    phone: '+91 94455 66778',
    email: null,
    createdAt: '2026-03-01T11:45:00Z',
    vehicleCount: 2,
    totalBookings: 6,
    vehicles: [
      { id: 'v5', make: 'Maruti Suzuki', model: 'Baleno', type: 'HATCHBACK', registrationNumber: 'TN 07 JK 7890', isDefault: true },
      { id: 'v6', make: 'Honda', model: 'Activa 6G', type: 'SCOOTER', registrationNumber: 'TN 07 PQ 3421', isDefault: false },
    ],
  },
];

export default function CustomersPage() {
  const [customers, setCustomers] = useState<CustomerItem[]>(MOCK_CUSTOMERS);
  const [search, setSearch] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerItem | null>(null);

  const filtered = customers.filter(
    (c) =>
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.phone.includes(search) ||
      (c.email && c.email.toLowerCase().includes(search.toLowerCase())) ||
      c.vehicles.some((v) => v.registrationNumber.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <AdminGuard>
      <Header title="Customer Directory" description="Manage registered customers, registered garage vehicles & engagement" />

      <main className="flex-1 overflow-y-auto p-8">
            <div className="max-w-7xl mx-auto space-y-6">
              {/* Header metrics & Search */}
              <div className="flex flex-col sm:flex-row gap-4 items-center justify-between bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                <div className="relative flex-1 w-full max-w-md">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search by name, phone, email or vehicle reg #..."
                    className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div className="flex items-center gap-6 text-sm text-slate-600">
                  <div>
                    <span className="text-slate-400 text-xs uppercase block font-semibold">Total Registered</span>
                    <span className="text-lg font-bold text-slate-900">{customers.length} users</span>
                  </div>
                  <div>
                    <span className="text-slate-400 text-xs uppercase block font-semibold">Active Garage Cars</span>
                    <span className="text-lg font-bold text-blue-600">
                      {customers.reduce((acc, c) => acc + c.vehicleCount, 0)} vehicles
                    </span>
                  </div>
                </div>
              </div>

              {/* Table */}
              <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      <th className="py-3 px-4">Customer</th>
                      <th className="py-3 px-4">Contact</th>
                      <th className="py-3 px-4">Vehicles</th>
                      <th className="py-3 px-4">Total Bookings</th>
                      <th className="py-3 px-4">Member Since</th>
                      <th className="py-3 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filtered.map((cust) => (
                      <tr key={cust.id} className="hover:bg-slate-50/70 transition">
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-slate-900">{cust.name}</div>
                          <div className="text-xs text-slate-400 font-mono">ID: {cust.id}</div>
                        </td>
                        <td className="py-3.5 px-4 space-y-0.5">
                          <div className="flex items-center gap-1.5 text-slate-700">
                            <Phone className="w-3.5 h-3.5 text-slate-400" />
                            <span>{cust.phone}</span>
                          </div>
                          {cust.email && (
                            <div className="flex items-center gap-1.5 text-slate-500 text-xs">
                              <Mail className="w-3.5 h-3.5 text-slate-400" />
                              <span>{cust.email}</span>
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200">
                            <Car className="w-3.5 h-3.5" />
                            {cust.vehicleCount} in garage
                          </span>
                        </td>
                        <td className="py-3.5 px-4 font-semibold text-slate-800">
                          {cust.totalBookings} orders
                        </td>
                        <td className="py-3.5 px-4 text-slate-500 text-xs">
                          {new Date(cust.createdAt).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <button
                            onClick={() => setSelectedCustomer(cust)}
                            className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-800 font-medium text-xs bg-blue-50 hover:bg-blue-100 px-3 py-1.5 rounded-md transition"
                          >
                            <span>Inspect</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                    {filtered.length === 0 && (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-slate-400 text-sm">
                          No matching customer records found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </main>

        {/* Customer Detail Drawer */}
        {selectedCustomer && (
          <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex justify-end">
            <div className="w-full max-w-md bg-white h-full shadow-2xl flex flex-col p-6 animate-in slide-in-from-right duration-200">
              <div className="flex items-center justify-between pb-4 border-b border-slate-200">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">{selectedCustomer.name}</h3>
                  <p className="text-xs text-slate-400">Customer Details & Vehicle Garage</p>
                </div>
                <button
                  onClick={() => setSelectedCustomer(null)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto py-6 space-y-6">
                {/* Contact info */}
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Phone:</span>
                    <span className="font-medium text-slate-900">{selectedCustomer.phone}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Email:</span>
                    <span className="font-medium text-slate-900">{selectedCustomer.email || 'Not provided'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Total Orders:</span>
                    <span className="font-semibold text-blue-600">{selectedCustomer.totalBookings} Completed</span>
                  </div>
                </div>

                {/* Garage Vehicles */}
                <div>
                  <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                    <Car className="w-4 h-4 text-blue-600" />
                    <span>Registered Vehicles ({selectedCustomer.vehicles.length})</span>
                  </h4>
                  <div className="space-y-3">
                    {selectedCustomer.vehicles.map((v) => (
                      <div
                        key={v.id}
                        className="p-3.5 rounded-xl border border-slate-200 bg-white shadow-xs flex items-center justify-between"
                      >
                        <div>
                          <div className="font-bold text-slate-900 text-sm flex items-center gap-2">
                            <span>{v.make} {v.model}</span>
                            {v.isDefault && (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">
                                Default
                              </span>
                            )}
                          </div>
                          <div className="text-xs font-mono text-slate-500 uppercase mt-0.5">
                            {v.registrationNumber}
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            Type: {v.type}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200">
                <button
                  onClick={() => setSelectedCustomer(null)}
                  className="w-full py-2.5 rounded-lg border border-slate-200 font-semibold text-slate-700 hover:bg-slate-50 text-sm"
                >
                  Close Drawer
                </button>
              </div>
            </div>
          </div>
        )}
    </AdminGuard>
  );
}
