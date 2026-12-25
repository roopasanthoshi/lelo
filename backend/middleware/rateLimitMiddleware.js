// Simple in-memory rate limiter to prevent password-reset email abuse
const createRateLimiter = ({ windowMs, maxRequests, message }) => {
  const requestLog = new Map();

  return (req, res, next) => {
    const key = req.ip || req.socket?.remoteAddress || "unknown";
    const now = Date.now();
    const windowStart = now - windowMs;

    // Keep only timestamps inside the current time window
    const recentTimestamps = (requestLog.get(key) || []).filter(
      (timestamp) => timestamp > windowStart
    );

    if (recentTimestamps.length >= maxRequests) {
      return res.status(429).json({
        message: message || "Too many requests. Please try again later.",
      });
    }

    recentTimestamps.push(now);
    requestLog.set(key, recentTimestamps);

    // Clean up stale entries occasionally so memory stays small
    if (requestLog.size > 1000) {
      for (const [entryKey, timestamps] of requestLog.entries()) {
        if (timestamps.every((timestamp) => timestamp <= windowStart)) {
          requestLog.delete(entryKey);
        }
      }
    }

    return next();
  };
};

module.exports = { createRateLimiter };
