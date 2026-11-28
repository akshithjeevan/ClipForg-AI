import mongoose, { Schema, Document } from 'mongoose';
import { JobType, JobStatus } from '@clipforge/shared-types';

export interface IProcessingJobDocument extends Document {
  userId: mongoose.Types.ObjectId;
  videoId?: mongoose.Types.ObjectId;
  clipId?: mongoose.Types.ObjectId;
  jobType: JobType;
  status: JobStatus;
  progress: number;
  currentStage: string;
  errorMessage?: string;
  startedAt?: Date;
  completedAt?: Date;
  createdAt: Date;
}

const ProcessingJobSchema = new Schema<IProcessingJobDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    videoId: { type: Schema.Types.ObjectId, ref: 'Video', index: true },
    clipId: { type: Schema.Types.ObjectId, ref: 'Clip', index: true },
    jobType: {
      type: String,
      enum: ['ingest', 'transcribe', 'highlights', 'render_clip', 'url_ingest'],
      required: true,
    },
    status: {
      type: String,
      enum: ['pending', 'processing', 'completed', 'failed'],
      default: 'pending',
      index: true,
    },
    progress: { type: Number, default: 0 },
    currentStage: { type: String, default: 'Queued' },
    errorMessage: { type: String, default: '' },
    startedAt: { type: Date },
    completedAt: { type: Date },
  },
  { timestamps: true }
);

export const ProcessingJobModel = mongoose.model<IProcessingJobDocument>('ProcessingJob', ProcessingJobSchema);

