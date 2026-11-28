'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Scissors, Search, Filter, Smartphone, Square, Monitor, RectangleVertical } from 'lucide-react';
import { DashboardHeader } from '../../../components/DashboardHeader';
import { ClipCard } from '../../../components/dashboard/ClipCard';
import { apiFetch } from '../../../lib/api';
import { IClip, AspectRatio } from '@clipforge/shared-types';

export default function MyClipsPage() {
  const [clips, setClips] = useState<IClip[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedRatio, setSelectedRatio] = useState<AspectRatio | 'all'>('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadAllClips() {
      setLoading(true);
      // Fetch clips across projects
      const projRes = await apiFetch('/api/projects');
      if (projRes.success && projRes.data) {
        const allClips: IClip[] = [];
        for (const p of projRes.data) {
          const detail = await apiFetch(`/api/projects/${p.id}`);
          if (detail.success && detail.data?.clips) {
            allClips.push(...detail.data.clips);
          }
        }
        setClips(allClips);
      }
      setLoading(false);
    }

    loadAllClips();
  }, []);

  const filteredClips = clips.filter((c) => {
    const matchesSearch = c.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.hook?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesRatio = selectedRatio === 'all' || c.aspectRatio === selectedRatio;
    return matchesSearch && matchesRatio;
  });

  return (
    <div className="space-y-8">
      <DashboardHeader
        title="My Generated Clips"
        subtitle="Browse, edit, and export your short-form vertical videos."
      />

      {/* FILTER & SEARCH CONTROLS */}
      <div className="flex flex-col md:flex-row items-center justify-between gap-4">
        {/* Search */}
        <div className="relative w-full md:max-w-md">
          <Search className="absolute left-3.5 top-3 h-4 w-4 text-muted" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by hook or title..."
            className="w-full rounded-xl border border-border bg-card py-2.5 pl-10 pr-4 text-sm text-white placeholder-muted focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>

        {/* Aspect Ratio Filter Pills */}
        <div className="flex items-center gap-1.5 rounded-xl border border-border bg-card p-1">
          <button
            onClick={() => setSelectedRatio('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
              selectedRatio === 'all' ? 'bg-primary text-white' : 'text-muted hover:text-white'
            }`}
          >
            All Formats
          </button>
          <button
            onClick={() => setSelectedRatio('9:16')}
            className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
              selectedRatio === '9:16' ? 'bg-primary text-white' : 'text-muted hover:text-white'
            }`}
          >
            <Smartphone className="h-3.5 w-3.5" />
            9:16
          </button>
          <button
            onClick={() => setSelectedRatio('1:1')}
            className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
              selectedRatio === '1:1' ? 'bg-primary text-white' : 'text-muted hover:text-white'
            }`}
          >
            <Square className="h-3.5 w-3.5" />
            1:1
          </button>
          <button
            onClick={() => setSelectedRatio('16:9')}
            className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
              selectedRatio === '16:9' ? 'bg-primary text-white' : 'text-muted hover:text-white'
            }`}
          >
            <Monitor className="h-3.5 w-3.5" />
            16:9
          </button>
        </div>
      </div>

      {/* CLIPS GRID */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-80 rounded-xl bg-card border border-border animate-pulse" />
          ))}
        </div>
      ) : filteredClips.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card/40 p-16 text-center">
          <div className="rounded-2xl bg-primary/10 p-4 text-primary mb-3">
            <Scissors className="h-8 w-8" />
          </div>
          <h3 className="text-base font-bold text-white">No clips found</h3>
          <p className="mt-1 text-xs text-muted max-w-sm mb-6">
            Upload a video project to automatically generate high-retention vertical clips.
          </p>
          <Link
            href="/dashboard/create"
            className="rounded-xl bg-primary px-6 py-2.5 text-xs font-bold text-white shadow-lg shadow-primary/25 hover:bg-primary-hover transition"
          >
            Create New Project
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6">
          {filteredClips.map((clip) => (
            <ClipCard key={clip.id} clip={clip} />
          ))}
        </div>
      )}
    </div>
  );
}

