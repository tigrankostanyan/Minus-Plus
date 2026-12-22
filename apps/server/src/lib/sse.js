'use strict';
// Server-Sent Events manager for real-time session notifications.

// Process-local SSE registry; clustered deployments need Redis pub/sub instead.
const sseClients = new Map();
const adminOrderClients = new Set();

// Heartbeat interval to keep connections alive through proxies/load balancers
const HEARTBEAT_INTERVAL_MS = 25_000;
let heartbeatTimer = null;

function registerClient(userId, res, req) {
  if (!userId) return;

  // Disable connect-timeout and Node socket timeouts for long-lived SSE streams.
  if (typeof req.clearTimeout === 'function') req.clearTimeout();
  if (typeof req.setTimeout === 'function') req.setTimeout(0);
  if (typeof res.setTimeout === 'function') res.setTimeout(0);

  // Close any existing SSE connection for this user (single-tab enforcement)
  const existing = sseClients.get(String(userId));
  if (existing && !existing.writableEnded) {
    try {
      existing.write(`data: ${JSON.stringify({ event: 'replaced' })}\n\n`);
      existing.end();
    } catch (_) { /* ignore if already closed */ }
  }

  res.setHeader('Content-Type',  'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection',    'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no'); // Disable Nginx buffering
  res.flushHeaders();

  sseClients.set(String(userId), res);

  res.write(`data: ${JSON.stringify({ event: 'connected', userId: String(userId) })}\n\n`);

  const uid = String(userId);
  const cleanup = () => {
    if (sseClients.get(uid) === res) {
      sseClients.delete(uid);
    }
  };
  req.on('close',   cleanup);
  req.on('aborted', cleanup);
  res.on('finish',  cleanup);
  res.on('close',   cleanup);

  _ensureHeartbeat();
}

function closeAdminOrderClientsForUser(userId) {
  if (!userId) return;
  const uid = String(userId);
  for (const entry of adminOrderClients) {
    if (entry.userId !== uid) continue;
    try {
      if (entry.res && !entry.res.writableEnded) {
        entry.res.write(`data: ${JSON.stringify({ event: 'session_revoked' })}\n\n`);
        entry.res.end();
      }
    } catch (_) { /* ignore if already closed */ }
    adminOrderClients.delete(entry);
  }
}

// Tells the old device its session was superseded by a new login.
function notifyKickedOut(userId) {
  _send(userId, { event: 'kicked_out' });
  closeAdminOrderClientsForUser(userId);
}

// Immediately boots a user whose account was deleted or disabled by an admin.
function notifyAdminForceLogout(userId) {
  _send(userId, { event: 'admin_force_logout' });
  closeAdminOrderClientsForUser(userId);
  const client = sseClients.get(String(userId));
  if (client && !client.writableEnded) {
    try {
      client.end();
    } catch (_) { /* ignore if already closed */ }
  }
  sseClients.delete(String(userId));
}


// Number of open SSE connections, used by health checks.
function clientCount() {
  return sseClients.size + adminOrderClients.size;
}

// How often open admin streams re-confirm their session (ms).
const REVALIDATE_INTERVAL_MS = 60_000;
let revalidateTimer = null;

function _closeEntry(entry, reason) {
  adminOrderClients.delete(entry);
  try {
    if (entry.res && !entry.res.writableEnded) {
      entry.res.write(`data: ${JSON.stringify({ event: 'session_revoked', reason })}\n\n`);
      entry.res.end();
    }
  } catch (_) { /* ignore if already closed */ }
}

// Re-checks every open admin stream and closes those whose session expired,
// was invalidated, or whose user lost admin rights.
async function revalidateAdminClients() {
  const { revalidateSession } = require('./session');
  for (const entry of [...adminOrderClients]) {
    if (!entry.res || entry.res.writableEnded) {
      adminOrderClients.delete(entry);
      continue;
    }
    const result = await revalidateSession({
      sessionId: entry.sessionId,
      userId: entry.userId,
      roles: ['admin'],
    });
    if (!result.ok) _closeEntry(entry, result.reason);
  }
  if (adminOrderClients.size === 0) _stopRevalidation();
}

function _ensureRevalidation() {
  if (revalidateTimer) return;
  revalidateTimer = setInterval(() => {
    revalidateAdminClients().catch(() => {});
  }, REVALIDATE_INTERVAL_MS);
  if (revalidateTimer.unref) revalidateTimer.unref();
}

function _stopRevalidation() {
  if (revalidateTimer) {
    clearInterval(revalidateTimer);
    revalidateTimer = null;
  }
}

function registerAdminOrderClient(userId, res, req) {
  if (!userId) return;

  // Keep SSE sockets open past the global HTTP request timeout.
  if (typeof req.clearTimeout === 'function') req.clearTimeout();
  if (typeof req.setTimeout === 'function') req.setTimeout(0);
  if (typeof res.setTimeout === 'function') res.setTimeout(0);

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();

  const entry = { userId: String(userId), res, sessionId: req.oauthSession?._id };
  adminOrderClients.add(entry);

  try {
    res.write(`data: ${JSON.stringify({ event: 'connected', ts: Date.now() })}\n\n`);
  } catch (_) {
    adminOrderClients.delete(entry);
    return;
  }

  const cleanup = () => {
    adminOrderClients.delete(entry);
    if (adminOrderClients.size === 0) _stopRevalidation();
  };
  req.on('close', cleanup);
  req.on('aborted', cleanup);
  res.on('finish', cleanup);
  res.on('close', cleanup);

  _ensureHeartbeat();
  _ensureRevalidation();
}

function broadcastAdminOrderEvent(event, order) {
  if (adminOrderClients.size === 0) return;
  const serialized = `data: ${JSON.stringify({
    event,
    order: order || null,
    ts: Date.now(),
  })}\n\n`;

  for (const entry of adminOrderClients) {
    if (!entry.res || entry.res.writableEnded) {
      adminOrderClients.delete(entry);
      continue;
    }
    try {
      entry.res.write(serialized);
    } catch (_) {
      adminOrderClients.delete(entry);
    }
  }
}

function _send(userId, payload) {
  const client = sseClients.get(String(userId));
  if (!client || client.writableEnded) {
    sseClients.delete(String(userId));
    return false;
  }
  try {
    client.write(`data: ${JSON.stringify(payload)}\n\n`);
    return true;
  } catch (err) {
    sseClients.delete(String(userId));
    return false;
  }
}

function _ensureHeartbeat() {
  if (heartbeatTimer) return;
  heartbeatTimer = setInterval(() => {
    if (sseClients.size === 0 && adminOrderClients.size === 0) {
      // No clients, so stop the timer to avoid keeping the process alive
      clearInterval(heartbeatTimer);
      heartbeatTimer = null;
      return;
    }
    for (const [uid, res] of sseClients) {
      if (res.writableEnded) {
        sseClients.delete(uid);
        continue;
      }
      try {
        // SSE comment line: invisible to onmessage, keeps TCP alive
        res.write(': heartbeat\n\n');
      } catch (_) {
        sseClients.delete(uid);
      }
    }
    for (const entry of adminOrderClients) {
      if (!entry.res || entry.res.writableEnded) {
        adminOrderClients.delete(entry);
        continue;
      }
      try {
        entry.res.write(': heartbeat\n\n');
      } catch (_) {
        adminOrderClients.delete(entry);
      }
    }
  }, HEARTBEAT_INTERVAL_MS);

  // Don't keep the process alive just for SSE heartbeats
  if (heartbeatTimer.unref) heartbeatTimer.unref();
}

function closeAllClients() {
  _stopRevalidation();
  if (heartbeatTimer) {
    clearInterval(heartbeatTimer);
    heartbeatTimer = null;
  }
  for (const [, res] of sseClients) {
    try {
      if (res && !res.writableEnded) res.end();
    } catch (_) {}
  }
  sseClients.clear();
  for (const entry of adminOrderClients) {
    try {
      if (entry?.res && !entry.res.writableEnded) entry.res.end();
    } catch (_) {}
  }
  adminOrderClients.clear();
}

module.exports = {
  registerClient,
  registerAdminOrderClient,
  broadcastAdminOrderEvent,
  closeAdminOrderClientsForUser,
  notifyKickedOut,
  notifyAdminForceLogout,
  clientCount,
  closeAllClients,
  revalidateAdminClients,
  REVALIDATE_INTERVAL_MS,
};
