const Queue = require("bull");
const redisSocket = process.env.REDIS_SOCKET;
const redisConnection = redisSocket
  ? { redis: { path: redisSocket } }
  : process.env.REDIS_SECRET || "redis://127.0.0.1:6379";
const jobQueue = new Queue("background-jobs", redisConnection);
jobQueue.on("error", (err) => {
  if (process.env.NODE_ENV !== "test") {
    console.error("[Bull] Queue error:", err?.message || err);
  }
});
module.exports = { jobQueue };
