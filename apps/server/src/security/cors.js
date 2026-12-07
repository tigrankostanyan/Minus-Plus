const cors = require("cors");

const DEFAULT_PRODUCTION_ORIGINS = [
  "https://plusminus.am",
  "https://www.plusminus.am",
];

function normalizeOrigin(value) {
  return String(value || "")
    .trim()
    .replace(/\/+$/, "")
    .toLowerCase();
}

const allowedOrigins = Array.from(
  new Set(
    [
      ...DEFAULT_PRODUCTION_ORIGINS,
      process.env.CLIENT_URL,
      process.env.ADMIN_URL,
      process.env.FRONTEND_URL,
    ]
      .filter(Boolean)
      .map(normalizeOrigin),
  ),
);
const DEV_LOCAL_ORIGIN_RE =
  /^http:\/\/(localhost|127\.0\.0\.1|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3})(:\d+)?$/i;
const corsOptions = {
  origin: (origin, callback) => {
    // Allow requests with no origin (mobile apps, curl, etc.)
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(normalizeOrigin(origin))) {
      return callback(null, true);
    }
    // In development, allow localhost and private LAN origins
    if (process.env.NODE_ENV !== "production" && DEV_LOCAL_ORIGIN_RE.test(origin)) {
      return callback(null, true);
    }
    // In production, STRICTLY reject non-whitelisted origins
    callback(new Error("Not allowed by CORS"));
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: [
    "Content-Type",
    "Authorization",
    "X-CSRF-Token",
    "X-Requested-With",
    "Accept",
  ],
  exposedHeaders: ["X-CSRF-Token"],
  maxAge: 86400,
};
const corsErrorHandler = (err, req, res, next) => {
  if (err.message === "Not allowed by CORS") {
    return res.status(403).json({
      status: "error",
      code: "CORS_ERROR",
      message: "Origin not allowed",
    });
  }
  next(err);
};
module.exports = {
  cors: cors(corsOptions),
  corsErrorHandler,
  corsOptions,
};
