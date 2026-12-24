import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const KEY_LENGTH = 64;

export async function hashPassword(password) {
  const salt = randomBytes(16).toString("base64url");
  const derived = scryptSync(password, salt, KEY_LENGTH);
  return `scrypt$${salt}$${derived.toString("base64url")}`;
}

export async function verifyPassword(password, encoded) {
  if (!encoded?.startsWith("scrypt$")) return false;
  const [, salt, stored] = encoded.split("$");
  if (!salt || !stored) return false;
  try {
    const derived = scryptSync(password, salt, KEY_LENGTH);
    const expected = Buffer.from(stored, "base64url");
    return (
      expected.length === derived.length && timingSafeEqual(expected, derived)
    );
  } catch {
    return false;
  }
}
