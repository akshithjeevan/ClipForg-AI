'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Video,
  Scissors,
  PlusCircle,
  CreditCard,
  Settings,
  Shield,
  LogOut,
} from 'lucide-react';
import { useAuthStore } from '../stores/useAuthStore';
import { cn } from '../lib/utils';

export function Sidebar() {
  const pathname = usePathname();
  const { user, logout } = useAuthStore();

  const navItems = [
    { label: 'Overview', href: '/dashboard', icon: LayoutDashboard },
    { label: 'Create Clips', href: '/dashboard/create', icon: PlusCircle, highlight: true },
    { label: 'My Projects', href: '/dashboard/projects', icon: Video },
    { label: 'My Clips', href: '/dashboard/clips', icon: Scissors },
    { label: 'Billing & Credits', href: '/dashboard/billing', icon: CreditCard },
    { label: 'Settings', href: '/dashboard/settings', icon: Settings },
  ];

  if (user?.role === 'admin') {
    navItems.push({ label: 'Admin Panel', href: '/dashboard/admin', icon: Shield });
  }

  return (
    <aside className="w-64 border-r border-border bg-background-secondary flex flex-col h-screen sticky top-0">
      {/* Brand */}
      <div className="h-16 flex items-center gap-2 px-6 border-b border-border">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-primary-accent text-white shadow-md shadow-primary/20">
          <Video className="h-4 w-4" />
        </div>
        <Link href="/dashboard" className="text-lg font-bold tracking-tight text-white">
          ClipForge <span className="text-primary font-extrabold">AI</span>
        </Link>
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-4 space-y-1.5 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors',
                isActive
                  ? 'bg-primary/15 text-primary border border-primary/25'
                  : item.highlight
                  ? 'bg-primary text-white hover:bg-primary-hover shadow-sm shadow-primary/20'
                  : 'text-muted hover:text-white hover:bg-card'
              )}
            >
              <Icon className={cn('h-4 w-4', isActive ? 'text-primary' : item.highlight ? 'text-white' : 'text-muted')} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Credit Summary & User profile footer */}
      <div className="p-4 border-t border-border space-y-3">
        <div className="rounded-lg bg-card p-3 border border-border">
          <div className="flex justify-between items-center text-xs mb-1.5">
            <span className="text-muted">Available Credits</span>
            <span className="font-semibold text-primary">{user?.credits ?? 0}m left</span>
          </div>
          <div className="w-full bg-border h-1.5 rounded-full overflow-hidden">
            <div
              className="bg-primary h-full transition-all"
              style={{ width: `${Math.min(100, Math.max(5, ((user?.credits ?? 0) / 60) * 100))}%` }}
            />
          </div>
          <Link
            href="/dashboard/billing"
            className="block mt-2 text-[11px] text-center text-primary hover:underline font-medium"
          >
            Upgrade Plan & Credits →
          </Link>
        </div>

        <div className="flex items-center justify-between pt-1">
          <div className="flex items-center gap-2 overflow-hidden">
            <div className="h-8 w-8 rounded-full bg-primary/20 flex items-center justify-center text-xs font-bold text-primary shrink-0">
              {user?.name?.[0]?.toUpperCase() || 'U'}
            </div>
            <div className="truncate">
              <p className="text-xs font-medium text-white truncate">{user?.name || 'Creator'}</p>
              <p className="text-[10px] text-muted truncate">{user?.email || ''}</p>
            </div>
          </div>
          <button
            onClick={() => logout()}
            title="Log out"
            className="p-1.5 text-muted hover:text-rose-400 rounded-md hover:bg-card transition"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}

