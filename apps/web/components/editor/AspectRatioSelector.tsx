'use client';

import React from 'react';
import { Smartphone, Monitor, Square, RectangleVertical } from 'lucide-react';
import { AspectRatio } from '@clipforge/shared-types';

interface AspectRatioSelectorProps {
  value: AspectRatio;
  onChange: (ratio: AspectRatio) => void;
}

export function AspectRatioSelector({ value, onChange }: AspectRatioSelectorProps) {
  const options: { id: AspectRatio; label: string; icon: any; note: string }[] = [
    { id: '9:16', label: '9:16 Vertical', icon: Smartphone, note: 'TikTok, Reels, Shorts' },
    { id: '1:1', label: '1:1 Square', icon: Square, note: 'Instagram & LinkedIn' },
    { id: '4:5', label: '4:5 Portrait', icon: RectangleVertical, note: 'Facebook & Instagram' },
    { id: '16:9', label: '16:9 Landscape', icon: Monitor, note: 'YouTube & Web' },
  ];

  return (
    <div className="grid grid-cols-2 gap-2">
      {options.map((opt) => {
        const Icon = opt.icon;
        const isSelected = value === opt.id;

        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChange(opt.id)}
            className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-left transition ${
              isSelected
                ? 'border-primary bg-primary/15 text-white shadow-sm shadow-primary/20'
                : 'border-border bg-card hover:bg-card-hover text-muted hover:text-white'
            }`}
          >
            <Icon className={`h-4 w-4 ${isSelected ? 'text-primary' : 'text-muted'}`} />
            <div>
              <p className="text-xs font-semibold">{opt.label}</p>
              <p className="text-[10px] text-muted">{opt.note}</p>
            </div>
          </button>
        );
      })}
    </div>
  );
}

