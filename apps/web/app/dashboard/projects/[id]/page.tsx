'use client';

import React, { useEffect, useState, use } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Zap,
  Scissors,
  FileText,
  Clock,
  Video as VideoIcon,
  Flame,
  ArrowLeft,
  Trash2,
  Loader2,
  Send,
  CheckCircle2,
} from 'lucide-react';
import { DashboardHeader } from '../../../../components/DashboardHeader';
import { ProcessingStatusView } from '../../../../components/processing/ProcessingStatusView';
import { ClipCard } from '../../../../components/dashboard/ClipCard';
import { Badge } from '../../../../components/ui/Badge';
import { useProjectSocket } from '../../../../hooks/useSocket';
import { apiFetch } from '../../../../lib/api';
import { formatDuration } from '../../../../lib/utils';
import { generateReelsCaption } from '../../../../lib/socialCaptions';
import { IProject, IVideo, IClip, ITranscript, JobProgressEvent } from '@clipforge/shared-types';

export default function ProjectDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [project, setProject] = useState<IProject | null>(null);
  const [video, setVideo] = useState<IVideo | null>(null);
  const [clips, setClips] = useState<IClip[]>([]);
  const [transcript, setTranscript] = useState<ITranscript | null>(null);
  const [loading, setLoading] = useState(true);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [postingAll, setPostingAll] = useState(false);
  const [postAllProgress, setPostAllProgress] = useState<string | null>(null);
  const [postAllError, setPostAllError] = useState<string | null>(null);
  const [selectedClipIds, setSelectedClipIds] = useState<string[]>([]);

  const toggleSelectClip = (clipId: string) => {
    setSelectedClipIds((prev) =>
      prev.includes(clipId) ? prev.filter((item) => item !== clipId) : [...prev, clipId]
    );
  };

  const handleToggleSelectAll = () => {
    const readyIds = clips.filter((c) => Boolean(c.outputUrl)).map((c) => c.id || (c as any)._id);
    if (selectedClipIds.length === readyIds.length) {
      setSelectedClipIds([]);
    } else {
      setSelectedClipIds(readyIds);
    }
  };

  const publishClipBatch = async (targetClips: IClip[]) => {
    if (targetClips.length === 0) return;

    setPostingAll(true);
    setPostAllError(null);
    let successCount = 0;

    for (let i = 0; i < targetClips.length; i++) {
      const c = targetClips[i];
      const clipId = c.id || (c as any)._id;
      setPostAllProgress(`Posting ${i + 1}/${targetClips.length} to Instagram...`);
      const res = await apiFetch(`/api/clips/${clipId}/publish/instagram`, {
        method: 'POST',
        body: JSON.stringify({ caption: generateReelsCaption(c) }),
      });
      if (res.success) {
        successCount++;
      } else {
        setPostAllError(res.error || `Failed on clip ${i + 1}`);
      }
    }

    setPostingAll(false);
    setPostAllProgress(`Posted ${successCount}/${targetClips.length} Reels to Instagram!`);
  };

  const handlePostAllInstagram = async () => {
    await publishClipBatch(clips.filter((c) => Boolean(c.outputUrl)));
  };

  const handlePostSelectedInstagram = async () => {
    const selected = clips.filter((c) => Boolean(c.outputUrl) && selectedClipIds.includes(c.id || (c as any)._id));
    await publishClipBatch(selected);
  };

  const handleDeleteProject = async () => {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setDeleting(true);
    const res = await apiFetch(`/api/projects/${id}`, { method: 'DELETE' });
    setDeleting(false);
    if (res.success) {
      router.push('/dashboard/projects');
    } else {
      setConfirmDelete(false);
    }
  };

  // Live Socket progress
  const [liveEvent, setLiveEvent] = useState<JobProgressEvent | null>(null);
  const [overallProgress, setOverallProgress] = useState(0);

  const loadData = async () => {
    const res = await apiFetch(`/api/projects/${id}`);
    if (res.success && res.data) {
      setProject(res.data.project);
      setVideo(res.data.video);
      setClips(res.data.clips || []);
      setTranscript(res.data.transcript);
      if (res.data.project.status === 'ready') {
        setOverallProgress(100);
      }
    }
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, [id]);

  // Hook into real-time Socket.IO room
  useProjectSocket(
    id,
    (event: JobProgressEvent) => {
      setLiveEvent(event);
      setOverallProgress(event.progress);
      if (event.status === 'completed') {
        loadData();
      }
    },
    (updated) => {
      if (updated.clips) {
        setClips(updated.clips);
      }
    }
  );

  const isProcessing = project?.status === 'processing' || (overallProgress > 0 && overallProgress < 100);

  return (
    <div className="space-y-8">
      <div>
        <Link
          href="/dashboard/projects"
          className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-white transition mb-4"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Projects
        </Link>
        <DashboardHeader
          title={project?.title || 'Project Details'}
          subtitle={`Source: ${video?.originalFileName || 'Uploaded Video'} • Duration: ${formatDuration(video?.duration || 0)}`}
          action={
            <div className="flex items-center gap-2">
              <Badge variant={project?.status === 'ready' ? 'success' : 'warning'}>
                {project?.status}
              </Badge>
              {confirmDelete ? (
                <>
                  <button
                    type="button"
                    onClick={handleDeleteProject}
                    disabled={deleting}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-500 transition disabled:opacity-60"
                  >
                    {deleting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                    {deleting ? 'Deleting...' : 'Confirm Delete'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    disabled={deleting}
                    className="rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-medium text-muted hover:text-white transition"
                  >
                    Cancel
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={handleDeleteProject}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-1.5 text-xs font-medium text-red-300 hover:bg-red-500/20 transition"
                  title="Delete Project"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
              )}
            </div>
          }
        />
      </div>

      {/* REAL-TIME PROCESSING TRACKER */}
      {isProcessing && (
        <ProcessingStatusView
          currentEvent={liveEvent}
          overallProgress={overallProgress}
        />
      )}

      {/* SUGGESTED CLIPS GRID */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Zap className="h-5 w-5 text-primary" />
              Suggested Short Clips ({clips.length})
            </h2>
            <p className="text-xs text-muted">
              AI identified moments with the highest virality scores and narrative hooks.
            </p>
          </div>

          {clips.some((c) => Boolean(c.outputUrl)) && (
            <div className="flex flex-col items-end gap-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleToggleSelectAll}
                  disabled={postingAll}
                  className="rounded-xl border border-border bg-card px-3 py-2 text-xs font-semibold text-white hover:bg-card-hover disabled:opacity-60 transition"
                >
                  {selectedClipIds.length === clips.filter((c) => Boolean(c.outputUrl)).length
                    ? 'Deselect All'
                    : 'Select All'}
                </button>

                {selectedClipIds.length > 0 && (
                  <button
                    type="button"
                    onClick={handlePostSelectedInstagram}
                    disabled={postingAll}
                    className="inline-flex items-center gap-2 rounded-xl border border-pink-500/40 bg-pink-500/15 px-3.5 py-2 text-xs font-bold text-pink-200 hover:bg-pink-500/25 disabled:opacity-60 transition"
                  >
                    {postingAll ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                    Post Selected ({selectedClipIds.length})
                  </button>
                )}

                <button
                  type="button"
                  onClick={handlePostAllInstagram}
                  disabled={postingAll}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-pink-600 to-purple-600 px-4 py-2 text-xs font-bold text-white shadow-lg shadow-pink-500/20 hover:opacity-90 disabled:opacity-60 transition"
                >
                  {postingAll ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                  {postingAll ? postAllProgress : `Post All (${clips.filter((c) => Boolean(c.outputUrl)).length}) to Instagram`}
                </button>
              </div>
              {!postingAll && postAllProgress && (
                <span className="inline-flex items-center gap-1 text-[11px] text-emerald-400">
                  <CheckCircle2 className="h-3 w-3" />
                  {postAllProgress}
                </span>
              )}
              {postAllError && (
                <span className="text-[11px] text-rose-400">{postAllError}</span>
              )}
            </div>
          )}
        </div>

        {clips.length === 0 && !isProcessing ? (
          <div className="rounded-xl border border-border bg-card p-10 text-center text-muted">
            <Scissors className="h-8 w-8 mx-auto mb-2 opacity-40 text-primary" />
            <p className="text-sm font-semibold text-white">No clips generated yet</p>
            <p className="text-xs text-muted mt-1">Processing will populate viral clips shortly.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {clips.map((clip) => {
              const cid = clip.id || (clip as any)._id;
              return (
                <ClipCard
                  key={cid}
                  clip={clip}
                  selectable
                  selected={selectedClipIds.includes(cid)}
                  onToggleSelect={toggleSelectClip}
                />
              );
            })}
          </div>
        )}
      </div>

      {/* TRANSCRIPT DRAWER / SECTION */}
      {transcript && transcript.segments.length > 0 && (
        <div className="rounded-2xl border border-border bg-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <FileText className="h-4 w-4 text-primary" />
              AI Synchronized Speech Transcript
            </h3>
            <span className="text-xs text-muted font-mono">
              Language: {transcript.language.toUpperCase()} • {transcript.segments.length} segments
            </span>
          </div>

          <div className="max-h-60 overflow-y-auto space-y-2 pr-2 text-xs">
            {transcript.segments.map((seg, idx) => (
              <div
                key={idx}
                className="flex items-start gap-3 rounded-lg border border-border/40 bg-background-secondary p-2.5 transition hover:border-primary/40"
              >
                <span className="shrink-0 font-mono text-[11px] text-primary font-bold">
                  [{formatDuration(seg.start)} - {formatDuration(seg.end)}]
                </span>
                <p className="text-white/90 leading-relaxed">{seg.text}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

