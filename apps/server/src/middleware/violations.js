"use strict";
const redis = require("../utils/redisClient");
const { blockIp } = require("./ipBlacklist");
const { isPrivateIP } = require("../security/trustProxy");

const MAX_VIOLATIONS = 3;
const WINDOW_SECONDS = 24 * 60 * 60;
const BLOCK_SECONDS = 24 * 60 * 60;
const KEY_PREFIX = "violation:";

async function recordViolation(ip, kind) {
  if (!ip || isPrivateIP(ip)) return { count: 0, blocked: false };
  const key = `${KEY_PREFIX}${ip}`;
  const count = await redis.incr(key);
  if (count === 1) await redis.expire(key, WINDOW_SECONDS);
  if (count < MAX_VIOLATIONS) return { count, blocked: false };
  await blockIp(ip, `content_protection:${kind}`, BLOCK_SECONDS);
  await redis.del(key);
  return { count, blocked: true };
}

module.exports = { recordViolation, MAX_VIOLATIONS };
