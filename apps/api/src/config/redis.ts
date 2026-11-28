import Redis from 'ioredis';
import { env } from './env';

let redisClient: Redis | null = null;
let isRedisAvailable = false;

export function getRedisClient(): Redis | null {
  if (!redisClient) {
    try {
      redisClient = new Redis(env.REDIS_URL, {
        maxRetriesPerRequest: null,
        enableReadyCheck: false,
        retryStrategy(times) {
          if (times > 3) {
            console.warn('[Redis] Connection limit reached. Falling back to in-memory queue.');
            return null; // Stop retrying
          }
          return Math.min(times * 100, 2000);
        },
      });

      redisClient.on('connect', () => {
        isRedisAvailable = true;
        console.log('[Redis] Connected successfully to Redis server');
      });

      redisClient.on('error', (err) => {
        isRedisAvailable = false;
        // Suppress repeated unhandled error spam
      });
    } catch (e: any) {
      console.warn(`[Redis] Init failed: ${e.message}`);
      isRedisAvailable = false;
    }
  }

  return redisClient;
}

export function hasRedis(): boolean {
  return isRedisAvailable;
}

