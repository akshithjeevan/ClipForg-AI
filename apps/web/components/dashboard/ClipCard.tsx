'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Play, Download, Edit3, Flame, Clock, Copy, Check, Instagram, Youtube, Send, Loader2, ExternalLink } from 'lucide-react';
import { IClip } from '@clipforge/shared-types';
import { formatDuration } from '../../lib/utils';
import { apiFetch, resolveMediaUrl } from '../../lib/api';
import { generateReelsCaption, generateShortsCaption } from '../../lib/socialCaptions';
import { Badge } from '../ui/Badge';

export function ClipCard({
  clip,
  onDownload,
  selectable,
  selected,
  onToggleSelect,
}: {
  clip: IClip;
  onDownload?: (clip: IClip) => void;
  selectable?: boolean;
  selected?: boolean;
  onToggleSelect?: (clipId: string) => void;
}) {
  const clipId = clip.id || (clip as any)._id;
  const [copiedPlatform, setCopiedPlatform] = useState<'reels' | 'shorts' | null>(null);
  const [previewPlatform, setPreviewPlatform] = useState<'reels' | 'shorts' | null>(null);
  const [postingIg, setPostingIg] = useState(false);
  const [postedReelUrl, setPostedReelUrl] = useState<string | null>(null);
  const [postError, setPostError] = useState<string | null>(null);

  const handlePublishInstagram = async () => {
    setPostingIg(true);
    setPostError(null);
    const res = await apiFetch(`/api/clips/${clipId}/publish/instagram`, {
      method: 'POST',
      body: JSON.stringify({ caption: generateReelsCaption(clip) }),
    });
    setPostingIg(false);
    if (res.success && res.data) {
      setPostedReelUrl(res.data.permalink || 'https://www.instagram.com/destro_maniac/reels/');
    } else {
      setPostError(res.error || 'Failed to post Reel');
    }
  };

  const handleCopyCaption = async (platform: 'reels' | 'shorts') => {
    const text = platform === 'reels' ? generateReelsCaption(clip) : generateShortsCaption(clip);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedPlatform(platform);
      setPreviewPlatform(platform);
      setTimeout(() => setCopiedPlatform((prev) => (prev === platform ? null : prev)), 2000);
    } catch {
      setPreviewPlatform(platform);
    }
  };
  return (
    <div
      className={`group relative flex flex-col overflow-hidden rounded-xl border bg-card transition hover:bg-card-hover ${
        selected ? 'border-pink-500 ring-2 ring-pink-500/40' : 'border-border hover:border-border/80'
      }`}
    >
      {/* 9:16 Vertical Thumbnail Preview */}
      <div className="relative aspect-[9/16] max-h-80 w-full bg-background-secondary overflow-hidden flex items-center justify-center">
        {selectable && clip.outputUrl && (
          <button
            type="button"
            onClick={() => onToggleSelect?.(clipId)}
            className={`absolute top-2.5 left-2.5 z-20 flex h-6 w-6 items-center justify-center rounded-md border transition ${
              selected
                ? 'border-pink-400 bg-pink-600 text-white shadow-lg'
                : 'border-white/40 bg-black/60 text-transparent hover:border-white'
            }`}
            title={selected ? 'Deselect clip' : 'Select clip to post'}
          >
            <Check className="h-3.5 w-3.5" />
          </button>
        )}

        {clip.thumbnailUrl ? (
          <img
            src={resolveMediaUrl(clip.thumbnailUrl)}
            alt={clip.title}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex flex-col items-center justify-center text-muted">
            <Play className="h-8 w-8 mb-1 opacity-40" />
            <span className="text-xs opacity-60">Ready to Render</span>
          </div>
        )}

        {/* Score Badge */}
        <div
          className={`absolute top-2.5 flex items-center gap-1 rounded-full bg-primary/90 px-2 py-0.5 text-xs font-bold text-white shadow-lg backdrop-blur-sm ${
            selectable && clip.outputUrl ? 'left-10' : 'left-2.5'
          }`}
        >
          <Flame className="h-3.5 w-3.5 text-amber-300" />
          <span>{clip.score} Score</span>
        </div>

        {/* Aspect Ratio Badge */}
        <div className="absolute top-2.5 right-2.5">
          <Badge variant="neutral">{clip.aspectRatio}</Badge>
        </div>

        {/* Duration */}
        <div className="absolute bottom-2.5 right-2.5 flex items-center gap-1 rounded bg-black/80 px-1.5 py-0.5 text-[10px] font-medium text-white backdrop-blur-sm">
          <Clock className="h-3 w-3" />
          {formatDuration(clip.duration)}
        </div>
      </div>

      {/* Info & Actions */}
      <div className="flex flex-1 flex-col justify-between p-3.5">
        <div>
          <h4 className="font-semibold text-sm text-white line-clamp-1">{clip.title}</h4>
          <p className="mt-1 text-xs text-muted line-clamp-2 italic">
            "{clip.hook || clip.description}"
          </p>
        </div>

        {/* Copiable Social Captions */}
        <div className="mt-3 space-y-2 border-t border-border/30 pt-2.5">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleCopyCaption('reels')}
              className="flex-1 flex items-center justify-center gap-1.5 rounded-lg bg-pink-500/10 px-2 py-1.5 text-[11px] font-medium text-pink-300 border border-pink-500/25 hover:bg-pink-500/20 transition"
              title="Copy Instagram Reels caption & hashtags"
            >
              {copiedPlatform === 'reels' ? (
                <>
                  <Check className="h-3 w-3 text-emerald-400" />
                  <span className="text-emerald-300">Copied!</span>
                </>
              ) : (
                <>
                  <Instagram className="h-3 w-3" />
                  <span>Reels Caption</span>
                  <Copy className="h-2.5 w-2.5 opacity-70" />
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleCopyCaption('shorts')}
              className="flex-1 flex items-center justify-center gap-1.5 rounded-lg bg-red-500/10 px-2 py-1.5 text-[11px] font-medium text-red-300 border border-red-500/25 hover:bg-red-500/20 transition"
              title="Copy YouTube Shorts caption & hashtags"
            >
              {copiedPlatform === 'shorts' ? (
                <>
                  <Check className="h-3 w-3 text-emerald-400" />
                  <span className="text-emerald-300">Copied!</span>
                </>
              ) : (
                <>
                  <Youtube className="h-3 w-3" />
                  <span>Shorts Caption</span>
                  <Copy className="h-2.5 w-2.5 opacity-70" />
                </>
              )}
            </button>
          </div>

          {previewPlatform && (
            <div className="rounded-lg border border-border/60 bg-background-secondary/80 p-2 text-[11px] text-muted-foreground">
              <div className="mb-1 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-white/70">
                <span>{previewPlatform === 'reels' ? 'Instagram Reels Caption' : 'YouTube Shorts Caption'}</span>
                <button
                  type="button"
                  onClick={() => setPreviewPlatform(null)}
                  className="text-muted hover:text-white"
                >
                  Hide
                </button>
              </div>
              <pre className="whitespace-pre-wrap font-sans text-[11px] leading-relaxed text-white/80 max-h-24 overflow-y-auto">
                {previewPlatform === 'reels' ? generateReelsCaption(clip) : generateShortsCaption(clip)}
              </pre>
            </div>
          )}
        </div>

        <div className="mt-3 space-y-2 border-t border-border/40 pt-3">
          {clip.outputUrl && (
            <div>
              {postedReelUrl ? (
                <a
                  href={postedReelUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full flex items-center justify-center gap-1.5 rounded-lg bg-emerald-500/15 py-1.5 text-xs font-semibold text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/25 transition"
                >
                  <Check className="h-3.5 w-3.5" />
                  Posted to @destro_maniac
                  <ExternalLink className="h-3 w-3" />
                </a>
              ) : (
                <button
                  type="button"
                  onClick={handlePublishInstagram}
                  disabled={postingIg}
                  className="w-full flex items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-pink-600/80 to-purple-600/80 py-1.5 text-xs font-semibold text-white hover:from-pink-600 hover:to-purple-600 disabled:opacity-60 transition"
                >
                  {postingIg ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                  {postingIg ? 'Posting to Instagram...' : 'Post to Instagram Reels'}
                </button>
              )}
              {postError && <p className="mt-1 text-[10px] text-rose-400 line-clamp-2">{postError}</p>}
            </div>
          )}

          <div className="flex items-center gap-2">
          <Link
            href={`/dashboard/editor/${clipId}`}
            className="flex-1 flex items-center justify-center gap-1.5 rounded-lg bg-card-hover py-1.5 text-xs font-medium text-white border border-border hover:border-primary/50 transition"
          >
            <Edit3 className="h-3.5 w-3.5 text-primary" />
            Edit Clip
          </Link>

          {clip.outputUrl ? (
            <a
              href={resolveMediaUrl(clip.outputUrl)}
              download={`${clip.title.replace(/\s+/g, '_')}.mp4`}
              className="flex items-center justify-center rounded-lg bg-primary/15 p-2 text-primary border border-primary/30 hover:bg-primary hover:text-white transition"
              title="Download MP4"
            >
              <Download className="h-3.5 w-3.5" />
            </a>
          ) : (
            <button
              onClick={() => onDownload?.(clip)}
              className="flex items-center justify-center rounded-lg bg-primary p-2 text-white hover:bg-primary-hover transition"
              title="Render & Export"
            >
              <Download className="h-3.5 w-3.5" />
            </button>
          )}
          </div>
        </div>
      </div>
    </div>
  );
}

