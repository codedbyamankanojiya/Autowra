'use client';

import React from 'react';
import { RefreshCw } from 'lucide-react';
import { useAuth } from '../lib/auth-context';

interface HeaderProps {
  title: string;
  description?: string;
  subtitle?: string;
  onRefresh?: () => void;
  actions?: React.ReactNode;
}

export function Header({ title, description, subtitle, onRefresh, actions }: HeaderProps) {
  const { user } = useAuth();
  const desc = description || subtitle;

  return (
    <header className="h-16 px-8 border-b border-slate-200 bg-white flex items-center justify-between sticky top-0 z-10 shadow-xs">
      <div>
        <h1 className="text-lg font-bold text-slate-900 leading-tight">{title}</h1>
        {desc && <p className="text-xs text-slate-500">{desc}</p>}
      </div>

      <div className="flex items-center gap-3">
        {onRefresh && (
          <button
            type="button"
            onClick={onRefresh}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition"
            title="Refresh Data"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        )}

        {actions}

        <div className="h-6 w-px bg-slate-200 mx-1" />

        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span className="text-xs font-medium text-slate-600 font-mono">
            {user?.adminRole ?? 'ADMIN'}
          </span>
        </div>
      </div>
    </header>
  );
}
