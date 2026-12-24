import express from "express";
import { fileURLToPath } from "node:url";
import { HEALTH_PATH } from "@krikbuzz/shared";
import { config as defaultConfig } from "../../../config.js";
import { AuthRepository } from "./auth/repository.js";
import { AuthService } from "./auth/service.js";
import { authenticate, authorize, originGuard } from "./auth/middleware.js";
import { createLoginLimiter } from "./auth/rateLimit.js";

function parseCookies(header) {
  const cookies = {};
  for (const part of (header || "").split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name) cookies[name] = decodeURIComponent(rest.join("="));
  }
  return cookies;
}

function success(res, status, message, data) {
  return res.status(status).json({ success: true, message, data });
}

function setRefreshCookie(res, token, config) {
  const maxAge = config.refreshTokenTtlSeconds * 1000;
  res.setHeader(
    "Set-Cookie",
    `krikbuzz_refresh=${encodeURIComponent(token)}; HttpOnly; Path=/api/auth; Max-Age=${Math.floor(maxAge / 1000)}; SameSite=Strict${config.nodeEnv === "production" ? "; Secure" : ""}`,
  );
}

function clearRefreshCookie(res, config) {
  res.setHeader(
    "Set-Cookie",
    `krikbuzz_refresh=; HttpOnly; Path=/api/auth; Max-Age=0; SameSite=Strict${config.nodeEnv === "production" ? "; Secure" : ""}`,
  );
}

export function createApp({ pool, authConfig = defaultConfig } = {}) {
  const app = express();
  app.disable("x-powered-by");
  app.use(originGuard);
  app.use(express.json({ limit: "32kb" }));
  app.use((req, res, next) => {
    const start = performance.now();
    res.on("finish", () =>
      console.log(
        JSON.stringify({
          event: "request",
          method: req.method,
          path: req.path,
          status: res.statusCode,
          durationMs: Math.round(performance.now() - start),
        }),
      ),
    );
    next();
  });
  app.get(HEALTH_PATH, (_req, res) =>
    res.set("Cache-Control", "no-store").json({ status: "ok" }),
  );

  if (pool) {
    const repository = new AuthRepository(pool);
    const service = new AuthService(repository, authConfig);
    const loginLimiter = createLoginLimiter();

    app.post("/api/auth/register", async (req, res, next) => {
      try {
        const user = await service.register(req.body);
        success(res, 201, "User registered successfully", user);
      } catch (error) {
        next(error);
      }
    });

    app.post("/api/auth/login", loginLimiter, async (req, res, next) => {
      try {
        const result = await service.login(req.body);
        setRefreshCookie(res, result.refreshToken, authConfig);
        success(res, 200, "Login successful", {
          accessToken: result.accessToken,
          user: result.user,
        });
      } catch (error) {
        next(error);
      }
    });

    app.post(
      "/api/auth/logout",
      authenticate(authConfig.authSecret),
      async (req, res, next) => {
        try {
          const cookies = parseCookies(req.headers.cookie);
          await service.logout(cookies.krikbuzz_refresh);
          clearRefreshCookie(res, authConfig);
          success(res, 200, "Logout successful", null);
        } catch (error) {
          next(error);
        }
      },
    );

    app.get(
      "/api/auth/me",
      authenticate(authConfig.authSecret),
      async (req, res, next) => {
        try {
          const user = await repository.findById(req.user.id);
          if (!user) {
            const error = new Error("Authentication required");
            error.status = 401;
            error.code = "INVALID_TOKEN";
            throw error;
          }
          success(res, 200, "Current user", user);
        } catch (error) {
          next(error);
        }
      },
    );

    app.post("/api/auth/refresh", async (req, res, next) => {
      try {
        const cookies = parseCookies(req.headers.cookie);
        const result = await service.refresh(cookies.krikbuzz_refresh);
        setRefreshCookie(res, result.refreshToken, authConfig);
        success(res, 200, "Session refreshed", {
          accessToken: result.accessToken,
          user: result.user,
        });
      } catch (error) {
        next(error);
      }
    });

    app.get(
      "/api/admin/verify",
      authenticate(authConfig.authSecret),
      authorize("admin"),
      (_req, res) =>
        success(res, 200, "Admin access verified", { authorized: true }),
    );
  }

  app.use(
    express.static(
      fileURLToPath(new URL("../../frontend/dist/", import.meta.url)),
    ),
  );
  app.use((_req, res) =>
    res.status(404).json({
      success: false,
      error: { code: "NOT_FOUND", message: "Not found" },
    }),
  );
  app.use((error, _req, res, next) => {
    if (res.headersSent) return next(error);
    console.error(
      JSON.stringify({ event: "request_error", message: error.message }),
    );
    const status =
      error.status >= 400 && error.status < 500 ? error.status : 500;
    const code =
      error.code ||
      (status === 429
        ? "RATE_LIMITED"
        : status === 404
          ? "NOT_FOUND"
          : "INTERNAL_ERROR");
    res.status(status).json({
      success: false,
      error: {
        code,
        message:
          status === 500
            ? "Internal server error"
            : error.message || "Invalid request",
      },
    });
  });
  return app;
}
