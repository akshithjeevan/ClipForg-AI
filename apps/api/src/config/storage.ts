import fs from 'fs';
import path from 'path';
import { env } from './env';

const BASE_STORAGE_DIR = path.resolve(process.cwd(), env.STORAGE_LOCAL_PATH);

// Ensure storage subfolders exist
export const STORAGE_DIRS = {
  uploads: path.join(BASE_STORAGE_DIR, 'uploads'),
  audio: path.join(BASE_STORAGE_DIR, 'audio'),
  clips: path.join(BASE_STORAGE_DIR, 'clips'),
  thumbnails: path.join(BASE_STORAGE_DIR, 'thumbnails'),
  temp: path.join(BASE_STORAGE_DIR, 'temp'),
};

export function initStorageDirectories(): void {
  Object.values(STORAGE_DIRS).forEach((dir) => {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  });
  console.log(`[Storage] Initialized storage at ${BASE_STORAGE_DIR}`);
}

export function getStoragePath(subDir: keyof typeof STORAGE_DIRS, filename: string): string {
  return path.join(STORAGE_DIRS[subDir], filename);
}

export function getFileUrl(subDir: keyof typeof STORAGE_DIRS, filename: string): string {
  return `${env.API_URL}/storage/${subDir}/${filename}`;
}

