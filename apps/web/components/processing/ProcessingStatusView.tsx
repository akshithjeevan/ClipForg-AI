'use client';

import React from 'react';
import {
  FileVideo,
  Mic,
  Zap,
  Scissors,
  CheckCircle2,
  Clock,
  Loader2,
} from 'lucide-react';
import { JobProgressEvent } from '@clipforge/shared-types';

interface ProcessingStatusViewProps {
  currentEvent?: JobProgressEvent | null;
  overallProgress: number;
}

export function ProcessingStatusView({ currentEvent, overallProgress }: ProcessingStatusViewProps) {
  const stages = [
    { id: 'metadata', label: 'Extracting Video Metadata', icon: FileVideo, threshold: 10 },
    { id: 'audio', label: 'Audio Isolation & Processing', icon: Mic, threshold: 25 },
    { id: 'transcribe', label: 'AI Speech-to-Text Transcription', icon: Clock, threshold: 50 },
    { id: 'highlights', label: 'AI Highlight & Hook Detection', icon: Zap, threshold: 75 },
    { id: 'clips', label: 'Vertical Reframing & Preview Rendering', icon: Scissors, threshold: 95 },
  ];

  return (
    <div className="rounded-2xl border border-border bg-card p-6 space-y-6">
      {/* Live Header */}
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
            <h3 className="text-lg font-bold text-white">AI Processing Pipeline Active</h3>
          </div>
          <p className="text-xs text-muted">
            {currentEvent?.message || 'Analyzing audio frequencies, speech semantics, and visual pacing...'}
          </p>
        </div>
        <div className="text-right">
          <span className="text-2xl font-black text-primary">{overallProgress}%</span>
          <p className="text-[10px] text-muted">Total Progress</p>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-border">
        <div
          className="h-full bg-gradient-to-r from-primary to-primary-accent transition-all duration-500 ease-out shadow-sm shadow-primary/50"
          style={{ width: `${Math.max(5, overallProgress)}%` }}
        />
      </div>

      {/* Stage Flow */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-3 pt-2">
        {stages.map((stage) => {
          const Icon = stage.icon;
          const isDone = overallProgress >= stage.threshold;
          const isCurrent =
            overallProgress < stage.threshold &&
            overallProgress >= stage.threshold - 25;

          return (
            <div
              key={stage.id}
              className={`rounded-xl border p-3.5 transition ${
                isDone
                  ? 'border-emerald-500/40 bg-emerald-500/5'
                  : isCurrent
                  ? 'border-primary bg-primary/10 shadow-sm shadow-primary/10'
                  : 'border-border/60 bg-background-secondary/40 opacity-50'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <div
                  className={`rounded-lg p-2 ${
                    isDone
                      ? 'bg-emerald-500/20 text-emerald-400'
                      : isCurrent
                      ? 'bg-primary/20 text-primary'
                      : 'bg-card text-muted'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </div>
                {isDone ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                ) : isCurrent ? (
                  <Loader2 className="h-4 w-4 animate-spin text-primary" />
                ) : null}
              </div>
              <p className="text-xs font-semibold text-white leading-tight">{stage.label}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

