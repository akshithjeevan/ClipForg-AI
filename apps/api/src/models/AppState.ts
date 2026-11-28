import mongoose, { Schema, Document } from 'mongoose';

export interface IAppStateDocument extends Document {
  key: string;
  value: any;
  updatedAt: Date;
}

const appStateSchema = new Schema<IAppStateDocument>(
  {
    key: { type: String, required: true, unique: true, index: true },
    value: { type: Schema.Types.Mixed, required: true },
  },
  { timestamps: true }
);

export const AppStateModel = mongoose.model<IAppStateDocument>('AppState', appStateSchema);
