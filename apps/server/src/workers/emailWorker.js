const path = require("path");
const Queue = require("bull");
const Email = require("../utils/Email");
const dotenv = require("dotenv");
dotenv.config({ path: path.join(__dirname, "../../.env") });
const redisSocket = process.env.REDIS_SOCKET;
const redisConnection = redisSocket
  ? { redis: { path: redisSocket } }
  : process.env.REDIS_SECRET || "redis://127.0.0.1:6379";
const jobQueue = new Queue("background-jobs", redisConnection);
jobQueue.on("error", (err) => {
  console.error("[Worker] Bull queue error:", err?.message || err);
});
jobQueue.process(5, async (job) => {
  console.log(`[Job] Processing ${job.name || "default"} (ID: ${job.id})`);
  try {
    if (job.name === "sendEmail" || job.data.type === "sendEmail") {
      const { user, url, data, template, subject } = job.data;
      const emailService = new Email(user, url, data);
      await emailService.send(template, subject);
      const maskedEmail = String(user?.email || "").replace(
        /^(.{1,2})[^@]*(@.*)$/,
        "$1***$2",
      );
      console.log(`[Job] Email sent to ${maskedEmail || "[redacted]"} (Template: ${template})`);
    }
  } catch (err) {
    console.error(`[Job] Failed ${job.id}: ${err.message}`);
    throw err;
  }
});
jobQueue.on("completed", (job) => {
  console.log(`[Job] Completed ${job.id}`);
});
jobQueue.on("failed", (job, err) => {
  console.error(`[Job] Failed ${job.id} has failed with ${err.message}`);
});

let workerStopping = false;
async function shutdownWorker(signal) {
  if (workerStopping) return;
  workerStopping = true;
  console.log(`[Worker] ${signal} received, closing queue...`);
  try {
    await jobQueue.close();
  } catch (err) {
    console.error("[Worker] Error closing queue:", err?.message || err);
  }
  process.exit(0);
}
process.on("SIGTERM", () => shutdownWorker("SIGTERM"));
process.on("SIGINT", () => shutdownWorker("SIGINT"));

console.log("Worker started...");
