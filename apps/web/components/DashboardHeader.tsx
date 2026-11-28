'use client';

import { Zap, Bell } from 'lucide-react';
import Link from 'next/link';
import { useAuthStore } from '../stores/useAuthStore';

interface DashboardHeaderProps {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}

export function DashboardHeader({ title, subtitle, action }: DashboardHeaderProps) {
  const { user } = useAuthStore();

  return (
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-border/50">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">{title}</h1>
        {subtitle && <p className="text-sm text-muted mt-1">{subtitle}</p>}
      </div>

      <div className="flex items-center gap-3">
        {action}
        <Link
          href="/dashboard/create"
          className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-primary/20 transition hover:bg-primary-hover"
        >
          <Zap className="h-4 w-4" />
          Create Clips
        </Link>
      </div>
    </div>
  );
}

