'use client';

import React from 'react';
import { CaptionTemplate, ICaptionSettings } from '@clipforge/shared-types';

interface CaptionStyleSelectorProps {
  settings: ICaptionSettings;
  onChange: (updates: Partial<ICaptionSettings>) => void;
}

export function CaptionStyleSelector({ settings, onChange }: CaptionStyleSelectorProps) {
  const templates: { id: CaptionTemplate; label: string; preview: string; description: string }[] = [
    { id: 'karaoke', label: 'Viral Karaoke', preview: 'GROWTH', description: 'Animated word-by-word highlights' },
    { id: 'bold', label: 'Impact Bold', preview: 'SECRET', description: 'High-contrast bold punchy text' },
    { id: 'modern', label: 'Modern Sans', preview: 'Clean', description: 'Subtle dark translucent backing' },
    { id: 'minimal', label: 'Minimalist', preview: 'Subtitle', description: 'Clean bottom-aligned text' },
    { id: 'social', label: 'Social Pop', preview: 'TRENDING', description: 'Montserrat styled with drop shadow' },
  ];

  return (
    <div className="space-y-4">
      {/* Attractive Hook Title Banner Control */}
      <div className="rounded-xl border border-border/70 bg-background-secondary/70 p-3 space-y-2.5">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold text-white">Opening Hook Text (First 4.5s)</label>
          <button
            type="button"
            onClick={() => onChange({ showHookOverlay: !(settings.showHookOverlay ?? true) })}
            className={`relative inline-flex h-5 w-9 items-center rounded-full transition ${
              (settings.showHookOverlay ?? true) ? 'bg-primary' : 'bg-border'
            }`}
          >
            <span
              className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition ${
                (settings.showHookOverlay ?? true) ? 'translate-x-4.5' : 'translate-x-1'
              }`}
            />
          </button>
        </div>
        {(settings.showHookOverlay ?? true) && (
          <input
            type="text"
            maxLength={70}
            value={settings.hookText || ''}
            onChange={(e) => onChange({ hookText: e.target.value, showHookOverlay: true })}
            placeholder="e.g. WAIT FOR THE ENDING 🔥"
            className="w-full rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs text-white placeholder-muted focus:border-primary focus:outline-none"
          />
        )}
      </div>

      {/* Enable/Disable Toggle */}
      <div className="flex items-center justify-between">
        <label className="text-xs font-semibold text-white">Enable Speech Subtitles</label>
        <button
          type="button"
          onClick={() => onChange({ enabled: !settings.enabled })}
          className={`relative inline-flex h-5 w-9 items-center rounded-full transition ${
            settings.enabled ? 'bg-primary' : 'bg-border'
          }`}
        >
          <span
            className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition ${
              settings.enabled ? 'translate-x-4.5' : 'translate-x-1'
            }`}
          />
        </button>
      </div>

      {settings.enabled && (
        <>
          {/* Preset Cards */}
          <div className="grid grid-cols-2 gap-2">
            {templates.map((tmpl) => {
              const isSelected = settings.template === tmpl.id;
              return (
                <button
                  key={tmpl.id}
                  type="button"
                  onClick={() => onChange({ template: tmpl.id })}
                  className={`flex flex-col items-start p-2.5 rounded-xl border text-left transition ${
                    isSelected
                      ? 'border-primary bg-primary/10 shadow-sm shadow-primary/20'
                      : 'border-border bg-card-hover hover:border-border/80'
                  }`}
                >
                  <span className="text-[11px] font-bold text-white mb-0.5">{tmpl.label}</span>
                  <span className="text-[10px] text-muted">{tmpl.description}</span>
                </button>
              );
            })}
          </div>

          {/* Position Selector */}
          <div>
            <label className="text-xs font-semibold text-muted block mb-1.5">Subtitle Position</label>
            <div className="grid grid-cols-3 gap-2">
              {(['top', 'middle', 'bottom'] as const).map((pos) => (
                <button
                  key={pos}
                  type="button"
                  onClick={() => onChange({ position: pos })}
                  className={`py-1.5 rounded-lg border text-xs font-medium capitalize transition ${
                    settings.position === pos
                      ? 'border-primary bg-primary text-white'
                      : 'border-border bg-card text-muted hover:text-white'
                  }`}
                >
                  {pos}
                </button>
              ))}
            </div>
          </div>

          {/* Font Size Slider */}
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-muted">Font Size</span>
              <span className="text-white font-mono">{settings.fontSize || 24}px</span>
            </div>
            <input
              type="range"
              min={16}
              max={44}
              value={settings.fontSize || 24}
              onChange={(e) => onChange({ fontSize: parseInt(e.target.value, 10) })}
              className="w-full accent-primary h-1 bg-border rounded cursor-pointer"
            />
          </div>
        </>
      )}
    </div>
  );
}

