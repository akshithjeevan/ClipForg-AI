import mongoose, { Schema, Document } from 'mongoose';
import { VideoProcessingStatus } from '@clipforge/shared-types';

export interface IVideoDocument extends Document {
  userId: mongoose.Types.ObjectId;
  projectId: mongoose.Types.ObjectId;
  originalFileName: string;
  storageKey: string;
  url: string;
  mimeType: string;
  fileSize: number;
  duration: number;
  width: number;
  height: number;
  frameRate: number;
  videoCodec: string;
  audioCodec: string;
  thumbnailUrl: string;
  processingStatus: VideoProcessingStatus;
  createdAt: Date;
  updatedAt: Date;
}

const VideoSchema = new Schema<IVideoDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
    originalFileName: { type: String, required: true },
    storageKey: { type: String, required: true },
    url: { type: String, required: true },
    mimeType: { type: String, default: 'video/mp4' },
    fileSize: { type: Number, default: 0 },
    duration: { type: Number, default: 0 },
    width: { type: Number, default: 1920 },
    height: { type: Number, default: 1080 },
    frameRate: { type: Number, default: 30 },
    videoCodec: { type: String, default: 'h264' },
    audioCodec: { type: String, default: 'aac' },
    thumbnailUrl: { type: String, default: '' },
    processingStatus: {
      type: String,
      enum: ['uploaded', 'analyzing', 'transcribing', 'detecting_highlights', 'ready', 'failed'],
      default: 'uploaded',
      index: true,
    },
  },
  { timestamps: true }
);

export const VideoModel = mongoose.model<IVideoDocument>('Video', VideoSchema);

