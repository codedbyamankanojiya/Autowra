'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { UserPlus, Mail, Shield, CheckCircle, Phone, Activity } from 'lucide-react';
import { AdminRole, type AuditLogEntry, type AuthUser } from '@autowra/shared-types';
import { api, getErrorMessage } from '../../lib/api';
import { AdminGuard } from '../../components/admin-guard';
import { Header } from '../../components/header';
import { ModalDialog } from '../../components/modal-dialog';

export default function TeamPage() {
  const [tab, setTab] = useState<'STAFF' | 'AUDIT'>('STAFF');
  const [staff, setStaff] = useState<AuthUser[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<AdminRole>(AdminRole.OPERATIONS);

  const fetchData = useCallback(async () => {
    const [adminsRes, logsRes] = await Promise.all([
      api.adminListAdmins(),
      api.adminListAuditLogs({ page: 1, pageSize: 50 }),
    ]);
    return { admins: adminsRes.items, logs: logsRes.items };
  }, []);

  useEffect(() => {
    let active = true;
    void fetchData()
      .then(({ admins, logs }) => {
        if (!active) return;
        setStaff(admins);
        setAuditLogs(logs);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(getErrorMessage(err, 'Failed to load staff directory and audit logs.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [fetchData]);

  const handleRefresh = async () => {
    setLoading(true);
    try {
      const { admins, logs } = await fetchData();
      setStaff(admins);
      setAuditLogs(logs);
      setError(null);
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to refresh staff team.'));
    } finally {
      setLoading(false);
    }
  };

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      const created = await api.adminCreateAdmin({
        name: name.trim(),
        phone: phone.trim(),
        email: email.trim(),
        password,
        adminRole: role,
      });
      setStaff((prev) => [...prev, created]);
      setName('');
      setPhone('');
      setEmail('');
      setPassword('');
      setRole(AdminRole.OPERATIONS);
      setModalOpen(false);
    } catch (err) {
      setFormError(getErrorMessage(err, 'Unable to provision administrator account.'));
    } finally {
      setSaving(false);
    }
  };

  const getRoleBadge = (adminRole: AdminRole | null) => {
    switch (adminRole) {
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
      <Header
        title="Staff Team & Access Logs"
        description="Provision Autowra staff administrators and inspect the operational audit trail"
        onRefresh={() => void handleRefresh()}
      />

      <main className="flex-1 overflow-y-auto p-8">
        <div className="max-w-7xl mx-auto space-y-6">
          {error ? (
            <div role="alert" className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm">
              {error}
            </div>
          ) : null}

          <div className="flex flex-wrap justify-between items-center gap-4">
            <div className="flex gap-2 bg-white p-1 rounded-xl border border-slate-200 shadow-xs">
              <button
                type="button"
                onClick={() => setTab('STAFF')}
                className={`px-4 py-2 rounded-lg text-xs font-bold transition ${
                  tab === 'STAFF' ? 'bg-[#1668BE] text-white' : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                Staff Members ({staff.length})
              </button>
              <button
                type="button"
                onClick={() => setTab('AUDIT')}
                className={`px-4 py-2 rounded-lg text-xs font-bold transition ${
                  tab === 'AUDIT' ? 'bg-[#1668BE] text-white' : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                Admin Audit Trail ({auditLogs.length})
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setFormError(null);
                setModalOpen(true);
              }}
              className="flex items-center gap-2 bg-[#1668BE] hover:bg-blue-700 text-white px-4 py-2.5 rounded-xl font-semibold text-sm shadow-xs transition"
            >
              <UserPlus className="w-4 h-4" />
              <span>Provision Staff Account</span>
            </button>
          </div>

          {tab === 'STAFF' ? (
            <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
              <div tabIndex={0} role="region" aria-label="Staff accounts table" className="overflow-x-auto max-h-[560px]">
                <table className="w-full text-left border-collapse">
                  <caption className="sr-only">Staff administrator accounts</caption>
                  <thead className="sticky top-0 z-10 bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-500 uppercase tracking-wider">
                    <tr>
                      <th scope="col" className="px-6 py-4">Staff Member</th>
                      <th scope="col" className="px-6 py-4">Contact</th>
                      <th scope="col" className="px-6 py-4">Role Scope</th>
                      <th scope="col" className="px-6 py-4">Created</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {loading ? (
                      <tr>
                        <td colSpan={4} className="px-6 py-12 text-center text-slate-400">
                          Loading team accounts...
                        </td>
                      </tr>
                    ) : staff.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-6 py-12 text-center text-slate-400">
                          No staff accounts found.
                        </td>
                      </tr>
                    ) : (
                      staff.map((member) => (
                        <tr key={member.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="px-6 py-4 font-bold text-slate-900 flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-xs font-bold text-slate-700">
                              {(member.name || 'A').charAt(0).toUpperCase()}
                            </div>
                            <span>{member.name || 'Staff Member'}</span>
                          </td>
                          <td className="px-6 py-4 text-xs text-slate-600 space-y-0.5">
                            {member.email ? (
                              <div className="flex items-center gap-1.5">
                                <Mail className="w-3.5 h-3.5 text-slate-400" />
                                {member.email}
                              </div>
                            ) : null}
                            <div className="flex items-center gap-1.5 font-mono text-slate-500">
                              <Phone className="w-3.5 h-3.5 text-slate-400" />
                              {member.phone}
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold border ${getRoleBadge(
                                member.adminRole,
                              )}`}
                            >
                              <Shield className="w-3 h-3" />
                              {member.adminRole || 'STAFF'}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-xs text-slate-500">
                            {new Date(member.createdAt).toLocaleDateString('en-IN')}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
              <div tabIndex={0} role="region" aria-label="Audit trail table" className="overflow-x-auto max-h-[560px]">
                <table className="w-full text-left border-collapse">
                  <caption className="sr-only">Administrative audit activity logs</caption>
                  <thead className="sticky top-0 z-10 bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-500 uppercase tracking-wider">
                    <tr>
                      <th scope="col" className="px-6 py-3.5">Timestamp</th>
                      <th scope="col" className="px-6 py-3.5">Actor</th>
                      <th scope="col" className="px-6 py-3.5">Action / Entity</th>
                      <th scope="col" className="px-6 py-3.5">Summary</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {auditLogs.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-6 py-10 text-center text-slate-400">
                          No audit logs recorded yet.
                        </td>
                      </tr>
                    ) : (
                      auditLogs.map((log) => (
                        <tr key={log.id} className="hover:bg-slate-50">
                          <td className="px-6 py-3 text-slate-500 font-mono whitespace-nowrap">
                            {new Date(log.createdAt).toLocaleString('en-IN')}
                          </td>
                          <td className="px-6 py-3">
                            <span className="font-semibold text-slate-900">{log.actorName || 'System'}</span>
                            <span className="text-slate-400 ml-1">({log.actorRole ?? 'SYSTEM'})</span>
                          </td>
                          <td className="px-6 py-3 whitespace-nowrap">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                              <Activity className="w-3 h-3" />
                              {log.action} • {log.entity}
                            </span>
                          </td>
                          <td className="px-6 py-3 text-slate-700">{log.summary}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </main>

      <ModalDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Provision Admin Staff"
        subtitle="Create a backend-verified staff login with role-based access."
      >
        <form onSubmit={handleAddStaff} className="space-y-4">
          {formError ? (
            <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {formError}
            </div>
          ) : null}

          <div>
            <label htmlFor="staff-name" className="block text-xs font-bold text-slate-700 uppercase mb-1">
              Full Name
            </label>
            <input
              id="staff-name"
              name="name"
              type="text"
              required
              minLength={2}
              placeholder="e.g. Rohan Sharma"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
            />
          </div>

          <div>
            <label htmlFor="staff-phone" className="block text-xs font-bold text-slate-700 uppercase mb-1">
              Mobile Number
            </label>
            <input
              id="staff-phone"
              name="phone"
              type="tel"
              required
              placeholder="+919000000010"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-mono"
            />
          </div>

          <div>
            <label htmlFor="staff-email" className="block text-xs font-bold text-slate-700 uppercase mb-1">
              Work Email
            </label>
            <input
              id="staff-email"
              name="email"
              type="email"
              required
              placeholder="rohan@autowra.in"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
            />
          </div>

          <div>
            <label htmlFor="staff-password" className="block text-xs font-bold text-slate-700 uppercase mb-1">
              Password (min 8 chars)
            </label>
            <input
              id="staff-password"
              name="password"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Min 8 characters with letters & numbers"
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
            />
          </div>

          <div>
            <label htmlFor="staff-role" className="block text-xs font-bold text-slate-700 uppercase mb-1">
              Role Scope
            </label>
            <select
              id="staff-role"
              name="adminRole"
              value={role}
              onChange={(e) => setRole(e.target.value as AdminRole)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white"
            >
              <option value={AdminRole.OPERATIONS}>OPERATIONS — Bookings & Dispatch</option>
              <option value={AdminRole.FINANCE}>FINANCE — Payouts & Refunds</option>
              <option value={AdminRole.SUPPORT}>SUPPORT — Tickets & Escalations</option>
              <option value={AdminRole.SUPER_ADMIN}>SUPER_ADMIN — Full Platform Access</option>
            </select>
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="bg-[#1668BE] hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 disabled:opacity-60"
            >
              <CheckCircle className="w-3.5 h-3.5" />
              <span>{saving ? 'Provisioning...' : 'Create Staff Account'}</span>
            </button>
          </div>
        </form>
      </ModalDialog>
    </AdminGuard>
  );
}
