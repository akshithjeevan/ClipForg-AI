'use client';

import React, { useRef, useState, useEffect } from 'react';
import { Play, Pause, Volume2, VolumeX, Maximize } from 'lucide-react';
import { AspectRatio, ICaptionSettings, ITranscriptSegment } from '@clipforge/shared-types';

interface VideoPlayerProps {
  videoUrl: string;
  aspectRatio: AspectRatio;
  cropPosition: number; // 0-100%
  captionSettings?: ICaptionSettings;
  transcriptSegments?: ITranscriptSegment[];
  currentTime: number;
  duration: number;
  isPlaying: boolean;
  onTimeUpdate: (time: number) => void;
  onDurationChange: (duration: number) => void;
  onTogglePlay: () => void;
}

export function VideoPlayer({
  videoUrl,
  aspectRatio,
  cropPosition,
  captionSettings,
  transcriptSegments = [],
  currentTime,
  duration,
  isPlaying,
  onTimeUpdate,
  onDurationChange,
  onTogglePlay,
}: VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [activeWord, setActiveWord] = useState<string>('');
  const [activeSentence, setActiveSentence] = useState<string>('');

  // Aspect ratio styling
  const ratioStyles = {
    '9:16': 'aspect-[9/16] max-h-[560px]',
    '1:1': 'aspect-square max-h-[520px]',
    '4:5': 'aspect-[4/5] max-h-[540px]',
    '16:9': 'aspect-video w-full max-h-[500px]',
  }[aspectRatio] || 'aspect-[9/16]';

  // Synchronize playback state
  useEffect(() => {
    if (!videoRef.current) return;
    if (isPlaying && videoRef.current.paused) {
      videoRef.current.play().catch(() => {});
    } else if (!isPlaying && !videoRef.current.paused) {
      videoRef.current.pause();
    }
  }, [isPlaying]);

  // Handle external seek
  useEffect(() => {
    if (!videoRef.current) return;
    if (Math.abs(videoRef.current.currentTime - currentTime) > 0.3) {
      videoRef.current.currentTime = currentTime;
    }
  }, [currentTime]);

  // Extract synchronized subtitle text at current playback second
  useEffect(() => {
    if (!captionSettings?.enabled || transcriptSegments.length === 0) {
      setActiveSentence('');
      setActiveWord('');
      return;
    }

    const currentSeg = transcriptSegments.find(
      (s) => currentTime >= s.start && currentTime <= s.end
    );

    if (currentSeg) {
      setActiveSentence(currentSeg.text);

      if (currentSeg.words && currentSeg.words.length > 0) {
        const foundWord = currentSeg.words.find(
          (w) => currentTime >= w.start && currentTime <= w.end
        );
        setActiveWord(foundWord ? foundWord.word : '');
      } else {
        setActiveWord('');
      }
    } else {
      setActiveSentence('');
      setActiveWord('');
    }
  }, [currentTime, captionSettings, transcriptSegments]);

  return (
    <div className="relative flex flex-col items-center justify-center rounded-2xl bg-black/60 p-4 border border-border">
      {/* Video Viewport Container with aspect ratio and crop positioning */}
      <div className={`relative overflow-hidden rounded-xl bg-black shadow-2xl flex items-center justify-center ${ratioStyles}`}>
        <video
          ref={videoRef}
          src={videoUrl}
          className="h-full w-full object-cover transition-all"
          style={{
            objectPosition: `${cropPosition}% center`,
          }}
          onTimeUpdate={(e) => onTimeUpdate(e.currentTarget.currentTime)}
          onLoadedMetadata={(e) => onDurationChange(e.currentTarget.duration)}
          muted={isMuted}
          playsInline
        />

        {/* Live Attractive Hook Banner Preview (First 4.5s) */}
        {captionSettings?.showHookOverlay && captionSettings?.hookText?.trim() && currentTime <= 4.5 && (
          <div className="absolute top-6 left-3 right-3 text-center pointer-events-none select-none z-10">
            <span className="inline-block rounded-lg bg-black/80 px-3 py-1.5 text-sm font-black uppercase tracking-wide text-amber-300 border border-amber-400/30 shadow-xl backdrop-blur-sm">
              {captionSettings.hookText}
            </span>
          </div>
        )}

        {/* Live Synchronized Caption Overlay */}
        {captionSettings?.enabled && activeSentence && (
          <div
            className={`absolute left-0 right-0 px-4 text-center pointer-events-none select-none transition-all ${
              captionSettings.position === 'top'
                ? 'top-8'
                : captionSettings.position === 'middle'
                ? 'top-1/2 -translate-y-1/2'
                : 'bottom-12'
            }`}
          >
            {captionSettings.template === 'karaoke' && activeWord ? (
              <div className="inline-block rounded-lg bg-black/75 px-3 py-1.5 backdrop-blur-sm">
                <span className="text-xl font-extrabold uppercase tracking-wide text-amber-300 drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">
                  {activeWord}
                </span>
              </div>
            ) : captionSettings.template === 'bold' ? (
              <span className="text-lg font-black uppercase text-yellow-400 drop-shadow-[0_2px_6px_rgba(0,0,0,1)] bg-black/50 px-2 py-1 rounded">
                {activeSentence}
              </span>
            ) : (
              <span className="text-sm font-semibold text-white bg-black/70 px-3 py-1 rounded-md drop-shadow">
                {activeSentence}
              </span>
            )}
          </div>
        )}

        {/* Video Controls Hover Bar */}
        <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between rounded-lg bg-black/70 px-3 py-1.5 backdrop-blur-md opacity-0 hover:opacity-100 transition-opacity">
          <div className="flex items-center gap-3">
            <button
              onClick={onTogglePlay}
              className="text-white hover:text-primary transition"
            >
              {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </button>
            <button
              onClick={() => setIsMuted(!isMuted)}
              className="text-white hover:text-primary transition"
            >
              {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
          </div>
          <button
            onClick={() => videoRef.current?.requestFullscreen()}
            className="text-white hover:text-primary transition"
          >
            <Maximize className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

