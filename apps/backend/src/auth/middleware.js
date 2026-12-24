import { verifyAccessToken } from "./token.js";
import { apiError } from "./errors.js";

export function authenticate(authSecret) {
  return (req, _res, next) => {
    const authorization = req.headers.authorization;
    const bearer = authorization?.startsWith("Bearer ")
      ? authorization.slice(7)
      : null;
    const payload = verifyAccessToken(bearer, authSecret);
    if (!payload)
      return next(apiError(401, "INVALID_TOKEN", "Authentication required"));
    req.user = { id: payload.sub, role: payload.role, sessionId: payload.sid };
    next();
  };
}

export function authorize(...roles) {
  return (req, _res, next) => {
    if (!req.user)
      return next(apiError(401, "INVALID_TOKEN", "Authentication required"));
    if (!roles.includes(req.user.role)) {
      return next(apiError(403, "FORBIDDEN", "Insufficient permissions"));
    }
    next();
  };
}

export function originGuard(req, res, next) {
  if (!["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) return next();
  const origin = req.headers.origin;
  if (origin) {
    const allowedHosts = new Set(["127.0.0.1", "localhost"]);
    let parsed;
    try {
      parsed = new URL(origin);
    } catch {
      return next(
        apiError(403, "INVALID_ORIGIN", "Request origin is not allowed"),
      );
    }
    if (!allowedHosts.has(parsed.hostname)) {
      return next(
        apiError(403, "INVALID_ORIGIN", "Request origin is not allowed"),
      );
    }
  }
  next();
}
