'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Video,
  Scissors,
  Clock,
  PlusCircle,
  Zap,
  ArrowRight,
} from 'lucide-react';
import { DashboardHeader } from '../../components/DashboardHeader';
import { StatsCard } from '../../components/dashboard/StatsCard';
import { ProjectCard } from '../../components/dashboard/ProjectCard';
import { ClipCard } from '../../components/dashboard/ClipCard';
import { useAuthStore } from '../../stores/useAuthStore';
import { apiFetch } from '../../lib/api';
import { IProject, IClip } from '@clipforge/shared-types';

export default function DashboardOverview() {
  const { user } = useAuthStore();
  const [projects, setProjects] = useState<IProject[]>([]);
  const [clips, setClips] = useState<IClip[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      setLoading(true);
      const [projRes, clipsRes] = await Promise.all([
        apiFetch('/api/projects'),
        apiFetch('/api/clips/project/all').catch(() => ({ success: false })),
      ]);

      if (projRes.success && projRes.data) {
        setProjects(projRes.data);
      }
      setLoading(false);
    }

    loadData();
  }, []);

  const totalClipsCount = projects.reduce((acc, p) => acc + (p.clipsCount || 0), 0);

  return (
    <div className="space-y-8">
      <DashboardHeader
        title={`Welcome back, ${user?.name || 'Creator'} 👋`}
        subtitle="Turn your long recordings into viral vertical clips with AI."
      />

      {/* METRICS ROW */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <StatsCard
          title="Total Projects"
          value={projects.length}
          icon={Video}
          description="Active video processing workspaces"
        />
        <StatsCard
          title="Clips Generated"
          value={totalClipsCount}
          icon={Scissors}
          change="+100% viral"
          description="Ready for TikTok & Reels"
        />
        <StatsCard
          title="Available Credits"
          value={`${user?.credits ?? 0} mins`}
          icon={Clock}
          description="Auto-refreshes every month"
        />
        <StatsCard
          title="AI Highlight Engine"
          value="Online"
          icon={Zap}
          change="v2.0 Active"
          description="Whisper & LLM Hook Scorer"
        />
      </div>

      {/* RECENT PROJECTS SECTION */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-white">Recent Projects</h2>
            <p className="text-xs text-muted">Your latest uploaded videos and generation runs</p>
          </div>
          {projects.length > 0 && (
            <Link
              href="/dashboard/projects"
              className="text-xs font-semibold text-primary hover:underline flex items-center gap-1"
            >
              View all ({projects.length})
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-60 rounded-xl bg-card border border-border animate-pulse" />
            ))}
          </div>
        ) : projects.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card/40 p-12 text-center">
            <div className="rounded-2xl bg-primary/10 p-4 text-primary mb-3">
              <PlusCircle className="h-8 w-8" />
            </div>
            <h3 className="text-base font-bold text-white">No projects yet</h3>
            <p className="mt-1 text-xs text-muted max-w-sm mb-6">
              Upload your first video to let ClipForge AI transcribe, detect highlights, and generate short clips.
            </p>
            <Link
              href="/dashboard/create"
              className="flex items-center gap-2 rounded-xl bg-primary px-6 py-2.5 text-xs font-bold text-white shadow-lg shadow-primary/25 hover:bg-primary-hover transition"
            >
              <Zap className="h-4 w-4" />
              Create First Project
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {projects.slice(0, 3).map((p) => (
              <ProjectCard
                key={p.id}
                project={p}
                onDeleted={(deletedId) => setProjects((prev) => prev.filter((item) => item.id !== deletedId))}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

