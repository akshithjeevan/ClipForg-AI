'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { UploadCloud, Link2, Zap, AlertCircle, FileVideo } from 'lucide-react';
import { DashboardHeader } from '../../../components/DashboardHeader';
import { UrlImporter } from '../../../components/upload/UrlImporter';
import { TopicAutopilot } from '../../../components/upload/TopicAutopilot';
import { apiFetch, API_URL } from '../../../lib/api';
import { formatBytes } from '../../../lib/utils';

export default function CreateProjectPage() {
  const router = useRouter();
  const [activeTab, setActiveTabState] = useState<'upload' | 'url' | 'autopilot'>(() => {
    if (typeof window !== 'undefined') {
      const saved = sessionStorage.getItem('clipforge_create_tab');
      if (saved === 'upload' || saved === 'url' || saved === 'autopilot') return saved;
    }
    return 'upload';
  });
  const setActiveTab = (tab: 'upload' | 'url' | 'autopilot') => {
    setActiveTabState(tab);
    if (typeof window !== 'undefined') {
      sessionStorage.setItem('clipforge_create_tab', tab);
    }
  };
  const [file, setFile] = useState<File | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const validateFile = (selectedFile: File): boolean => {
    setError(null);
    const validExtensions = ['mp4', 'mov', 'webm', 'mkv', 'avi'];
    const ext = selectedFile.name.split('.').pop()?.toLowerCase();

    if (!ext || !validExtensions.includes(ext)) {
      setError(`Invalid format. Supported formats: ${validExtensions.join(', ')}`);
      return false;
    }

    if (selectedFile.size > 1024 * 1024 * 1024) {
      setError('File size exceeds the 1GB maximum upload limit.');
      return false;
    }

    return true;
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const droppedFile = e.dataTransfer.files[0];
      if (validateFile(droppedFile)) {
        setFile(droppedFile);
        uploadDirectly(droppedFile);
      }
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selectedFile = e.target.files[0];
      if (validateFile(selectedFile)) {
        setFile(selectedFile);
        uploadDirectly(selectedFile);
      }
    }
  };

  const uploadDirectly = async (selectedFile: File) => {
    setUploading(true);
    setProgress(0);
    setError(null);

    // 1. Auto-create project using clean filename as title
    const cleanTitle = selectedFile.name
      .replace(/\.[^/.]+$/, '')
      .replace(/[_-]+/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase());

    const projRes = await apiFetch('/api/projects', {
      method: 'POST',
      body: JSON.stringify({
        title: cleanTitle || 'Untitled Video Project',
        sourceType: 'upload',
      }),
    });

    if (!projRes.success || !projRes.data) {
      setError(projRes.error || 'Failed to initialize project');
      setUploading(false);
      return;
    }

    const projectId = projRes.data.id;

    // 2. Upload video file to project
    const formData = new FormData();
    formData.append('video', selectedFile);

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
        // Redirect straight to project processing view
        router.push(`/dashboard/projects/${projectId}`);
      } else {
        try {
          const res = JSON.parse(xhr.responseText);
          setError(res.error || 'Upload failed');
        } catch {
          setError(`Upload failed with status ${xhr.status}`);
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

  const handleUrlSuccess = (data: any) => {
    const projectId = data?.project?._id || data?.project?.id;
    if (projectId) {
      router.push(`/dashboard/projects/${projectId}`);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <DashboardHeader
        title="Create Clips"
        subtitle="Upload any video to automatically detect viral moments, add animated captions, and make shorts."
      />

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-400">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Main Upload / Import Container */}
      <div className="rounded-2xl border border-border bg-card p-6 space-y-6">
        {/* Tab Switcher */}
        <div className="flex rounded-xl bg-background-secondary p-1 border border-border">
          <button
            type="button"
            onClick={() => setActiveTab('upload')}
            className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-semibold transition ${
              activeTab === 'upload'
                ? 'bg-primary text-white shadow'
                : 'text-muted hover:text-white'
            }`}
          >
            <UploadCloud className="h-4 w-4" />
            Upload Video File
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('url')}
            className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-semibold transition ${
              activeTab === 'url'
                ? 'bg-primary text-white shadow'
                : 'text-muted hover:text-white'
            }`}
          >
            <Link2 className="h-4 w-4" />
            Import from Video URL
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('autopilot')}
            className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-semibold transition ${
              activeTab === 'autopilot'
                ? 'bg-gradient-to-r from-primary to-pink-600 text-white shadow'
                : 'text-muted hover:text-white'
            }`}
          >
            <Zap className="h-4 w-4" />
            Topic Auto-Pilot
          </button>
        </div>

        {activeTab === 'upload' ? (
          <div className="space-y-4">
            {/* Drag & Drop Zone */}
            <div
              onDragEnter={handleDrag}
              onDragLeave={handleDrag}
              onDragOver={handleDrag}
              onDrop={handleDrop}
              onClick={() => !uploading && fileInputRef.current?.click()}
              className={`relative flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-12 text-center transition cursor-pointer ${
                dragActive
                  ? 'border-primary bg-primary/10'
                  : 'border-border bg-background-secondary/50 hover:border-primary/50 hover:bg-card-hover'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".mp4,.mov,.webm,.mkv,.avi"
                className="hidden"
                disabled={uploading}
                onChange={handleFileChange}
              />

              <div className="rounded-2xl bg-primary/15 p-4 text-primary shadow-inner mb-4">
                <UploadCloud className="h-9 w-9" />
              </div>

              <h3 className="text-base font-bold text-white">
                Drag and drop your video here, or <span className="text-primary hover:underline">browse files</span>
              </h3>
              <p className="mt-1.5 text-xs text-muted max-w-md">
                Supports MP4, MOV, WEBM, MKV up to 1GB. Just drop your file and AI will immediately begin generating shorts.
              </p>
            </div>

            {/* Live Upload Progress */}
            {uploading && (
              <div className="rounded-xl border border-border bg-background-secondary p-4 space-y-2">
                <div className="flex justify-between items-center text-xs font-semibold">
                  <span className="text-white flex items-center gap-2">
                    <FileVideo className="h-4 w-4 text-primary" />
                    Uploading {file?.name} ({formatBytes(file?.size || 0)})...
                  </span>
                  <span className="text-primary font-mono">{progress}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-border">
                  <div
                    className="h-full bg-gradient-to-r from-primary to-primary-accent transition-all duration-300 shadow-sm shadow-primary/50"
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <p className="text-[11px] text-muted">
                  Preparing video for speech transcription, highlight analysis, and vertical shorts generation...
                </p>
              </div>
            )}
          </div>
        ) : activeTab === 'url' ? (
          <div>
            <UrlImporter
              projectId="temp"
              onImportSuccess={handleUrlSuccess}
            />
          </div>
        ) : (
          <TopicAutopilot />
        )}
      </div>
    </div>
  );
}
