const trustProxy = () => {
  if (process.env.NODE_ENV === "production") {
    return ["loopback", "linklocal", "uniquelocal"];
  }
  return ["loopback"];
};
const getClientIP = (req) => {
  // Rely on Express's trust-proxy-aware req.ip to prevent X-Forwarded-For spoofing.
  return req.ip || req.socket?.remoteAddress || req.connection?.remoteAddress || "";
};
const isPrivateIP = (ip) => {
  if (typeof ip !== "string" || !ip.trim()) return false;
  const normalized = ip.trim().replace(/^::ffff:/i, "");
  const privateRanges = [
    /^127\./,
    /^10\./,
    /^172\.(1[6-9]|2[0-9]|3[0-1])\./,
    /^192\.168\./,
    /^::1$/,
    /^f[cd][0-9a-f]{2}:/i,
    /^fe80:/i,
  ];
  return privateRanges.some((range) => range.test(normalized));
};
module.exports = {
  trustProxy,
  getClientIP,
  isPrivateIP,
};
