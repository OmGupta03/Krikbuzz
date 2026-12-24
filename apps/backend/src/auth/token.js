import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

function encode(value) {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

function decode(value) {
  return JSON.parse(Buffer.from(value, "base64url").toString("utf8"));
}

export function signAccessToken(payload, secret, ttlSeconds) {
  const now = Math.floor(Date.now() / 1000);
  const body = encode({
    sub: payload.sub,
    role: payload.role,
    sid: payload.sid,
    iss: "krikbuzz-live",
    iat: now,
    exp: now + ttlSeconds,
  });
  const signature = createHmac("sha256", secret)
    .update(body)
    .digest("base64url");
  return `${body}.${signature}`;
}

export function verifyAccessToken(token, secret) {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const expected = createHmac("sha256", secret).update(parts[0]).digest();
  let actual;
  try {
    actual = Buffer.from(parts[1], "base64url");
  } catch {
    return null;
  }
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual))
    return null;
  try {
    const payload = decode(parts[0]);
    const now = Math.floor(Date.now() / 1000);
    if (payload.iss !== "krikbuzz-live" || payload.exp <= now) return null;
    return payload;
  } catch {
    return null;
  }
}

export function createRefreshToken() {
  return randomBytes(48).toString("base64url");
}

export function hashRefreshToken(token) {
  return createHmac("sha256", "krikbuzz-refresh-token")
    .update(token)
    .digest("hex");
}
