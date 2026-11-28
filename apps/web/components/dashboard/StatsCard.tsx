import React from 'react';
import { LucideIcon } from 'lucide-react';
import { cn } from '../../lib/utils';

interface StatsCardProps {
  title: string;
  value: string | number;
  change?: string;
  icon: LucideIcon;
  description?: string;
}

export function StatsCard({ title, value, change, icon: Icon, description }: StatsCardProps) {
  return (
    <div className="rounded-xl border border-border bg-card p-5 transition-all hover:border-border/80 hover:bg-card-hover">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-muted">{title}</p>
        <div className="rounded-lg bg-primary/10 p-2 text-primary">
          <Icon className="h-4 w-4" />
        </div>
      </div>
      <div className="mt-3 flex items-baseline justify-between">
        <p className="text-2xl font-bold tracking-tight text-white">{value}</p>
        {change && (
          <span className="text-xs font-semibold text-emerald-400">
            {change}
          </span>
        )}
      </div>
      {description && <p className="mt-1 text-xs text-muted">{description}</p>}
    </div>
  );
}

