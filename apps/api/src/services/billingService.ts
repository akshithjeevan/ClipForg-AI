import mongoose from 'mongoose';
import { UserModel } from '../models/User';
import { SubscriptionModel } from '../models/Subscription';
import { UsageModel } from '../models/Usage';
import { SubscriptionPlan, IPlanDetails } from '@clipforge/shared-types';

export const PLANS: Record<SubscriptionPlan, IPlanDetails> = {
  free: {
    id: 'free',
    name: 'Free Starter',
    priceUSD: 0,
    priceINR: 0,
    monthlyMinutes: 60,
    maxUploadSizeMB: 200,
    maxResolution: '720p',
    watermark: true,
    features: ['60 mins AI processing', 'Auto subtitles', '9:16 vertical reframe', 'Watermarked export'],
  },
  starter: {
    id: 'starter',
    name: 'Content Creator',
    priceUSD: 19,
    priceINR: 1499,
    monthlyMinutes: 200,
    maxUploadSizeMB: 1000,
    maxResolution: '1080p',
    watermark: false,
    features: ['200 mins AI processing', 'No watermark', '1080p Full HD', 'Custom caption presets', 'Priority rendering'],
  },
  pro: {
    id: 'pro',
    name: 'Agency & Studio',
    priceUSD: 49,
    priceINR: 3999,
    monthlyMinutes: 600,
    maxUploadSizeMB: 4000,
    maxResolution: '4k',
    watermark: false,
    features: ['600 mins AI processing', 'No watermark', '4K Ultra HD', 'Team collaboration', 'Dedicated GPU rendering', 'API Access'],
  },
};

export class BillingService {
  /**
   * Atomically checks and deducts video processing minutes from user's account.
   */
  public static async deductCredits(userId: string, minutes: number): Promise<boolean> {
    const ceilMinutes = Math.max(1, Math.ceil(minutes));

    const result = await UserModel.findOneAndUpdate(
      {
        _id: new mongoose.Types.ObjectId(userId),
        credits: { $gte: ceilMinutes },
      },
      {
        $inc: { credits: -ceilMinutes },
      },
      { new: true }
    );

    if (!result) {
      return false;
    }

    // Record usage
    await UsageModel.create({
      userId: new mongoose.Types.ObjectId(userId),
      processingMinutes: ceilMinutes,
      creditsConsumed: ceilMinutes,
    });

    return true;
  }

  /**
   * Atomically refunds credits if job fails permanently.
   */
  public static async refundCredits(userId: string, minutes: number): Promise<void> {
    const ceilMinutes = Math.max(1, Math.ceil(minutes));
    await UserModel.updateOne(
      { _id: new mongoose.Types.ObjectId(userId) },
      { $inc: { credits: ceilMinutes } }
    );
  }

  public static async getBillingStatus(userId: string) {
    const user = await UserModel.findById(userId);
    if (!user) throw new Error('User not found');

    const subscription = await SubscriptionModel.findOne({ userId: user._id });

    return {
      credits: user.credits,
      currentPlan: user.subscriptionPlan,
      planDetails: PLANS[user.subscriptionPlan],
      subscription,
      availablePlans: PLANS,
    };
  }
}

