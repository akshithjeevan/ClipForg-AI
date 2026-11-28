import mongoose, { Schema, Document } from 'mongoose';

export interface IUsageDocument extends Document {
  userId: mongoose.Types.ObjectId;
  processingMinutes: number;
  generatedClips: number;
  storageUsedBytes: number;
  creditsConsumed: number;
  createdAt: Date;
}

const UsageSchema = new Schema<IUsageDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    processingMinutes: { type: Number, default: 0 },
    generatedClips: { type: Number, default: 0 },
    storageUsedBytes: { type: Number, default: 0 },
    creditsConsumed: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export const UsageModel = mongoose.model<IUsageDocument>('Usage', UsageSchema);

