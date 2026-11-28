import mongoose, { Schema, Document } from 'mongoose';
import { AspectRatio, FramingMode, ClipStatus, ICaptionSettings } from '@clipforge/shared-types';

export interface IClipDocument extends Document {
  userId: mongoose.Types.ObjectId;
  projectId: mongoose.Types.ObjectId;
  videoId: mongoose.Types.ObjectId;
  title: string;
  description: string;
  startTime: number;
  endTime: number;
  duration: number;
  score: number;
  viralityReason?: string;
  hook?: string;
  topic?: string;
  reelsCaption?: string;
  shortsCaption?: string;
  aspectRatio: AspectRatio;
  framingMode: FramingMode;
  cropPosition: number;
  status: ClipStatus;
  outputUrl?: string;
  thumbnailUrl?: string;
  captionSettings: ICaptionSettings;
  createdAt: Date;
  updatedAt: Date;
}

const CaptionSettingsSchema = new Schema<ICaptionSettings>({
  template: { type: String, default: 'karaoke' },
  enabled: { type: Boolean, default: true },
  fontSize: { type: Number, default: 24 },
  primaryColor: { type: String, default: '#FFFFFF' },
  highlightColor: { type: String, default: '#F59E0B' },
  outlineColor: { type: String, default: '#000000' },
  outlineWidth: { type: Number, default: 2 },
  shadowColor: { type: String, default: 'rgba(0,0,0,0.5)' },
  position: { type: String, enum: ['top', 'middle', 'bottom'], default: 'bottom' },
  offsetY: { type: Number, default: 180 },
  maxWordsPerLine: { type: Number, default: 4 },
  hookText: { type: String, default: '' },
  showHookOverlay: { type: Boolean, default: true },
}, { _id: false });

const ClipSchema = new Schema<IClipDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
    videoId: { type: Schema.Types.ObjectId, ref: 'Video', required: true, index: true },
    title: { type: String, required: true },
    description: { type: String, default: '' },
    startTime: { type: Number, required: true },
    endTime: { type: Number, required: true },
    duration: { type: Number, required: true },
    score: { type: Number, default: 85, index: true },
    viralityReason: { type: String, default: '' },
    hook: { type: String, default: '' },
    topic: { type: String, default: 'Highlight' },
    reelsCaption: { type: String, default: '' },
    shortsCaption: { type: String, default: '' },
    aspectRatio: {
      type: String,
      enum: ['9:16', '16:9', '1:1', '4:5'],
      default: '9:16',
    },
    framingMode: {
      type: String,
      enum: ['auto', 'center', 'manual'],
      default: 'auto',
    },
    cropPosition: { type: Number, default: 50 },
    status: {
      type: String,
      enum: ['suggested', 'ready', 'rendering', 'rendered', 'failed'],
      default: 'suggested',
      index: true,
    },
    outputUrl: { type: String, default: '' },
    thumbnailUrl: { type: String, default: '' },
    captionSettings: { type: CaptionSettingsSchema, default: () => ({}) },
  },
  { timestamps: true }
);

export const ClipModel = mongoose.model<IClipDocument>('Clip', ClipSchema);

