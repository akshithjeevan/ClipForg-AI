import mongoose, { Schema, Document } from 'mongoose';
import { ITranscriptSegment } from '@clipforge/shared-types';

export interface ITranscriptDocument extends Document {
  videoId: mongoose.Types.ObjectId;
  language: string;
  fullText: string;
  segments: ITranscriptSegment[];
  speakers: string[];
  createdAt: Date;
}

const WordTimestampSchema = new Schema({
  word: { type: String, required: true },
  start: { type: Number, required: true },
  end: { type: Number, required: true },
  confidence: { type: Number, default: 1.0 },
}, { _id: false });

const SegmentSchema = new Schema({
  id: { type: Schema.Types.Mixed },
  start: { type: Number, required: true },
  end: { type: Number, required: true },
  text: { type: String, required: true },
  speaker: { type: String, default: 'Speaker 1' },
  words: [WordTimestampSchema],
}, { _id: false });

const TranscriptSchema = new Schema<ITranscriptDocument>(
  {
    videoId: { type: Schema.Types.ObjectId, ref: 'Video', required: true, unique: true, index: true },
    language: { type: String, default: 'en' },
    fullText: { type: String, default: '' },
    segments: [SegmentSchema],
    speakers: [{ type: String }],
  },
  { timestamps: true }
);

export const TranscriptModel = mongoose.model<ITranscriptDocument>('Transcript', TranscriptSchema);

