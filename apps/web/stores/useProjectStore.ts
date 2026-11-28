import { create } from 'zustand';
import { IProject, IClip, IVideo, ITranscript } from '@clipforge/shared-types';
import { apiFetch } from '../lib/api';

interface ProjectState {
  currentProject: IProject | null;
  video: IVideo | null;
  clips: IClip[];
  transcript: ITranscript | null;
  isLoading: boolean;
  error: string | null;
  fetchProject: (projectId: string) => Promise<void>;
  updateClipInStore: (clipId: string, updates: Partial<IClip>) => void;
  setClips: (clips: IClip[]) => void;
}

export const useProjectStore = create<ProjectState>((set) => ({
  currentProject: null,
  video: null,
  clips: [],
  transcript: null,
  isLoading: false,
  error: null,

  fetchProject: async (projectId: string) => {
    set({ isLoading: true, error: null });
    const res = await apiFetch(`/api/projects/${projectId}`);
    if (res.success && res.data) {
      set({
        currentProject: res.data.project,
        video: res.data.video,
        clips: res.data.clips || [],
        transcript: res.data.transcript,
        isLoading: false,
      });
    } else {
      set({ error: res.error || 'Failed to load project', isLoading: false });
    }
  },

  updateClipInStore: (clipId: string, updates: Partial<IClip>) => {
    set((state) => ({
      clips: state.clips.map((c) => (c.id === clipId ? { ...c, ...updates } : c)),
    }));
  },

  setClips: (clips: IClip[]) => {
    set({ clips });
  },
}));

