'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  CalendarDays,
  Users,
  UserCheck,
  Sparkles,
  MapPin,
  Tag,
  CreditCard,
  LifeBuoy,
  Settings,
  ShieldCheck,
  LogOut,
  Car,
} from 'lucide-react';
import { useAuth } from '../lib/auth-context';

const NAV_ITEMS = [
  { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { label: 'Bookings', href: '/bookings', icon: CalendarDays },
  { label: 'Partners & KYC', href: '/partners', icon: UserCheck },
  { label: 'Customers', href: '/customers', icon: Users },
  { label: 'Services & Pricing', href: '/services', icon: Sparkles },
  { label: 'Service Areas', href: '/areas', icon: MapPin },
  { label: 'Promos & Coupons', href: '/coupons', icon: Tag },
  { label: 'Finance & Payouts', href: '/finance', icon: CreditCard },
  { label: 'Support Queue', href: '/support', icon: LifeBuoy },
  { label: 'Settings', href: '/settings', icon: Settings },
  { label: 'Staff Team', href: '/team', icon: ShieldCheck },
];

export function Sidebar() {
  const pathname = usePathname();
  const { user, logout } = useAuth();

  return (
    <aside className="w-64 bg-[#0B1220] text-slate-300 flex flex-col shrink-0 border-r border-slate-800 min-h-screen">
      {/* Brand Header */}
      <div className="h-16 px-6 flex items-center gap-3 border-b border-slate-800">
        <div className="w-8 h-8 rounded-lg bg-[#1668BE] flex items-center justify-center text-white font-bold shadow-md">
          <Car className="w-5 h-5 text-white" />
        </div>
        <div>
          <span className="text-white font-semibold tracking-wide text-base">Autowra</span>
          <span className="block text-xs text-blue-400 font-mono">Operations HQ</span>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href));
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150 ${
                isActive
                  ? 'bg-[#1668BE] text-white shadow-sm'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
              }`}
            >
              <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-400'}`} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* User profile & Logout */}
      <div className="p-4 border-t border-slate-800 bg-[#070D18]">
        <div className="flex items-center justify-between mb-3">
          <div className="truncate">
            <p className="text-xs font-semibold text-white truncate">{user?.name ?? 'Staff Admin'}</p>
            <p className="text-[11px] text-slate-400 font-mono truncate">{user?.adminRole ?? 'SUPER_ADMIN'}</p>
          </div>
          <button
            type="button"
            onClick={() => void logout()}
            title="Sign Out"
            className="p-1.5 rounded-md text-slate-400 hover:text-red-400 hover:bg-slate-800 transition"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
        <div className="text-[10px] text-slate-500 font-mono text-center">
          Autowra v1.0 • Multi-tenant Ops
        </div>
      </div>
    </aside>
  );
}
