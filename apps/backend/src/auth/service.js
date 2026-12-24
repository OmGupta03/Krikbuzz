import { hashPassword, verifyPassword } from "./password.js";
import {
  createRefreshToken,
  hashRefreshToken,
  signAccessToken,
} from "./token.js";
import { apiError } from "./errors.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateName(name) {
  return (
    typeof name === "string" &&
    name.trim().length >= 2 &&
    name.trim().length <= 100
  );
}

function validatePassword(password) {
  return (
    typeof password === "string" &&
    password.length >= 10 &&
    /[A-Z]/.test(password) &&
    /[a-z]/.test(password) &&
    /\d/.test(password)
  );
}

export class AuthService {
  constructor(repository, authConfig) {
    this.repository = repository;
    this.config = authConfig;
  }

  async register({ name, email, password }) {
    if (
      !validateName(name) ||
      typeof email !== "string" ||
      !EMAIL_PATTERN.test(email.trim())
    ) {
      throw apiError(422, "VALIDATION_ERROR", "Invalid registration fields");
    }
    if (!validatePassword(password)) {
      throw apiError(
        422,
        "WEAK_PASSWORD",
        "Password must be at least 10 characters and include uppercase, lowercase and a number",
      );
    }
    const normalizedEmail = email.trim().toLowerCase();
    const existing = await this.repository.findByEmail(normalizedEmail);
    if (existing)
      throw apiError(
        409,
        "EMAIL_EXISTS",
        "An account already exists for this email",
      );
    try {
      const passwordHash = await hashPassword(password);
      return await this.repository.createUser({
        name: name.trim(),
        email: normalizedEmail,
        passwordHash,
      });
    } catch (error) {
      if (error.code === "23505") {
        throw apiError(
          409,
          "EMAIL_EXISTS",
          "An account already exists for this email",
        );
      }
      throw error;
    }
  }

  async login({ email, password }) {
    if (typeof email !== "string" || typeof password !== "string") {
      throw apiError(400, "INVALID_CREDENTIALS", "Invalid email or password");
    }
    const user = await this.repository.findByEmail(email.trim().toLowerCase());
    if (!user || !(await verifyPassword(password, user.password_hash))) {
      throw apiError(401, "INVALID_CREDENTIALS", "Invalid email or password");
    }
    return this.issueTokens(user);
  }

  async issueTokens(user) {
    const refreshToken = createRefreshToken();
    const expiresAt = new Date(
      Date.now() + this.config.refreshTokenTtlSeconds * 1000,
    );
    const session = await this.repository.createSession({
      userId: user.id,
      tokenHash: hashRefreshToken(refreshToken),
      expiresAt,
    });
    const accessToken = signAccessToken(
      { sub: user.id, role: user.role, sid: session.id },
      this.config.authSecret,
      this.config.accessTokenTtlSeconds,
    );
    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        created_at: user.created_at,
        updated_at: user.updated_at,
      },
    };
  }

  async refresh(refreshToken) {
    if (!refreshToken)
      throw apiError(401, "INVALID_REFRESH_TOKEN", "Authentication expired");
    const oldHash = hashRefreshToken(refreshToken);
    const session = await this.repository.findActiveSession({
      tokenHash: oldHash,
    });
    if (!session)
      throw apiError(401, "INVALID_REFRESH_TOKEN", "Authentication expired");
    await this.repository.revokeSession(oldHash);
    return this.issueTokens({
      id: session.user_id,
      name: session.name,
      email: session.email,
      role: session.role,
      created_at: session.created_at,
      updated_at: session.updated_at,
    });
  }

  async logout(refreshToken) {
    if (refreshToken)
      await this.repository.revokeSession(hashRefreshToken(refreshToken));
  }
}
