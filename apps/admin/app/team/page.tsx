'use client';

import React, { useState } from 'react';
import { Header } from '../../components/header';
import { AdminGuard } from '../../components/admin-guard';
import { ShieldCheck, UserPlus, Mail, Shield, CheckCircle, X, Lock } from 'lucide-react';
import { AdminRole } from '@autowra/shared-types';

interface StaffUser {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  isActive: boolean;
  createdAt: string;
}

const INITIAL_STAFF: StaffUser[] = [
  {
    id: 'staff-1',
    name: 'Asha Verma',
    email: 'admin@autowra.in',
    role: AdminRole.SUPER_ADMIN,
    isActive: true,
    createdAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'staff-2',
    name: 'Rohan Sharma',
    email: 'rohan.ops@autowra.in',
    role: AdminRole.OPERATIONS,
    isActive: true,
    createdAt: '2026-01-10T10:00:00Z',
  },
  {
    id: 'staff-3',
    name: 'Sneha Rao',
    email: 'sneha.finance@autowra.in',
    role: AdminRole.FINANCE,
    isActive: true,
    createdAt: '2026-01-20T12:30:00Z',
  },
  {
    id: 'staff-4',
    name: 'Vikram Joshi',
    email: 'vikram.support@autowra.in',
    role: AdminRole.SUPPORT,
    isActive: true,
    createdAt: '2026-02-01T09:15:00Z',
  },
];

export default function TeamPage() {
  const [staff, setStaff] = useState<StaffUser[]>(INITIAL_STAFF);
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<AdminRole>(AdminRole.OPERATIONS);

  const handleAddStaff = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !email) return;

    const newMember: StaffUser = {
      id: `staff-${Date.now()}`,
      name,
      email,
      role,
      isActive: true,
      createdAt: new Date().toISOString(),
    };

    setStaff([newMember, ...staff]);
    setName('');
    setEmail('');
    setPassword('');
    setRole(AdminRole.OPERATIONS);
    setModalOpen(false);
  };

  const toggleStatus = (id: string) => {
    setStaff((prev) =>
      prev.map((s) => (s.id === id ? { ...s, isActive: !s.isActive } : s))
    );
  };

  const getRoleBadge = (role: AdminRole) => {
    switch (role) {
      case AdminRole.SUPER_ADMIN:
        return 'bg-purple-100 text-purple-800 border-purple-200';
      case AdminRole.OPERATIONS:
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case AdminRole.FINANCE:
        return 'bg-emerald-100 text-emerald-800 border-emerald-200';
      case AdminRole.SUPPORT:
        return 'bg-amber-100 text-amber-800 border-amber-200';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  return (
    <AdminGuard>
      <Header title="Staff & Access Control" description="Manage internal operations team, finance auditors, and role-based permissions" />

      <main className="flex-1 overflow-y-auto p-8">
            <div className="max-w-6xl mx-auto space-y-6">
              {/* Header bar */}
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-slate-900">Authorized Team Members</h3>
                  <p className="text-xs text-slate-500">
                    Roles strictly govern permissions across Bookings, Partner KYC, Finance Payouts and Catalogs.
                  </p>
                </div>
                <button
                  onClick={() => setModalOpen(true)}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg text-sm shadow-xs transition"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Invite Staff Member</span>
                </button>
              </div>

              {/* Table */}
              <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      <th className="py-3 px-4">Staff Name</th>
                      <th className="py-3 px-4">Email</th>
                      <th className="py-3 px-4">Role Permission</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Added On</th>
                      <th className="py-3 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {staff.map((member) => (
                      <tr key={member.id} className="hover:bg-slate-50/70 transition">
                        <td className="py-3.5 px-4 font-semibold text-slate-900">
                          {member.name}
                        </td>
                        <td className="py-3.5 px-4 text-slate-600 font-mono text-xs">
                          {member.email}
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold border ${getRoleBadge(
                              member.role
                            )}`}
                          >
                            {member.role}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-full text-xs font-semibold ${
                              member.isActive
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-red-100 text-red-800'
                            }`}
                          >
                            {member.isActive ? 'Active' : 'Suspended'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-slate-500 text-xs">
                          {new Date(member.createdAt).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          {member.role !== AdminRole.SUPER_ADMIN && (
                            <button
                              onClick={() => toggleStatus(member.id)}
                              className={`text-xs font-semibold px-2.5 py-1 rounded-md border transition ${
                                member.isActive
                                  ? 'border-red-200 text-red-600 hover:bg-red-50'
                                  : 'border-emerald-200 text-emerald-600 hover:bg-emerald-50'
                              }`}
                            >
                              {member.isActive ? 'Suspend' : 'Reactivate'}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </main>

        {/* Modal: Invite Staff */}
        {modalOpen && (
          <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                  <UserPlus className="w-5 h-5 text-blue-600" />
                  <span>Invite New Staff Member</span>
                </h3>
                <button
                  onClick={() => setModalOpen(false)}
                  className="text-slate-400 hover:text-slate-700"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleAddStaff} className="space-y-4 pt-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Aditi Deshmukh"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Work Email
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="aditi@autowra.in"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Initial Password
                  </label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Assigned Role
                  </label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as AdminRole)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                  >
                    <option value={AdminRole.OPERATIONS}>OPERATIONS (Bookings, Partners, SLAs)</option>
                    <option value={AdminRole.FINANCE}>FINANCE (Audits, Payout Batches)</option>
                    <option value={AdminRole.SUPPORT}>SUPPORT (Help Desk Tickets & Chat)</option>
                    <option value={AdminRole.SUPER_ADMIN}>SUPER_ADMIN (Full Unlimited Access)</option>
                  </select>
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="flex-1 py-2 rounded-lg border border-slate-200 text-slate-700 font-semibold text-sm hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm shadow-xs"
                  >
                    Grant Access
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
    </AdminGuard>
  );
}
