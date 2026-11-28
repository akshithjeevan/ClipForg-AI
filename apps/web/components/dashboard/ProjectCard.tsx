'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Play, Clock, Scissors, Calendar, Trash2, Loader2 } from 'lucide-react';
import { IProject } from '@clipforge/shared-types';
import { formatDuration } from '../../lib/utils';
import { apiFetch, resolveMediaUrl } from '../../lib/api';
import { Badge } from '../ui/Badge';

export function ProjectCard({
  project,
  onDeleted,
}: {
  project: IProject;
  onDeleted?: (projectId: string) => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const statusVariant = {
    ready: 'success',
    processing: 'warning',
    created: 'neutral',
    failed: 'danger',
  }[project.status] as any;

  const handleDelete = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!confirming) {
      setConfirming(true);
      return;
    }

    setDeleting(true);
    const res = await apiFetch(`/api/projects/${project.id}`, { method: 'DELETE' });
    setDeleting(false);
    if (res.success) {
      onDeleted?.(project.id);
    } else {
      setConfirming(false);
    }
  };

  const handleCancelDelete = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setConfirming(false);
  };

  return (
    <Link
      href={`/dashboard/projects/${project.id}`}
      className="group relative flex flex-col overflow-hidden rounded-xl border border-border bg-card transition hover:border-border/80 hover:bg-card-hover"
    >
      {/* Thumbnail Aspect Box */}
      <div className="relative aspect-video w-full bg-background-secondary overflow-hidden flex items-center justify-center">
        {project.thumbnailUrl ? (
          <img
            src={resolveMediaUrl(project.thumbnailUrl)}
            alt={project.title}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex flex-col items-center justify-center text-muted">
            <Play className="h-8 w-8 mb-1 opacity-40" />
            <span className="text-xs opacity-60">No Preview</span>
          </div>
        )}

        <div className="absolute top-2.5 left-2.5 z-10 flex items-center gap-1">
          {confirming ? (
            <>
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting}
                className="flex items-center gap-1 rounded-lg bg-red-600 px-2.5 py-1 text-[11px] font-semibold text-white shadow-lg hover:bg-red-500 transition disabled:opacity-60"
              >
                {deleting ? <Loader2 className="h-3 w-3 animate-spin" /> : <Trash2 className="h-3 w-3" />}
                {deleting ? 'Deleting...' : 'Confirm'}
              </button>
              <button
                type="button"
                onClick={handleCancelDelete}
                disabled={deleting}
                className="rounded-lg bg-black/80 px-2 py-1 text-[11px] font-medium text-white/80 hover:text-white backdrop-blur-sm transition"
              >
                Cancel
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={handleDelete}
              className="flex items-center justify-center rounded-lg bg-black/70 p-1.5 text-white/70 opacity-0 group-hover:opacity-100 hover:bg-red-600 hover:text-white backdrop-blur-sm transition"
              title="Delete project"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="absolute top-2.5 right-2.5">
          <Badge variant={statusVariant}>{project.status}</Badge>
        </div>

        {(project.duration ?? 0) > 0 && (
          <div className="absolute bottom-2.5 right-2.5 flex items-center gap-1 rounded bg-black/80 px-1.5 py-0.5 text-[10px] font-medium text-white backdrop-blur-sm">
            <Clock className="h-3 w-3" />
            {formatDuration(project.duration || 0)}
          </div>
        )}
      </div>

      {/* Info Section */}
      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <h3 className="font-semibold text-white truncate group-hover:text-primary transition">
            {project.title}
          </h3>
          <p className="mt-1 text-xs text-muted line-clamp-2">
            {project.description || 'AI Video Clipping Project'}
          </p>
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-border/40 pt-3 text-xs text-muted">
          <div className="flex items-center gap-1">
            <Scissors className="h-3.5 w-3.5 text-primary" />
            <span>{project.clipsCount ?? 0} clips</span>
          </div>
          <div className="flex items-center gap-1">
            <Calendar className="h-3.5 w-3.5" />
            <span>{new Date(project.createdAt).toLocaleDateString()}</span>
          </div>
        </div>
      </div>
    </Link>
  );
}
