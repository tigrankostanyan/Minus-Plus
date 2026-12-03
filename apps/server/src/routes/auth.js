'use strict';
const express = require('express');
const router = express.Router();

const { authenticate } = require('../middleware/authenticate');
const { adminIpAllowlist } = require('../middleware/adminIpAllowlist');
const { suspiciousSessionDetector } = require('../middleware/rateLimiter');
const { mfaChallengeLimiter } = require('../utils/limiter');
const security = require('../security');
const mfaController = require('../controllers/mfa');
const { registerClient } = require('../lib/sse');

/* MFA second step: redeems the body-carried mfaToken; CSRF-protected & rate-limited. */
router.post('/mfa/challenge', adminIpAllowlist, security.csrfProtection, mfaChallengeLimiter, mfaController.challenge);

router.get(
  '/sse/session',
  adminIpAllowlist,
  authenticate,
  suspiciousSessionDetector,
  (req, res) => {
    registerClient(req.user.id, res, req);
    // Keep the request open; do not call next() or end().
  },
);

module.exports = router;
