'use client';

import React, { useState } from 'react';
import { Link2, AlertCircle, Zap, Loader2 } from 'lucide-react';
import { apiFetch } from '../../lib/api';

interface UrlImporterProps {
  projectId?: string;
  onImportSuccess: (result: any) => void;
}

export function UrlImporter({ projectId, onImportSuccess }: UrlImporterProps) {
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [statusText, setStatusText] = useState('Downloading & analyzing video...');
  const [error, setError] = useState<string | null>(null);

  const handleImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;

    setLoading(true);
    setError(null);
    setStatusText('Contacting video host & initializing stream...');

    const timer = setTimeout(() => {
      setStatusText('Downloading media, extracting audio & starting AI shorts engine...');
    }, 4000);

    try {
      const endpoint = projectId && projectId !== 'temp' ? `/api/videos/import/${projectId}` : '/api/videos/import';
      const res = await apiFetch(endpoint, {
        method: 'POST',
        body: JSON.stringify({ url: url.trim() }),
      });

      clearTimeout(timer);
      setLoading(false);

      if (res.success && res.data) {
        onImportSuccess(res.data);
      } else {
        setError(res.error || 'Failed to import video. Please check the URL or upload directly.');
      }
    } catch (err: any) {
      clearTimeout(timer);
      setLoading(false);
      setError(err.message || 'Network error while importing video');
    }
  };

  return (
    <form onSubmit={handleImport} className="space-y-4">
      <div className="rounded-2xl border border-border bg-card/60 p-6 space-y-4">
        <div>
          <label className="block text-sm font-semibold text-white mb-1.5">
            Import from Video URL
          </label>
          <p className="text-xs text-muted mb-3">
            Paste any public YouTube URL or direct MP4/MOV media link. ClipForge AI will download, transcribe, identify viral moments, and generate vertical shorts automatically.
          </p>

          <div className="relative flex items-center">
            <Link2 className="absolute left-3.5 h-4 w-4 text-muted" />
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=... or direct .mp4 link"
              required
              disabled={loading}
              className="w-full rounded-xl border border-border bg-background-secondary py-2.5 pl-10 pr-4 text-sm text-white placeholder-muted focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-50"
            />
          </div>
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-400">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {loading && (
          <div className="rounded-xl border border-primary/30 bg-primary/10 p-4 space-y-2">
            <div className="flex items-center gap-2.5 text-xs font-semibold text-primary">
              <Loader2 className="h-4 w-4 animate-spin text-primary" />
              <span>{statusText}</span>
            </div>
            <p className="text-[11px] text-muted pl-6.5">
              Please keep this tab open while the stream is fetched and AI highlight detection is initiated.
            </p>
          </div>
        )}

        <button
          type="submit"
          disabled={loading || !url.trim()}
          className="w-full flex items-center justify-center gap-2 rounded-xl bg-primary py-2.5 text-sm font-semibold text-white shadow-lg shadow-primary/20 hover:bg-primary-hover disabled:opacity-50 transition"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Importing & Processing...
            </>
          ) : (
            <>
              <Zap className="h-4 w-4" />
              Generate Shorts from URL
            </>
          )}
        </button>
      </div>
    </form>
  );
}
