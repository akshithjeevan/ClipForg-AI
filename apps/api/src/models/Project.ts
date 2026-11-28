import mongoose, { Schema, Document } from 'mongoose';
import { ProjectSourceType, ProjectStatus } from '@clipforge/shared-types';

export interface IProjectDocument extends Document {
  userId: mongoose.Types.ObjectId;
  title: string;
  description?: string;
  sourceType: ProjectSourceType;
  sourceVideoId?: mongoose.Types.ObjectId;
  status: ProjectStatus;
  clipsCount: number;
  duration: number;
  thumbnailUrl?: string;
  createdAt: Date;
  updatedAt: Date;
}

const ProjectSchema = new Schema<IProjectDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    sourceType: { type: String, enum: ['upload', 'url'], default: 'upload' },
    sourceVideoId: { type: Schema.Types.ObjectId, ref: 'Video' },
    status: {
      type: String,
      enum: ['created', 'processing', 'ready', 'failed'],
      default: 'created',
      index: true,
    },
    clipsCount: { type: Number, default: 0 },
    duration: { type: Number, default: 0 },
    thumbnailUrl: { type: String, default: '' },
  },
  { timestamps: true }
);

export const ProjectModel = mongoose.model<IProjectDocument>('Project', ProjectSchema);

