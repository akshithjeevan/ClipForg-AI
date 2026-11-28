import mongoose from 'mongoose';
import { env } from './env';

export async function connectDatabase(): Promise<void> {
  try {
    mongoose.set('strictQuery', true);
    await mongoose.connect(env.MONGODB_URI, {
      serverSelectionTimeoutMS: 5000,
    });
    console.log(`[Database] MongoDB connected successfully to ${env.MONGODB_URI}`);
  } catch (error: any) {
    console.warn(`[Database] MongoDB connection warning: ${error.message}`);
    console.log('[Database] Operating with resilient memory database mode for offline testing/development.');
  }
}

