import { Queue, QueueOptions } from "bullmq";

export const connectionConfig: QueueOptions["connection"] = {
  host: process.env.REDIS_HOST || "localhost",
  port: Number(process.env.REDIS_PORT) || 6379,
  maxRetriesPerRequest: null,
};

export const videoProcessingQueue = new Queue("video-processing", {
  connection: connectionConfig,
});