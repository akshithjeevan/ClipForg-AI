import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { UserModel, IUserDocument } from '../models/User';
import { env } from '../config/env';
import { AuthTokens, AuthResponse, IUser } from '@clipforge/shared-types';

export class AuthService {
  public static generateTokens(user: IUserDocument): AuthTokens {
    const accessToken = jwt.sign(
      { userId: user._id.toString(), email: user.email, role: user.role },
      env.JWT_ACCESS_SECRET,
      { expiresIn: env.JWT_ACCESS_EXPIRES_IN as any }
    );

    const refreshToken = jwt.sign(
      { userId: user._id.toString() },
      env.JWT_REFRESH_SECRET,
      { expiresIn: env.JWT_REFRESH_EXPIRES_IN as any }
    );

    return { accessToken, refreshToken };
  }

  public static formatUser(user: IUserDocument): IUser {
    return {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      avatar: user.avatar,
      emailVerified: user.emailVerified,
      subscriptionPlan: user.subscriptionPlan,
      credits: user.credits,
      role: user.role,
      createdAt: user.createdAt.toISOString(),
      updatedAt: user.updatedAt.toISOString(),
    };
  }

  public static async register(name: string, email: string, password: string): Promise<AuthResponse> {
    const existing = await UserModel.findOne({ email: email.toLowerCase().trim() });
    if (existing) {
      throw new Error('An account with this email address already exists');
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    const user = await UserModel.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      passwordHash,
      credits: 60, // 60 minutes free trial credits
      subscriptionPlan: 'free',
      role: 'user',
    });

    const tokens = this.generateTokens(user);
    return { user: this.formatUser(user), tokens };
  }

  public static async login(identifier: string, password: string): Promise<AuthResponse> {
    const cleanId = identifier.trim().toLowerCase();
    const user = await UserModel.findOne({
      $or: [
        { email: cleanId },
        { name: { $regex: new RegExp(`^${cleanId}$`, 'i') } },
      ],
    });
    if (!user) {
      throw new Error('Invalid email, username, or password');
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      throw new Error('Invalid email or password');
    }

    const tokens = this.generateTokens(user);
    return { user: this.formatUser(user), tokens };
  }

  public static async refreshAccessToken(refreshToken: string): Promise<{ accessToken: string }> {
    try {
      const decoded = jwt.verify(refreshToken, env.JWT_REFRESH_SECRET) as { userId: string };
      const user = await UserModel.findById(decoded.userId);
      if (!user) {
        throw new Error('User not found');
      }

      const accessToken = jwt.sign(
        { userId: user._id.toString(), email: user.email, role: user.role },
        env.JWT_ACCESS_SECRET,
        { expiresIn: env.JWT_ACCESS_EXPIRES_IN as any }
      );

      return { accessToken };
    } catch {
      throw new Error('Invalid or expired refresh token');
    }
  }
}
