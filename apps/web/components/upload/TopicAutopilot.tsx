'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Zap,
  Search,
  Loader2,
  Instagram,
  ShieldCheck,
  AlertCircle,
  ExternalLink,
  CheckCircle2,
  Rocket,
  Trash2,
  Square,
  Activity,
} from 'lucide-react';
import { apiFetch } from '../../lib/api';

interface DaemonStatus {
  enabled: boolean;
  topic?: string;
  lastStatus?: string;
  isRunningCycle?: boolean;
}

interface QuotaInfo {
  connected: boolean;
  username?: string;
  usedToday: number;
  queuedToday?: number;
  safeDailyLimit: number;
  remainingToday: number;
  availableAutoSlots?: number;
  metaQuotaUsage?: number;
  metaQuotaTotal?: number;
}

interface DiscoveredVideo {
  videoId: string;
  url: string;
  title: string;
  timestamp: string;
  thumbnail: string;
  author: string;
}

export function TopicAutopilot() {
  const [topic, setTopic] = useState('');
  const [targetReels, setTargetReels] = useState(10);
  const [autoPost, setAutoPost] = useState(true);
  const [creativeCommonsOnly, setCreativeCommonsOnly] = useState(false);

  const [quota, setQuota] = useState<QuotaInfo | null>(null);
  const [daemon, setDaemon] = useState<DaemonStatus | null>(null);
  const [previewVideos, setPreviewVideos] = useState<DiscoveredVideo[]>([]);
  const [searching, setSearching] = useState(false);
  const [launching, setLaunching] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [launchedProjects, setLaunchedProjects] = useState<any[]>([]);
  const [deletingProjectId, setDeletingProjectId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refreshQuotaAndTasks = async () => {
    const res = await apiFetch('/api/autopilot/quota');
    if (res.success && res.data) {
      setQuota(res.data);
      if (res.data.daemon) {
        setDaemon(res.data.daemon);
        if (res.data.daemon.enabled && res.data.daemon.topic) {
          setTopic((prev) => prev || res.data.daemon.topic);
        }
      }
      if (Array.isArray(res.data.recentProjects)) {
        setLaunchedProjects(
          res.data.recentProjects.map((p: any) => ({
            id: p.id,
            title: p.title,
            duration: p.status === 'ready' ? `${p.clipsCount} clips ready` : p.status,
            willAutoPost: true,
          }))
        );
      }
    }
  };

  useEffect(() => {
    refreshQuotaAndTasks();
  }, []);

  useEffect(() => {
    if (!daemon?.enabled) return;
    const interval = setInterval(() => {
      refreshQuotaAndTasks();
    }, 6000);
    return () => clearInterval(interval);
  }, [daemon?.enabled]);

  const handleStopAutopilot = async () => {
    setStopping(true);
    setError(null);
    const res = await apiFetch('/api/autopilot/stop', { method: 'POST' });
    setStopping(false);
    if (res.success && res.data?.daemon) {
      setDaemon(res.data.daemon);
    } else {
      setError(res.error || 'Failed to stop 24x7 Auto-Pilot');
    }
  };

  const handleDeleteTask = async (projectId: string) => {
    setDeletingProjectId(projectId);
    setError(null);
    const res = await apiFetch(`/api/projects/${projectId}`, { method: 'DELETE' });
    setDeletingProjectId(null);
    if (res.success) {
      setLaunchedProjects((prev) => prev.filter((p) => p.id !== projectId));
      await refreshQuotaAndTasks();
    } else {
      setError(res.error || 'Failed to delete task');
    }
  };

  const handlePreviewSearch = async () => {
    if (!topic.trim()) return;
    setSearching(true);
    setError(null);
    setPreviewVideos([]);

    const res = await apiFetch('/api/autopilot/search', {
      method: 'POST',
      body: JSON.stringify({ topic: topic.trim(), maxVideos: 3, creativeCommonsOnly }),
    });

    setSearching(false);
    if (res.success && res.data) {
      setPreviewVideos(res.data);
      if (res.data.length === 0) {
        setError('No new YouTube videos found for this topic.');
      }
    } else {
      setError(res.error || 'Failed to search YouTube');
    }
  };

  const handleLaunchAutopilot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) return;

    setLaunching(true);
    setError(null);
    setLaunchedProjects([]);

    const res = await apiFetch('/api/autopilot/run', {
      method: 'POST',
      body: JSON.stringify({
        topic: topic.trim(),
        targetReels,
        autoPost,
        creativeCommonsOnly,
      }),
    });

    setLaunching(false);
    if (res.success && res.data) {
      setLaunchedProjects(res.data.projects || []);
      if (res.data.daemon) {
        setDaemon(res.data.daemon);
      }
      if (res.data.quota) {
        setQuota((prev) => (prev ? { ...prev, ...res.data.quota } : res.data.quota));
      }
    } else {
      setError(res.error || 'Failed to start Topic Auto-Pilot');
    }
  };

  return (
    <form onSubmit={handleLaunchAutopilot} className="space-y-5">
      <div className="space-y-1">
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          <Zap className="h-4 w-4 text-primary" />
          Topic Auto-Pilot (Auto-Fill Up to 10 Shorts/Day · 1.5h Gap)
        </h3>
        <p className="text-xs text-muted leading-relaxed">
          Enter a topic (e.g. &ldquo;gta 6 game play&rdquo;). ClipForge searches YouTube, clips Video #1 into viral 45–50s shorts, and queues them 1 by 1 every 1.5 hours (strictly max 10 Reels/24h). If Video #1 produces fewer than your remaining daily target, it automatically pulls Video #2, #3, etc.
        </p>
      </div>

      {/* Anti-Spam Daily Quota Banner */}
      {quota && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3 text-xs">
          <div className="flex items-center gap-2 text-emerald-300 font-semibold">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>
              Available Today: {quota.availableAutoSlots ?? quota.remainingToday} / {quota.safeDailyLimit} Reels
              {quota.queuedToday ? ` (${quota.queuedToday} already queued)` : ''}
              {quota.username ? ` · @${quota.username}` : ''}
            </span>
          </div>
          {typeof quota.metaQuotaUsage === 'number' && typeof quota.metaQuotaTotal === 'number' && (
            <span className="text-[11px] text-muted">
              Meta API 24h usage: {quota.metaQuotaUsage} / {quota.metaQuotaTotal}
            </span>
          )}
        </div>
      )}

      {/* Topic Input */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-3 h-4 w-4 text-muted" />
          <input
            type="text"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="e.g. GTA 6 crazy police chases, Valorant clutches, AI news..."
            required
            className="w-full rounded-xl border border-border bg-background-secondary py-2.5 pl-10 pr-4 text-sm text-white placeholder-muted focus:border-primary focus:outline-none"
          />
        </div>
        <button
          type="button"
          onClick={handlePreviewSearch}
          disabled={searching || !topic.trim()}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-border bg-card-hover px-4 py-2.5 text-xs font-semibold text-white hover:border-primary/50 disabled:opacity-50 transition"
        >
          {searching ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
          Preview Videos
        </button>
      </div>

      {/* Options Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
        <div className="rounded-xl border border-border bg-background-secondary p-3">
          <label className="block text-muted font-semibold mb-1.5">Daily Shorts Target (Auto-Fill)</label>
          <select
            value={targetReels}
            onChange={(e) => setTargetReels(Number(e.target.value))}
            className="w-full rounded-lg border border-border bg-card px-2.5 py-1.5 text-white focus:outline-none"
          >
            <option value={10}>Up to 10 Shorts/day (Max Safe)</option>
            <option value={5}>Up to 5 Shorts/day</option>
            <option value={3}>Up to 3 Shorts/day</option>
          </select>
        </div>

        <label className="flex items-center justify-between rounded-xl border border-border bg-background-secondary p-3 cursor-pointer">
          <div>
            <p className="font-semibold text-white flex items-center gap-1.5">
              <Instagram className="h-3.5 w-3.5 text-pink-400" />
              Auto-Post (1.5h Gap)
            </p>
            <p className="text-[11px] text-muted">Strictly max 10 Reels/24h</p>
          </div>
          <input
            type="checkbox"
            checked={autoPost}
            onChange={(e) => setAutoPost(e.target.checked)}
            className="h-4 w-4 accent-pink-500"
          />
        </label>

        <label className="flex items-center justify-between rounded-xl border border-border bg-background-secondary p-3 cursor-pointer">
          <div>
            <p className="font-semibold text-white">Creative Commons</p>
            <p className="text-[11px] text-muted">Prefer royalty-free clips + clean metadata</p>
          </div>
          <input
            type="checkbox"
            checked={creativeCommonsOnly}
            onChange={(e) => setCreativeCommonsOnly(e.target.checked)}
            className="h-4 w-4 accent-primary"
          />
        </label>
      </div>

      {/* Preview Discovered Videos */}
      {previewVideos.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-semibold text-white">Discovered YouTube Videos ({previewVideos.length}):</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {previewVideos.map((v) => (
              <div key={v.videoId} className="flex items-center gap-3 rounded-xl border border-border bg-background-secondary p-2.5">
                {v.thumbnail && (
                  <img src={v.thumbnail} alt={v.title} className="h-12 w-20 rounded-lg object-cover shrink-0" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-white truncate">{v.title}</p>
                  <p className="text-[11px] text-muted truncate">{v.author} • {v.timestamp}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 24x7 Continuous Status Banner */}
      {daemon?.enabled && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-primary/40 bg-primary/10 p-3.5 text-xs">
          <div className="flex items-start gap-2.5 min-w-0">
            <Activity className="h-4 w-4 text-primary shrink-0 mt-0.5 animate-pulse" />
            <div className="min-w-0">
              <p className="font-bold text-white">
                24x7 Auto-Pilot Running{daemon.topic ? ` · "${daemon.topic}"` : ''}
              </p>
              <p className="text-[11px] text-muted truncate">
                {daemon.lastStatus || 'Continuously monitoring quota and pulling new videos...'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleStopAutopilot}
            disabled={stopping}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/20 px-3.5 py-2 text-xs font-bold text-rose-200 hover:bg-rose-500/30 disabled:opacity-50 shrink-0 transition"
          >
            {stopping ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Square className="h-3.5 w-3.5 fill-current" />}
            Stop 24x7 Auto-Pilot
          </button>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-400">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-2.5">
        <button
          type="submit"
          disabled={launching || !topic.trim()}
          className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-primary to-pink-600 py-3 text-xs font-bold text-white shadow-lg shadow-primary/25 hover:opacity-95 disabled:opacity-50 transition"
        >
          {launching ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Starting 24x7 Auto-Pilot...
            </>
          ) : (
            <>
              <Rocket className="h-4 w-4" />
              {daemon?.enabled ? 'Update 24x7 Topic & Restart' : 'Start 24x7 Auto-Pilot'}
            </>
          )}
        </button>

        {daemon?.enabled && (
          <button
            type="button"
            onClick={handleStopAutopilot}
            disabled={stopping}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/15 px-5 py-3 text-xs font-bold text-rose-300 hover:bg-rose-500/25 disabled:opacity-50 transition"
          >
            {stopping ? <Loader2 className="h-4 w-4 animate-spin" /> : <Square className="h-4 w-4 fill-current" />}
            Stop
          </button>
        )}
      </div>

      {/* Launched Projects List */}
      {launchedProjects.length > 0 && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-bold text-emerald-300">
            <CheckCircle2 className="h-4 w-4" />
            Auto-Pilot Started! Processing {launchedProjects.length} video(s) in the background:
          </div>
          <div className="space-y-2">
            {launchedProjects.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card p-2.5 text-xs hover:border-primary/50 transition"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-white truncate">{p.title}</p>
                  <p className="text-[11px] text-muted">
                    {p.duration} • {p.willAutoPost ? 'Will auto-post #1 Reel to @destro_maniac' : 'Generate clips only (safe quota reached or auto-post off)'}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Link
                    href={`/dashboard/projects/${p.id}`}
                    className="inline-flex items-center gap-1 rounded-md border border-primary/30 bg-primary/10 px-2.5 py-1 text-primary font-semibold hover:bg-primary/20 transition"
                  >
                    Watch <ExternalLink className="h-3 w-3" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleDeleteTask(p.id)}
                    disabled={deletingProjectId === p.id}
                    className="inline-flex items-center gap-1 rounded-md border border-red-500/30 bg-red-500/10 px-2.5 py-1 text-red-300 font-semibold hover:bg-red-500/20 disabled:opacity-50 transition"
                    title="Delete task & cancel queued Reels"
                  >
                    {deletingProjectId === p.id ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Trash2 className="h-3 w-3" />
                    )}
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </form>
  );
}

