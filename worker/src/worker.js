const { Queue, Worker } = require("bullmq");
const { Redis } = require("ioredis");
const redis = new Redis(process.env.REDIS_URL || "redis://127.0.0.1:6379", { maxRetriesPerRequest: null });
const queue = new Queue("notifications", { connection: redis });
const worker = new Worker("notifications", async (job) => {
  if (!job.data?.recipientId || !job.data?.type)
    throw new Error("Invalid notification payload");
  if (process.env.EMAIL_FAILURE === "true")
    throw new Error("Configured email provider failure");
  console.log(JSON.stringify({ event: "notification_delivered", jobId: job.id, recipientId: job.data.recipientId, type: job.data.type }));
  return { delivered: true };
}, {
  connection: redis,
  removeOnComplete: { count: 100 },
  removeOnFail: { count: 1000 }
});

async function enqueue(jobKey, payload) {
  return queue.add("send-notification", payload, {
    jobId: jobKey,
    attempts: 5,
    backoff: { type: "exponential", delay: 1000 },
    removeOnComplete: 100,
    removeOnFail: false
  });
}

async function shutdown() {
  await worker.close();
  await queue.close();
  await redis.quit();
}

for (const signal of ["SIGTERM", "SIGINT"]) {
  process.once(signal, async () => {
    await shutdown();
    process.exit(0);
  });
}

module.exports = { enqueue, shutdown };
