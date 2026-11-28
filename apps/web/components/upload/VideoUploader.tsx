'use client';

import React, { useState, useRef } from 'react';
import { UploadCloud, FileVideo, AlertCircle, CheckCircle2 } from 'lucide-react';
import { formatBytes } from '../../lib/utils';
import { API_URL } from '../../lib/api';

interface VideoUploaderProps {
  projectId: string;
  onUploadSuccess: (video: any) => void;
}

export function VideoUploader({ projectId, onUploadSuccess }: VideoUploaderProps) {
  const [dragActive, setDragActive] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const validateFile = (selectedFile: File): boolean => {
    setError(null);
    const validExtensions = ['mp4', 'mov', 'webm', 'mkv', 'avi'];
    const ext = selectedFile.name.split('.').pop()?.toLowerCase();

    if (!ext || !validExtensions.includes(ext)) {
      setError(`Invalid format. Supported: ${validExtensions.join(', ')}`);
      return false;
    }

    if (selectedFile.size > 1024 * 1024 * 1024) {
      setError('File size exceeds the 1GB maximum upload limit.');
      return false;
    }

    return true;
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const droppedFile = e.dataTransfer.files[0];
      if (validateFile(droppedFile)) {
        setFile(droppedFile);
      }
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selectedFile = e.target.files[0];
      if (validateFile(selectedFile)) {
        setFile(selectedFile);
      }
    }
  };

  const startUpload = async () => {
    if (!file || !projectId) return;

    setUploading(true);
    setProgress(0);
    setError(null);

    const formData = new FormData();
    formData.append('video', file);

    const xhr = new XMLHttpRequest();
    const token = typeof window !== 'undefined' ? localStorage.getItem('clipforge_token') : null;

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        const percent = Math.round((event.loaded / event.total) * 100);
        setProgress(percent);
      }
    };

    xhr.onload = () => {
      setUploading(false);
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const res = JSON.parse(xhr.responseText);
          onUploadSuccess(res.data);
        } catch {
          setError('Failed to parse upload response');
        }
      } else {
        try {
          const res = JSON.parse(xhr.responseText);
          setError(res.error || 'Upload failed');
        } catch {
          setError(`Upload failed with HTTP status ${xhr.status}`);
        }
      }
    };

    xhr.onerror = () => {
      setUploading(false);
      setError('Network connection error during upload');
    };

    xhr.open('POST', `${API_URL}/api/videos/upload/${projectId}`);
    xhr.withCredentials = true;
    if (token) {
      xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    }
    xhr.send(formData);
  };

  return (
    <div className="space-y-4">
      {/* Drag & Drop Area */}
      <div
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
        onClick={() => !file && fileInputRef.current?.click()}
        className={`relative flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-10 text-center transition cursor-pointer ${
          dragActive
            ? 'border-primary bg-primary/10'
            : 'border-border bg-card/60 hover:border-border/80 hover:bg-card'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".mp4,.mov,.webm,.mkv,.avi"
          className="hidden"
          onChange={handleChange}
        />

        <div className="rounded-2xl bg-primary/15 p-4 text-primary shadow-inner mb-4">
          <UploadCloud className="h-8 w-8" />
        </div>

        <h3 className="text-base font-semibold text-white">
          Drop your long-form video here, or <span className="text-primary hover:underline">browse</span>
        </h3>
        <p className="mt-1 text-xs text-muted max-w-sm">
          Supports MP4, MOV, WEBM, MKV up to 1GB. Perfect for podcasts, interviews, tutorials, and recordings.
        </p>

        {file && (
          <div className="mt-6 flex items-center gap-3 rounded-xl border border-border bg-background-secondary p-3 w-full max-w-md">
            <div className="rounded-lg bg-primary/20 p-2 text-primary">
              <FileVideo className="h-5 w-5" />
            </div>
            <div className="flex-1 truncate text-left">
              <p className="text-xs font-semibold text-white truncate">{file.name}</p>
              <p className="text-[10px] text-muted">{formatBytes(file.size)}</p>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setFile(null);
                setProgress(0);
              }}
              className="text-xs text-muted hover:text-white px-2 py-1"
            >
              Change
            </button>
          </div>
        )}
      </div>

      {/* Upload Progress Bar */}
      {uploading && (
        <div className="rounded-xl border border-border bg-card p-4 space-y-2">
          <div className="flex justify-between text-xs font-medium">
            <span className="text-white">Uploading Video to Cloud Pipeline...</span>
            <span className="text-primary">{progress}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-border">
            <div
              className="h-full bg-gradient-to-r from-primary to-primary-accent transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      {/* Error Alert */}
      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-400">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Upload Action Button */}
      {file && !uploading && (
        <button
          onClick={startUpload}
          className="w-full flex items-center justify-center gap-2 rounded-xl bg-primary py-3 text-sm font-semibold text-white shadow-lg shadow-primary/25 hover:bg-primary-hover transition"
        >
          <UploadCloud className="h-4 w-4" />
          Upload and Start AI Pipeline
        </button>
      )}
    </div>
  );
}

