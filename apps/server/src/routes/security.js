"use strict";
const router = require("express").Router();
const security = require("../security");
const { authenticate, requireRole } = require("../middleware/authenticate");
const { logSecurityEvent, EVENT } = require("../utils/securityLogger");
const { recordViolation } = require("../middleware/violations");

const KINDS = new Set(["screenshot_key", "screen_capture", "print", "devtools", "automation"]);

router.post(
  "/violation",
  authenticate,
  requireRole("admin"),
  security.csrfProtection,
  async (req, res) => {
  const kind = typeof req.body?.kind === "string" ? req.body.kind : "";
  if (!KINDS.has(kind)) return res.status(400).json({ status: "fail" });
  try {
    const { count, blocked } = await recordViolation(req.ip, kind);
    logSecurityEvent(
      EVENT.SUSPICIOUS_ACTIVITY,
      { ip: req.ip, details: { reason: "content_protection", kind, count, blocked }, req },
      "warn",
    );
    res.status(blocked ? 403 : 202).json({ status: blocked ? "blocked" : "recorded", count });
  } catch {
    res.status(202).json({ status: "recorded" });
  }
});

module.exports = router;

