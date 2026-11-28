'use client';

import React, { useEffect, useState, use } from 'react';
import Link from 'next/link';
import {
  Scissors,
  Save,
  Download,
  Flame,
  ArrowLeft,
  Sliders,
  Subtitles,
  Smartphone,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { VideoPlayer } from '../../../../components/editor/VideoPlayer';
import { Timeline } from '../../../../components/editor/Timeline';
import { AspectRatioSelector } from '../../../../components/editor/AspectRatioSelector';
import { CaptionStyleSelector } from '../../../../components/editor/CaptionStyleSelector';
import { CropPositionControl } from '../../../../components/editor/CropPositionControl';
import { Badge } from '../../../../components/ui/Badge';
import { apiFetch, resolveMediaUrl } from '../../../../lib/api';
import { IClip, IVideo, ITranscript, AspectRatio, ICaptionSettings } from '@clipforge/shared-types';

export default function VideoEditorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [clip, setClip] = useState<IClip | null>(null);
  const [video, setVideo] = useState<IVideo | null>(null);
  const [transcript, setTranscript] = useState<ITranscript | null>(null);
  const [loading, setLoading] = useState(true);

  // Editor states
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(60);
  const [isPlaying, setIsPlaying] = useState(false);
  const [activeTab, setActiveTab] = useState<'framing' | 'captions' | 'info'>('framing');

  // Saving & Export states
  const [saving, setSaving] = useState(false);
  const [rendering, setRendering] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    async function loadClip() {
      setLoading(true);
      const res = await apiFetch(`/api/clips/${id}`);
      if (res.success && res.data) {
        setClip(res.data);
        setCurrentTime(res.data.startTime || 0);

        // Fetch source video and transcript
        if (res.data.videoId) {
          const vRes = await apiFetch(`/api/videos/${res.data.videoId}`);
          if (vRes.success && vRes.data) {
            setVideo(vRes.data);
            setDuration(vRes.data.duration || 60);
          }
          const tRes = await apiFetch(`/api/transcripts/video/${res.data.videoId}`);
          if (tRes.success && tRes.data) {
            setTranscript(tRes.data);
          }
        }
      }
      setLoading(false);
    }

    loadClip();
  }, [id]);

  const handleSave = async () => {
    if (!clip) return;
    setSaving(true);
    setSuccessMessage(null);
    setErrorMessage(null);

    const res = await apiFetch(`/api/clips/${clip.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        title: clip.title,
        startTime: clip.startTime,
        endTime: clip.endTime,
        aspectRatio: clip.aspectRatio,
        cropPosition: clip.cropPosition,
        captionSettings: clip.captionSettings,
      }),
    });

    setSaving(false);
    if (res.success) {
      setSuccessMessage('Editor settings saved successfully.');
      setTimeout(() => setSuccessMessage(null), 3000);
    } else {
      setErrorMessage(res.error || 'Failed to save settings');
    }
  };

  const handleRenderExport = async () => {
    if (!clip) return;
    setRendering(true);
    setSuccessMessage(null);
    setErrorMessage(null);

    // First ensure latest settings are saved
    await handleSave();

    const res = await apiFetch(`/api/clips/${clip.id}/render`, {
      method: 'POST',
    });

    setRendering(false);
    if (res.success && res.data) {
      setClip(res.data);
      setSuccessMessage('Video rendered and exported successfully! Download link updated.');
    } else {
      setErrorMessage(res.error || 'Rendering failed. Check FFmpeg logs.');
    }
  };

  if (loading || !clip) {
    return (
      <div className="flex h-96 items-center justify-center text-muted">
        <Loader2 className="h-6 w-6 animate-spin text-primary mr-2" />
        <span>Loading Video Editor...</span>
      </div>
    );
  }

  const effectiveVideoUrl = resolveMediaUrl(video?.url || clip.outputUrl || '');

  return (
    <div className="space-y-6">
      {/* Top Header Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border/50 pb-4">
        <div className="flex items-center gap-3">
          <Link
            href={`/dashboard/projects/${clip.projectId}`}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-card text-muted hover:text-white hover:bg-card-hover transition"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-white">{clip.title}</h1>
              <Badge variant="primary">{clip.aspectRatio}</Badge>
            </div>
            <p className="text-xs text-muted">
              Source: {video?.originalFileName || 'Video'} • Duration: {(clip.endTime - clip.startTime).toFixed(1)}s
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-3">
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-2 rounded-lg border border-border bg-card px-4 py-2 text-xs font-semibold text-white hover:bg-card-hover disabled:opacity-50 transition"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" /> : <Save className="h-3.5 w-3.5" />}
            Save Changes
          </button>

          <button
            onClick={handleRenderExport}
            disabled={rendering}
            className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-xs font-bold text-white shadow-lg shadow-primary/20 hover:bg-primary-hover disabled:opacity-50 transition"
          >
            {rendering ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Rendering FFmpeg...
              </>
            ) : (
              <>
                <Download className="h-3.5 w-3.5" />
                Render & Export MP4
              </>
            )}
          </button>

          {clip.outputUrl && (
            <a
              href={resolveMediaUrl(clip.outputUrl)}
              download={`${clip.title.replace(/\s+/g, '_')}.mp4`}
              className="flex items-center gap-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 px-3 py-2 text-xs font-bold text-emerald-400 hover:bg-emerald-500 hover:text-white transition"
            >
              <Download className="h-3.5 w-3.5" />
              Download Ready
            </a>
          )}
        </div>
      </div>

      {/* Notifications */}
      {successMessage && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-400">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}
      {errorMessage && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-400">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Main Studio Editor Layout: Left Controls + Center Video + Right Metadata */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT PANEL: Editing Controls Tabs */}
        <div className="lg:col-span-4 rounded-2xl border border-border bg-card p-5 space-y-5">
          {/* Tab Switcher */}
          <div className="flex rounded-xl bg-background-secondary p-1 border border-border">
            <button
              onClick={() => setActiveTab('framing')}
              className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                activeTab === 'framing' ? 'bg-primary text-white shadow' : 'text-muted hover:text-white'
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" />
              Framing
            </button>
            <button
              onClick={() => setActiveTab('captions')}
              className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                activeTab === 'captions' ? 'bg-primary text-white shadow' : 'text-muted hover:text-white'
              }`}
            >
              <Subtitles className="h-3.5 w-3.5" />
              Captions
            </button>
          </div>

          {activeTab === 'framing' ? (
            <div className="space-y-5">
              <div>
                <label className="text-xs font-semibold text-white block mb-2">Export Aspect Ratio</label>
                <AspectRatioSelector
                  value={clip.aspectRatio}
                  onChange={(ratio) => setClip({ ...clip, aspectRatio: ratio })}
                />
              </div>

              <div className="border-t border-border/50 pt-4">
                <CropPositionControl
                  cropPosition={clip.cropPosition ?? 50}
                  onChange={(pos) => setClip({ ...clip, cropPosition: pos })}
                />
              </div>
            </div>
          ) : (
            <CaptionStyleSelector
              settings={clip.captionSettings}
              onChange={(updates) =>
                setClip({
                  ...clip,
                  captionSettings: { ...clip.captionSettings, ...updates },
                })
              }
            />
          )}

          {/* Virality Card */}
          <div className="rounded-xl border border-border bg-background-secondary p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-white flex items-center gap-1">
                <Flame className="h-4 w-4 text-amber-400" />
                AI Virality Score
              </span>
              <span className="text-sm font-black text-amber-400">{clip.score}/100</span>
            </div>
            <p className="text-[11px] text-muted leading-relaxed">
              {clip.viralityReason || 'Strong curiosity hook with high content density.'}
            </p>
          </div>
        </div>

        {/* CENTER STAGE: Live Video Preview */}
        <div className="lg:col-span-8 space-y-4">
          <VideoPlayer
            videoUrl={effectiveVideoUrl}
            aspectRatio={clip.aspectRatio}
            cropPosition={clip.cropPosition ?? 50}
            captionSettings={clip.captionSettings}
            transcriptSegments={transcript?.segments || []}
            currentTime={currentTime}
            duration={duration}
            isPlaying={isPlaying}
            onTimeUpdate={(t) => setCurrentTime(t)}
            onDurationChange={(d) => setDuration(d)}
            onTogglePlay={() => setIsPlaying(!isPlaying)}
          />

          {/* BOTTOM TIMELINE SCRUBBER & TRIM CONTROLS */}
          <Timeline
            duration={duration}
            currentTime={currentTime}
            startTime={clip.startTime}
            endTime={clip.endTime}
            isPlaying={isPlaying}
            onTimeChange={(t) => setCurrentTime(t)}
            onTrimChange={(start, end) => setClip({ ...clip, startTime: start, endTime: end })}
            onTogglePlay={() => setIsPlaying(!isPlaying)}
          />
        </div>
      </div>
    </div>
  );
}

