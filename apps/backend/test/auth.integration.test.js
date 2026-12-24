import assert from "node:assert/strict";
import { once } from "node:events";
import test from "node:test";
import { randomUUID } from "node:crypto";
import { config } from "../../../config.js";
import { createPool } from "../src/database/pool.js";
import { migrate } from "../src/database/migrate.js";
import { hashPassword } from "../src/auth/password.js";
import { createApp } from "../src/app.js";

test("Authentication and role authorization", async (t) => {
  if (!config.testDatabaseUrl) {
    t.skip("TEST_DATABASE_URL is not configured");
    return;
  }
  const schema = "krikbuzz_auth_" + randomUUID().replaceAll("-", "");
  const admin = createPool(config.testDatabaseUrl);
  t.after(() => admin.end());
  await admin.query("CREATE SCHEMA " + schema);
  const pool = createPool(config.testDatabaseUrl, {
    options: "-c search_path=" + schema,
  });
  const authConfig = {
    nodeEnv: "test",
    authSecret: "test-auth-secret",
    accessTokenTtlSeconds: 900,
    refreshTokenTtlSeconds: 3600,
  };
  const server = createApp({ pool, authConfig }).listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;

  try {
    await migrate(pool);
    const adminHash = await hashPassword("AdminPassword@123");
    await pool.query(
      "INSERT INTO users(name,email,password_hash,role) VALUES ('Demo Admin','admin@krikbuzz.test',$1,'admin')",
      [adminHash],
    );

    const register = await fetch(base + "/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Test Fan",
        email: "FAN@Example.test",
        password: "ExamplePassword@123",
        role: "admin",
      }),
    });
    assert.equal(register.status, 201);
    const registered = await register.json();
    assert.equal(registered.data.role, "fan");
    assert.equal("password_hash" in registered.data, false);

    const duplicate = await fetch(base + "/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Test Fan",
        email: "fan@example.test",
        password: "ExamplePassword@123",
      }),
    });
    assert.equal(duplicate.status, 409);

    const login = await fetch(base + "/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "fan@example.test",
        password: "ExamplePassword@123",
      }),
    });
    assert.equal(login.status, 200);
    const loginBody = await login.json();
    const cookie = login.headers.get("set-cookie").split(";")[0];

    const me = await fetch(base + "/api/auth/me", {
      headers: { Authorization: `Bearer ${loginBody.data.accessToken}` },
    });
    assert.equal(me.status, 200);
    assert.equal((await me.json()).data.email, "fan@example.test");

    const fanAdmin = await fetch(base + "/api/admin/verify", {
      headers: { Authorization: `Bearer ${loginBody.data.accessToken}` },
    });
    assert.equal(fanAdmin.status, 403);

    const refresh = await fetch(base + "/api/auth/refresh", {
      method: "POST",
      headers: { Cookie: cookie },
    });
    assert.equal(refresh.status, 200);
    const refreshed = await refresh.json();
    const refreshedCookie = refresh.headers.get("set-cookie").split(";")[0];

    const logout = await fetch(base + "/api/auth/logout", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${refreshed.data.accessToken}`,
        Cookie: refreshedCookie,
      },
    });
    assert.equal(logout.status, 200);
  } finally {
    await pool.end();
    await admin.query("DROP SCHEMA " + schema + " CASCADE");
  }
});
