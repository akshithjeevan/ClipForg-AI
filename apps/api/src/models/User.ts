import mongoose, { Schema, Document } from 'mongoose';
import { UserRole, SubscriptionPlan } from '@clipforge/shared-types';

export interface IUserDocument extends Document {
  name: string;
  email: string;
  passwordHash: string;
  avatar?: string;
  emailVerified: boolean;
  subscriptionPlan: SubscriptionPlan;
  credits: number;
  role: UserRole;
  createdAt: Date;
  updatedAt: Date;
  comparePassword(candidate: string): Promise<boolean>;
}

const UserSchema = new Schema<IUserDocument>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    passwordHash: { type: String, required: true },
    avatar: { type: String, default: '' },
    emailVerified: { type: Boolean, default: false },
    subscriptionPlan: {
      type: String,
      enum: ['free', 'starter', 'pro'],
      default: 'free',
      index: true,
    },
    credits: { type: Number, default: 60, min: 0 }, // 60 minutes free
    role: { type: String, enum: ['user', 'admin'], default: 'user', index: true },
  },
  { timestamps: true }
);

export const UserModel = mongoose.model<IUserDocument>('User', UserSchema);

