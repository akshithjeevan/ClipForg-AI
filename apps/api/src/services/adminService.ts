import { UserModel } from '../models/User';
import { ProjectModel } from '../models/Project';
import { VideoModel } from '../models/Video';
import { ClipModel } from '../models/Clip';
import { UsageModel } from '../models/Usage';

export class AdminService {
  public static async getSystemStats() {
    const [totalUsers, totalProjects, totalVideos, totalClips] = await Promise.all([
      UserModel.countDocuments(),
      ProjectModel.countDocuments(),
      VideoModel.countDocuments(),
      ClipModel.countDocuments(),
    ]);

    const usersByPlan = await UserModel.aggregate([
      { $group: { _id: '$subscriptionPlan', count: { $sum: 1 } } },
    ]);

    const recentUsers = await UserModel.find()
      .select('-passwordHash')
      .sort({ createdAt: -1 })
      .limit(10);

    return {
      overview: {
        totalUsers,
        totalProjects,
        totalVideos,
        totalClips,
      },
      planDistribution: usersByPlan.reduce((acc, curr) => {
        acc[curr._id] = curr.count;
        return acc;
      }, {} as Record<string, number>),
      recentUsers,
      systemHealth: {
        status: 'healthy',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
      },
    };
  }

  public static async listUsers(page: number = 1, limit: number = 20) {
    const skip = (page - 1) * limit;
    const [users, total] = await Promise.all([
      UserModel.find()
        .select('-passwordHash')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      UserModel.countDocuments(),
    ]);

    return { users, total, page, limit };
  }

  public static async updateUserCredits(userId: string, credits: number) {
    return await UserModel.findByIdAndUpdate(
      userId,
      { $set: { credits: Math.max(0, credits) } },
      { new: true }
    ).select('-passwordHash');
  }
}

