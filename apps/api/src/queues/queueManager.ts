import { Queue, Worker } from 'bullmq';
import { getRedisClient, hasRedis } from '../config/redis';

export interface QueueJobData {
  jobId: string;
  projectId: string;
  videoId?: string;
  clipId?: string;
  url?: string;
  userId: string;
  jobType: 'ingest' | 'transcribe' | 'highlights' | 'render_clip' | 'url_ingest';
  payload?: any;
}

type JobHandler = (data: QueueJobData) => Promise<any>;

class ResilientQueueManager {
  private bullQueue: Queue | null = null;
  private bullWorker: Worker | null = null;
  private jobHandlers = new Map<string, JobHandler>();

  constructor() {
    // BullMQ queue will be initialized if Redis is ready
    const redis = getRedisClient();
    if (redis && hasRedis()) {
      try {
        this.bullQueue = new Queue('clipforge-jobs', { connection: redis });
        this.bullWorker = new Worker(
          'clipforge-jobs',
          async (job) => {
            const handler = this.jobHandlers.get(job.data.jobType);
            if (handler) {
              return await handler(job.data);
            }
          },
          { connection: redis, concurrency: 2 }
        );
      } catch (err: any) {
        console.warn(`[QueueManager] BullMQ init failed: ${err.message}`);
      }
    }
  }

  public registerHandler(jobType: string, handler: JobHandler): void {
    this.jobHandlers.set(jobType, handler);
  }

  public async addJob(jobType: string, data: QueueJobData): Promise<void> {
    if (this.bullQueue && hasRedis()) {
      await this.bullQueue.add(jobType, data, {
        attempts: 3,
        backoff: { type: 'exponential', delay: 2000 },
      });
    } else {
      // Direct in-memory async processing fallback
      setImmediate(async () => {
        try {
          const handler = this.jobHandlers.get(jobType);
          if (handler) {
            await handler(data);
          } else {
            console.error(`[QueueManager] No handler registered for job type: ${jobType}`);
          }
        } catch (error: any) {
          console.error(`[QueueManager] In-memory job failed: ${error.message}`);
        }
      });
    }
  }
}

export const queueManager = new ResilientQueueManager();

