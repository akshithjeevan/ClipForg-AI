'use client';

import { useEffect, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import { JobProgressEvent } from '@clipforge/shared-types';
import { API_URL } from '../lib/api';

export function useProjectSocket(
  projectId?: string,
  onProgress?: (event: JobProgressEvent) => void,
  onProjectUpdated?: (data: any) => void
) {
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    if (!projectId) return;

    const socket = io(API_URL || undefined, {
      transports: ['websocket', 'polling'],
      withCredentials: true,
    });

    socketRef.current = socket;

    socket.on('connect', () => {
      socket.emit('join:project', projectId);
    });

    if (onProgress) {
      socket.on('job:progress', onProgress);
    }

    if (onProjectUpdated) {
      socket.on('project:updated', onProjectUpdated);
    }

    return () => {
      socket.emit('leave:project', projectId);
      socket.disconnect();
    };
  }, [projectId, onProgress, onProjectUpdated]);

  return socketRef.current;
}

