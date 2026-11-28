'use client';

import React, { useRef } from 'react';
import { Play, Pause, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { formatTimeCode } from '../../lib/utils';

interface TimelineProps {
  duration: number;
  currentTime: number;
  startTime: number;
  endTime: number;
  isPlaying: boolean;
  onTimeChange: (time: number) => void;
  onTrimChange: (start: number, end: number) => void;
  onTogglePlay: () => void;
}

export function Timeline({
  duration,
  currentTime,
  startTime,
  endTime,
  isPlaying,
  onTimeChange,
  onTrimChange,
  onTogglePlay,
}: TimelineProps) {
  const trackRef = useRef<HTMLDivElement>(null);

  const safeDuration = Math.max(1, duration);
  const startPercent = (startTime / safeDuration) * 100;
  const endPercent = (endTime / safeDuration) * 100;
  const currentPercent = (currentTime / safeDuration) * 100;

  const handleTrackClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!trackRef.current) return;
    const rect = trackRef.current.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const percent = Math.max(0, Math.min(1, clickX / rect.width));
    onTimeChange(percent * safeDuration);
  };

  return (
    <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
      {/* Controls Bar */}
      <div className="flex items-center justify-between border-b border-border/50 pb-2">
        <div className="flex items-center gap-3">
          <button
            onClick={onTogglePlay}
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-white hover:bg-primary-hover shadow-sm transition"
          >
            {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          </button>
          <button
            onClick={() => onTimeChange(startTime)}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-border text-muted hover:text-white hover:bg-card-hover transition"
            title="Jump to clip start"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <div className="text-xs font-mono font-medium text-white">
            <span className="text-primary">{formatTimeCode(currentTime)}</span>
            <span className="text-muted"> / {formatTimeCode(safeDuration)}</span>
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs text-muted">
          <span>Clip: <strong className="text-white font-mono">{formatTimeCode(startTime)} - {formatTimeCode(endTime)}</strong></span>
          <span className="rounded bg-primary/20 px-1.5 py-0.5 text-primary font-bold">
            {(endTime - startTime).toFixed(1)}s
          </span>
        </div>
      </div>

      {/* Interactive Timeline Track */}
      <div
        ref={trackRef}
        onClick={handleTrackClick}
        className="relative h-16 w-full cursor-pointer rounded-xl bg-background-secondary border border-border overflow-hidden select-none"
      >
        {/* Background waveform mock bars */}
        <div className="absolute inset-0 flex items-center justify-between px-2 opacity-20 pointer-events-none">
          {Array.from({ length: 80 }).map((_, i) => (
            <div
              key={i}
              className="w-1 bg-muted rounded-full"
              style={{ height: `${20 + (Math.sin(i * 0.4) * 15 + Math.random() * 25)}%` }}
            />
          ))}
        </div>

        {/* Selected Clip Highlight Range */}
        <div
          className="absolute top-0 bottom-0 bg-primary/25 border-x-2 border-primary transition-all"
          style={{
            left: `${startPercent}%`,
            width: `${Math.max(2, endPercent - startPercent)}%`,
          }}
        >
          {/* Start Trim Handle */}
          <div className="absolute left-0 top-0 bottom-0 w-3 bg-primary rounded-l cursor-ew-resize flex items-center justify-center">
            <div className="h-4 w-0.5 bg-white/80" />
          </div>

          {/* End Trim Handle */}
          <div className="absolute right-0 top-0 bottom-0 w-3 bg-primary rounded-r cursor-ew-resize flex items-center justify-center">
            <div className="h-4 w-0.5 bg-white/80" />
          </div>
        </div>

        {/* Current Playhead Scrubber */}
        <div
          className="absolute top-0 bottom-0 w-0.5 bg-white shadow-[0_0_8px_rgba(255,255,255,0.8)] z-10 pointer-events-none"
          style={{ left: `${currentPercent}%` }}
        >
          <div className="h-3 w-3 -ml-[5px] -mt-0.5 bg-white rounded-full shadow" />
        </div>
      </div>

      {/* Manual Trim Timestamp Sliders */}
      <div className="grid grid-cols-2 gap-4 pt-1">
        <div>
          <label className="text-[11px] font-semibold text-muted">Trim Start: {startTime.toFixed(1)}s</label>
          <input
            type="range"
            min={0}
            max={Math.max(0, endTime - 3)}
            step={0.5}
            value={startTime}
            onChange={(e) => onTrimChange(parseFloat(e.target.value), endTime)}
            className="w-full accent-primary h-1 bg-border rounded cursor-pointer"
          />
        </div>
        <div>
          <label className="text-[11px] font-semibold text-muted">Trim End: {endTime.toFixed(1)}s</label>
          <input
            type="range"
            min={startTime + 3}
            max={safeDuration}
            step={0.5}
            value={endTime}
            onChange={(e) => onTrimChange(startTime, parseFloat(e.target.value))}
            className="w-full accent-primary h-1 bg-border rounded cursor-pointer"
          />
        </div>
      </div>
    </div>
  );
}

