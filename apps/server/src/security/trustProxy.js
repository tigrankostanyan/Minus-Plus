const trustProxy = () => {
  if (process.env.NODE_ENV === "production") {
    // nginx runs on the same host; do not trust private-network peers, or an
    // attacker on that network could spoof X-Forwarded-For. Override with
    // TRUST_PROXY_EXTRA (comma-separated CIDRs) only if the proxy is remote.
    const extra = String(process.env.TRUST_PROXY_EXTRA || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    return ["loopback", ...extra];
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
