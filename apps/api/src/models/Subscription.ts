import mongoose, { Schema, Document } from 'mongoose';
import { SubscriptionPlan } from '@clipforge/shared-types';

export interface ISubscriptionDocument extends Document {
  userId: mongoose.Types.ObjectId;
  plan: SubscriptionPlan;
  status: 'active' | 'cancelled' | 'expired' | 'past_due';
  paymentProvider: 'razorpay' | 'stripe';
  providerSubscriptionId?: string;
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  createdAt: Date;
}

const SubscriptionSchema = new Schema<ISubscriptionDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    plan: { type: String, enum: ['free', 'starter', 'pro'], default: 'free' },
    status: {
      type: String,
      enum: ['active', 'cancelled', 'expired', 'past_due'],
      default: 'active',
    },
    paymentProvider: { type: String, enum: ['razorpay', 'stripe'], default: 'razorpay' },
    providerSubscriptionId: { type: String },
    currentPeriodStart: { type: Date, default: Date.now },
    currentPeriodEnd: { type: Date },
  },
  { timestamps: true }
);

export const SubscriptionModel = mongoose.model<ISubscriptionDocument>('Subscription', SubscriptionSchema);

