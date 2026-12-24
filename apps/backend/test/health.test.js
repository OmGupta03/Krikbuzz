import assert from "node:assert/strict";
import { once } from "node:events";
import test from "node:test";
import { createApp } from "../src/app.js";

test("HTTP health contract and unknown API route", async (t) => {
  const server = createApp().listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;
  const health = await fetch(base + "/api/health");
  assert.equal(health.status, 200);
  assert.deepEqual(await health.json(), { status: "ok" });
  const missing = await fetch(base + "/api/missing");
  assert.equal(missing.status, 404);
  assert.deepEqual(await missing.json(), {
    success: false,
    error: { code: "NOT_FOUND", message: "Not found" },
  });
});
