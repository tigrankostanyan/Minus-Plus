'use strict';

const { logSecurityEvent, EVENT } = require('../utils/securityLogger');

const MFA_ENROLLMENT_EXEMPT_PREFIXES = [
  '/api/v1/user/me',
  '/api/v1/user/mfa/',
  '/api/v1/user/logout',
  '/api/v1/user/logout-all',
  '/api/v1/auth/sse/session',
];

function isAdminMfaMandatory() {
  if (process.env.REQUIRE_ADMIN_MFA === 'false') return false;
  if (process.env.REQUIRE_ADMIN_MFA === 'true') return true;
  return process.env.NODE_ENV === 'production';
}

function isMfaExemptPath(req) {
  const raw = req.originalUrl || req.url || '';
  const pathname = raw.split('?')[0];
  return MFA_ENROLLMENT_EXEMPT_PREFIXES.some((prefix) => {
    if (prefix.endsWith('/')) return pathname.startsWith(prefix);
    return pathname === prefix || pathname.startsWith(`${prefix}/`);
  });
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ status: 'fail', error: 'unauthorized' });
    }
    if (!roles.includes(req.user.role)) {
      logSecurityEvent(EVENT.ADMIN_ACCESS_DENIED, {
        userId: req.user?.id,
        ip: req.ip,
        details: { requiredRoles: roles, actualRole: req.user?.role },
        req,
      }, 'warn');
      return res.status(403).json({
        status: 'fail',
        error: 'forbidden',
        message: 'You do not have permission to perform this action.',
      });
    }
    if (req.user.role === 'admin') {
      const { adminIpAllowlist } = require('./adminIpAllowlist');
      let blocked = false;
      adminIpAllowlist(req, res, (err) => {
        if (err) {
          blocked = true;
          next(err);
        }
      });
      if (blocked || res.headersSent) return;
    }
    // Enforce TOTP enrollment for admin accounts outside enrollment/logout routes.
    if (
      req.user.role === 'admin' &&
      isAdminMfaMandatory() &&
      !req.user.mfaEnabledAt &&
      !isMfaExemptPath(req)
    ) {
      return res.status(403).json({
        status: 'fail',
        error: 'mfa_enrollment_required',
        message: 'Admin accounts must enroll in multi-factor authentication (TOTP) before accessing admin operations.',
      });
    }
    next();
  };
}

function requireStepUp(maxAgeMinutes = 15) {
  const maxAgeMs = maxAgeMinutes * 60 * 1000;
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ status: 'fail', error: 'unauthorized' });
    }
    if (!req.user.mfaEnabledAt) {
      if (req.user.role === 'admin' && isAdminMfaMandatory()) {
        return res.status(403).json({
          status: 'fail',
          error: 'mfa_enrollment_required',
          message: 'Multi-factor authentication must be enrolled before performing this action.',
        });
      }
      return next();
    }
    const verifiedAt = req.user.mfaVerifiedAt
      ? new Date(req.user.mfaVerifiedAt).getTime()
      : 0;
    const fresh = verifiedAt > 0 && Date.now() - verifiedAt <= maxAgeMs;
    if (!fresh) {
      logSecurityEvent(EVENT.STEP_UP_REQUIRED, {
        userId: req.user.id,
        ip: req.ip,
        details: {
          route: `${req.method} ${req.originalUrl || req.url}`,
          maxAgeMinutes,
        },
        req,
      }, 'warn');
      return res.status(403).json({
        status: 'fail',
        error: 'step_up_required',
        message: 'This action requires a recent multi-factor verification.',
      });
    }
    next();
  };
}

module.exports = {
  isAdminMfaMandatory,
  requireRole,
  requireStepUp,
};
