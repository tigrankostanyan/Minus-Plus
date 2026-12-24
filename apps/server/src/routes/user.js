const router = require("express").Router();
const {
  loginLimiter,
  refreshLimiter,
  csrfTokenLimiter,
  mfaChallengeLimiter,
  emailChangeRequestLimiter,
  emailChangeVerifyLimiter,
  passwordResetRequestLimiter,
  passwordResetVerifyLimiter,
} = require("../utils/limiter");
const { loginAttemptGuard } = require("../middleware/rateLimiter");
const security = require("../security");
const ctrls = require("../controllers");
const { safeUserDTO } = ctrls.auth;
const {
  authenticate,
  requireRole,
  requireStepUp,
} = require("../middleware/authenticate");
const { adminIpAllowlist } = require("../middleware/adminIpAllowlist");

// Bridge: populate res.locals.user after authenticate, with all security
function populateLocals(req, res, next) {
  if (req.user) {
    res.locals.user = safeUserDTO(req.user);
  }
  next();
}

// CSRF token endpoint; uses the shared limiter so the 429 body matches.
router.get(
  "/csrf-token",
  csrfTokenLimiter,
  security.generateCsrfToken,
  (req, res) => {
    res.status(200).json({
      status: "success",
      csrfToken: res.locals.csrfToken,
    });
  },
);
// Silent session probe for SPA login/guard screens: returns 200 { user: null } when no session cookies exist.
router.get(
  "/session",
  adminIpAllowlist,
  (req, res, next) => {
    if (!req.cookies?.session_token || !req.cookies?.session_sig) {
      return res.status(200).json({
        status: "success",
        authenticated: false,
        user: null,
      });
    }
    return authenticate(req, res, next);
  },
  populateLocals,
  ctrls.auth.getMe,
);
router.use(ctrls.auth.isLoggedIn);
// Sign in: IP attempt cap plus per-(email, IP) failure lockout.
router.post(
  "/signIn",
  adminIpAllowlist,
  security.csrfProtection,
  loginLimiter,
  loginAttemptGuard("body.email"),
  ctrls.auth.signIn,
);
// Password reset flow (unauthenticated, CSRF-protected, rate-limited, no-referrer).
function noReferrerHeaders(req, res, next) {
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Cache-Control", "no-store");
  next();
}
router.post(
  "/password-reset/request",
  noReferrerHeaders,
  adminIpAllowlist,
  security.csrfProtection,
  passwordResetRequestLimiter,
  ctrls.passwordReset.request,
);
router.post(
  "/password-reset/validate",
  noReferrerHeaders,
  adminIpAllowlist,
  security.csrfProtection,
  passwordResetVerifyLimiter,
  ctrls.passwordReset.validate,
);
router.post(
  "/password-reset/verify",
  noReferrerHeaders,
  adminIpAllowlist,
  security.csrfProtection,
  passwordResetVerifyLimiter,
  ctrls.passwordReset.verify,
);
router.post(
  "/password-reset/confirm",
  noReferrerHeaders,
  adminIpAllowlist,
  security.csrfProtection,
  passwordResetVerifyLimiter,
  ctrls.passwordReset.confirm,
);
// Token refresh: also requires the double-submit CSRF token.
router.post(
  "/token",
  adminIpAllowlist,
  security.csrfProtection,
  refreshLimiter,
  ctrls.auth.refreshToken,
);
router.get("/me", adminIpAllowlist, authenticate, populateLocals, ctrls.auth.getMe);
router.patch(
  "/updateMyPassword",
  adminIpAllowlist,
  security.csrfProtection,
  loginLimiter,
  authenticate,
  populateLocals,
  requireRole("admin"),
  ctrls.auth.updatePassword,
);
router.patch(
  "/updateme",
  adminIpAllowlist,
  security.csrfProtection,
  authenticate,
  populateLocals,
  requireRole("admin"),
  ctrls.user.updateMe,
);
router.delete(
  "/avatar",
  adminIpAllowlist,
  security.csrfProtection,
  authenticate,
  populateLocals,
  requireRole("admin"),
  ctrls.user.deleteAvatar,
);
router.post(
  "/logout",
  adminIpAllowlist,
  security.csrfProtection,
  authenticate,
  populateLocals,
  ctrls.auth.logOut,
);
router.post(
  "/logout-all",
  adminIpAllowlist,
  security.csrfProtection,
  authenticate,
  populateLocals,
  ctrls.auth.logoutAll,
);
router.get(
  "/",
  authenticate,
  populateLocals,
  requireRole("admin"),
  ctrls.user.getUsers,
);
router.patch(
  "/reorder",
  security.csrfProtection,
  authenticate,
  populateLocals,
  requireRole("admin"),
  ctrls.user.reorderUsers,
);
router.post(
  "/bulk-delete",
  security.csrfProtection,
  authenticate,
  populateLocals,
  requireRole("admin"),
  requireStepUp(15),
  ctrls.user.bulkDeleteUsers,
);
// Admin verified email change (OTP to old email); mounted before /:id.
router.post(
  "/email-change/request",
  security.csrfProtection,
  authenticate,
  populateLocals,
  requireRole("admin"),
  emailChangeRequestLimiter,
  ctrls.emailChange.request,
);
router.post(
  "/email-change/verify",
  security.csrfProtection,
  authenticate,
  populateLocals,
  requireRole("admin"),
  emailChangeVerifyLimiter,
  ctrls.emailChange.verify,
);
router.post(
  "/email-change/confirm",
  security.csrfProtection,
  authenticate,
  populateLocals,
  requireRole("admin"),
  emailChangeVerifyLimiter,
  ctrls.emailChange.confirm,
);
// MFA management (admin-only); must be mounted before /:id/disable so /mfa/disable is not shadowed.
router.get(
  "/mfa/status",
  authenticate,
  populateLocals,
  requireRole("admin"),
  ctrls.mfa.status,
);
router.post(
  "/mfa/enroll",
  security.csrfProtection,
  authenticate,
  populateLocals,
  requireRole("admin"),
  ctrls.mfa.enroll,
);
router.post(
  "/mfa/verify",
  security.csrfProtection,
  authenticate,
  populateLocals,
  requireRole("admin"),
  mfaChallengeLimiter,
  ctrls.mfa.verify,
);
router.post(
  "/mfa/disable",
  security.csrfProtection,
  authenticate,
  populateLocals,
  requireRole("admin"),
  mfaChallengeLimiter,
  ctrls.mfa.disable,
);
router.post(
  "/mfa/recovery-codes",
  security.csrfProtection,
  authenticate,
  populateLocals,
  requireRole("admin"),
  mfaChallengeLimiter,
  ctrls.mfa.regenerateRecoveryCodes,
);
// Demotes or changes another account: requires a recent MFA step-up.
router.patch(
  "/:id",
  security.csrfProtection,
  authenticate,
  populateLocals,
  requireRole("admin"),
  requireStepUp(15),
  ctrls.user.updateUser,
);
router.delete(
  "/:id",
  security.csrfProtection,
  authenticate,
  populateLocals,
  requireRole("admin"),
  requireStepUp(15),
  ctrls.user.deleteUser,
);
router.post(
  "/:id/disable",
  security.csrfProtection,
  authenticate,
  populateLocals,
  requireRole("admin"),
  requireStepUp(15),
  ctrls.auth.disableUser,
);
module.exports = router;