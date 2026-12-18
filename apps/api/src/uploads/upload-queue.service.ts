import { Injectable, OnModuleDestroy, ServiceUnavailableException } from "@nestjs/common";
import { Queue } from "bullmq";
import Redis from "ioredis";

export type VideoProcessingQueuePayload = {
  videoId: string;
  processingJobId: string;
  sourceKey: string;
};

@Injectable()
export class UploadQueueService implements OnModuleDestroy {
  private readonly connection: Redis;
  private readonly queue: Queue<VideoProcessingQueuePayload>;

  constructor() {
    this.connection = new Redis(process.env.REDIS_URL?.trim() || "redis://localhost:6379", {
      maxRetriesPerRequest: 1,
      connectTimeout: 3_000,
      enableOfflineQueue: false
    });
    this.connection.on("error", (error) => {
      console.error("Processing queue Redis error", error.message);
    });
    this.queue = new Queue<VideoProcessingQueuePayload>("video-processing", {
      connection: this.connection
    });
  }

  async enqueue(payload: VideoProcessingQueuePayload): Promise<void> {
    try {
      await this.queue.add("process-video", payload, {
        jobId: payload.processingJobId,
        attempts: 3,
        backoff: { type: "exponential", delay: 3_000 },
        removeOnComplete: 1_000,
        removeOnFail: 1_000
      });
    } catch {
      throw new ServiceUnavailableException("Video işleme kuyruğuna ulaşılamadı. Yükleme durumu kaydedildi.");
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.queue.close();
    try {
      await this.connection.quit();
    } catch {
      this.connection.disconnect();
    }
  }
}
