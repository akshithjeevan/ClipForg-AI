'use client';

import React from 'react';
import { MoveHorizontal, Focus } from 'lucide-react';

interface CropPositionControlProps {
  cropPosition: number; // 0% - 100%
  onChange: (pos: number) => void;
}

export function CropPositionControl({ cropPosition, onChange }: CropPositionControlProps) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="text-xs font-semibold text-white flex items-center gap-1.5">
          <Focus className="h-3.5 w-3.5 text-primary" />
          Smart Speaker Reframing
        </label>
        <span className="text-xs text-primary font-mono">{cropPosition}%</span>
      </div>

      <p className="text-[11px] text-muted">
        Adjust horizontal crop to center the active speaker for vertical 9:16 conversion.
      </p>

      <div className="flex items-center gap-2 pt-1">
        <span className="text-[10px] text-muted">Left</span>
        <input
          type="range"
          min={0}
          max={100}
          value={cropPosition}
          onChange={(e) => onChange(parseInt(e.target.value, 10))}
          className="w-full accent-primary h-1.5 bg-border rounded-lg cursor-pointer"
        />
        <span className="text-[10px] text-muted">Right</span>
      </div>

      <div className="flex justify-between pt-1">
        <button
          type="button"
          onClick={() => onChange(25)}
          className="text-[10px] text-muted hover:text-white px-2 py-0.5 rounded border border-border"
        >
          Left Focus
        </button>
        <button
          type="button"
          onClick={() => onChange(50)}
          className="text-[10px] text-primary font-semibold hover:text-primary-hover px-2 py-0.5 rounded border border-primary/30 bg-primary/10"
        >
          Center (Default)
        </button>
        <button
          type="button"
          onClick={() => onChange(75)}
          className="text-[10px] text-muted hover:text-white px-2 py-0.5 rounded border border-border"
        >
          Right Focus
        </button>
      </div>
    </div>
  );
}

