// Error controller: converts thrown errors into HTTP responses
const AppError = require("../utils/appError");
const { logJson } = require("../utils/logger");
const { sendTelegramMessage } = require("../utils/notify");
const { escape } = require("html-escaper");
const handleJWTError = () =>
  new AppError("Invalid token. Please log in.", 401);
const handleJWTExpiredError = () =>
  new AppError("Your token has expired. Please log in again.", 401);
const handleSequelizeValidationError = (err) => {
  const errors =
    err.errors
      ?.map((e) => {
        if (e.path === "phone")
          return "Հեռախոսահամարը պետք է լինի 0xxxxxxxx կամ +374 xx xxxxxx";
        return e.message;
      })
      .join(". ") || err.message;
  return new AppError(`Validation error: ${errors}`, 400);
};
const handleSequelizeUniqueConstraintError = (err) => {
  const field = err.errors?.[0]?.path || "field";
  return new AppError(
    `${field} already exists. Please use a different value.`,
    400,
  );
};
const handleSequelizeForeignKeyConstraintError = () =>
  new AppError(
    "Related record is missing or still referenced. Please check your data.",
    400,
  );
const handleTimeoutError = () =>
  new AppError(
    "Service unavailable - request timed out",
    503,
    "REQUEST_TIMEOUT",
  );
const sendNonApiError = (req, res, statusCode, message) => {
  if (req.accepts("json") && !req.accepts("html")) {
    return res.status(statusCode).json({
      status: statusCode >= 500 ? "error" : "fail",
      message,
    });
  }
  return res.status(statusCode).type("text/plain").send(message);
};
const sendErrorDev = (err, req, res) => {
  if (req.originalUrl.startsWith("/api")) {
    return res.status(err.statusCode).json({
      status: err.status,
      code: err.code || "INTERNAL_ERROR",
      correlationId: req.correlationId,
      error: err,
      message: err.message,
      stack: err.stack,
    });
  }
  return sendNonApiError(req, res, err.statusCode, err.message);
};
// Production: never leak error details for unknown errors
const sendErrorProd = (err, req, res) => {
  if (req.originalUrl.startsWith("/api")) {
    if (err.isOperational) {
      return res.status(err.statusCode).json({
        status: err.status,
        code: err.code || "ERROR",
        correlationId: req.correlationId,
        message: err.message,
      });
    }
    logJson("error", "unhandled_api_error", {
      correlationId: req.correlationId,
      method: req.method,
      path: req.path,
      errorName: err.name,
      errorMessage: err.message,
      stack: err.stack,
    });
    if (process.env.NODE_ENV === "production" && process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID) {
      sendTelegramMessage(
        `<b>🚨 Server 500 Error</b>\nPath: <code>${escape(req.method)} ${escape(req.path)}</code>\nID: <code>${escape(req.correlationId || "-")}</code>\nMsg: ${escape(String(err.message || "Internal error").slice(0, 200))}`,
      ).catch(() => {});
    }
    return res.status(500).json({
      status: "error",
      code: "INTERNAL_SERVER_ERROR",
      correlationId: req.correlationId,
      message: "Something went wrong!",
    });
  }
  if (err.isOperational) {
    return sendNonApiError(req, res, err.statusCode, err.message);
  }
  console.error("ERROR 💥", err);
  return sendNonApiError(
    req,
    res,
    err.statusCode,
    "Something went wrong!",
  );
};
// Error handler middleware: normalize error and route to dev/prod handlers
module.exports = (err, req, res, next) => {
  if (res.headersSent) return next(err);
  err.statusCode = err.statusCode || 500;
  err.status = err.status || "error";
  if (process.env.NODE_ENV === "development") {
    sendErrorDev(err, req, res);
  } else {
    // Work on a copy so original error stays intact, preserving non-enumerable
    // Error properties (`name`, `message`, `stack`).
    let error = {
      ...err,
      name: err.name,
      message: err.message,
      stack: err.stack,
      code: err.code,
      statusCode: err.statusCode,
      status: err.status,
      isOperational: err.isOperational,
      errors: err.errors,
    };
    if (error.timeout || error.code === "ETIMEDOUT") {
      error = handleTimeoutError();
    }
    if (error.name === "SequelizeUniqueConstraintError")
      error = handleSequelizeUniqueConstraintError(error);
    if (error.name === "SequelizeValidationError")
      error = handleSequelizeValidationError(error);
    if (error.name === "SequelizeForeignKeyConstraintError")
      error = handleSequelizeForeignKeyConstraintError(error);
    if (error.name === "JsonWebTokenError") error = handleJWTError(error);
    if (error.name === "TokenExpiredError")
      error = handleJWTExpiredError(error);
    sendErrorProd(error, req, res);
  }
};
