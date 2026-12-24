export function createLoginLimiter({
  limit = 5,
  windowMs = 15 * 60 * 1000,
} = {}) {
  const attempts = new Map();
  return (req, res, next) => {
    const now = Date.now();
    const ip = req.ip || req.socket.remoteAddress || "unknown";
    const email =
      typeof req.body?.email === "string"
        ? req.body.email.trim().toLowerCase()
        : "";
    const key = `${ip}:${email}`;
    const record = attempts.get(key);
    if (!record || record.resetAt <= now) {
      attempts.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }
    if (record.count >= limit) {
      res.set("Retry-After", String(Math.ceil((record.resetAt - now) / 1000)));
      const error = new Error("Too many login attempts");
      error.status = 429;
      error.code = "RATE_LIMITED";
      return next(error);
    }
    record.count += 1;
    next();
  };
}
