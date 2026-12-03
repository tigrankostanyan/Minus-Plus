// Session lifetime policy: single source of truth for all callers.
const DAY_MS = 24 * 60 * 60 * 1000;

const ACCESS_TOKEN_EXPIRY_MINUTES = 15;
const ACCESS_TOKEN_EXPIRY_SECONDS = ACCESS_TOKEN_EXPIRY_MINUTES * 60;

const REFRESH_TOKEN_ABSOLUTE_DAYS = 10;
const IDLE_TIMEOUT_DAYS = 10;

const IDLE_TIMEOUT_MS = IDLE_TIMEOUT_DAYS * DAY_MS;
const ABSOLUTE_EXPIRY_MS = REFRESH_TOKEN_ABSOLUTE_DAYS * DAY_MS;

// Canonical credential-cookie policy shared by both session models.
function isHttpsRequest(req) {
  return Boolean(req?.secure);
}

function authCookieOptions(req, { httpOnly = true, maxAge } = {}) {
  // Derive Secure from Express trust-proxy-aware req.secure when available,
  // or require it in production when clearing cookies without a request.
  const options = {
    httpOnly,
    secure: req ? isHttpsRequest(req) : process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    // `domain` is intentionally omitted, making the cookie host-only
  };
  if (typeof maxAge === "number") options.maxAge = maxAge;
  return options;
}

module.exports = {
  DAY_MS,
  ACCESS_TOKEN_EXPIRY_MINUTES,
  ACCESS_TOKEN_EXPIRY_SECONDS,
  REFRESH_TOKEN_ABSOLUTE_DAYS,
  IDLE_TIMEOUT_DAYS,
  IDLE_TIMEOUT_MS,
  ABSOLUTE_EXPIRY_MS,
  isHttpsRequest,
  authCookieOptions,
};
