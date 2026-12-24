import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import { config } from "../../../config.js";
import { createPool } from "../src/database/pool.js";
import { migrate, seedDemo } from "../src/database/migrate.js";
import { appendDelivery, ballsSince } from "../src/database/deliveries.js";

test("PostgreSQL foundation", async (t) => {
  if (!config.testDatabaseUrl) {
    t.skip("TEST_DATABASE_URL is not configured");
    return;
  }
  const schema = "krikbuzz_test_" + randomUUID().replaceAll("-", "");
  const admin = createPool(config.testDatabaseUrl);
  t.after(() => admin.end());
  await admin.query("CREATE SCHEMA " + schema);
  const pool = createPool(config.testDatabaseUrl, {
    options: "-c search_path=" + schema,
  });
  try {
    await t.test(
      "concurrent migrations apply once and fixtures are repeatable",
      async () => {
        assert.deepEqual(
          (await Promise.all([migrate(pool), migrate(pool)])).sort(),
          [0, 2],
        );
        await seedDemo(pool);
        await seedDemo(pool);
        assert.equal(
          (await pool.query("SELECT simulated FROM matches WHERE id='demo'"))
            .rows[0].simulated,
          true,
        );
      },
    );
    await t.test(
      "seed refuses to attach simulated records to a different source",
      async () => {
        await pool.query("DELETE FROM match_state WHERE match_id='demo'");
        await pool.query(
          "UPDATE matches SET simulated=false,source='external' WHERE id='demo'",
        );
        await assert.rejects(seedDemo(pool), /conflicts with existing match/);
        assert.equal(
          (await pool.query("SELECT * FROM match_state WHERE match_id='demo'"))
            .rowCount,
          0,
        );
        await pool.query(
          "UPDATE matches SET simulated=true,source='simulator' WHERE id='demo'",
        );
        await seedDemo(pool);
      },
    );
    await t.test(
      "unique fan identity, one prediction per over and constrained buckets",
      async () => {
        const insert =
          "INSERT INTO users(email,name,password_hash) VALUES ($1,'Test fan','fixture') RETURNING id";
        const user = (await pool.query(insert, ["fan@example.test"])).rows[0]
          .id;
        await assert.rejects(pool.query(insert, ["FAN@example.test"]), {
          code: "23505",
        });
        const predict =
          "INSERT INTO predictions(user_id,match_id,innings,over_number,bucket) VALUES ($1,'demo',1,$2,$3)";
        await pool.query(predict, [user, 0, "0-5"]);
        await assert.rejects(pool.query(predict, [user, 0, "11+"]), {
          code: "23505",
        });
        await assert.rejects(pool.query(predict, [user, 1, "invalid"]), {
          code: "23514",
        });
      },
    );
    const ball = (key) => ({
      matchId: "demo",
      innings: 1,
      sourceKey: key,
      facts: { runs: 1 },
    });
    const project = (client) =>
      client.query("UPDATE match_state SET runs=runs+1 WHERE match_id='demo'");
    await t.test(
      "concurrent retries advance the snapshot and enqueue exactly once",
      async () => {
        assert.deepEqual(
          await Promise.all([
            appendDelivery(pool, ball("a"), project),
            appendDelivery(pool, ball("a"), project),
          ]),
          [1, 1],
        );
        await assert.rejects(
          appendDelivery(pool, { ...ball("a"), facts: { runs: 4 } }, project),
          /Conflicting/,
        );
        await Promise.all(
          ["b", "c"].map((key) => appendDelivery(pool, ball(key), project)),
        );
        assert.deepEqual(
          (await ballsSince(pool, "demo", 1)).map((row) => row.seq),
          [2, 3],
        );
      },
    );
    await t.test(
      "a failed projection rolls back the delivery, snapshot and publication",
      async () => {
        await assert.rejects(
          appendDelivery(pool, ball("failed"), async (client) => {
            await project(client);
            throw new Error("fixture failure");
          }),
          /fixture failure/,
        );
        assert.deepEqual(
          (await pool.query("SELECT runs,last_seq FROM match_state")).rows,
          [{ runs: 3, last_seq: 3 }],
        );
        assert.equal((await ballsSince(pool, "demo", 0)).length, 3);
        assert.deepEqual(
          (
            await pool.query(
              "SELECT delivery_seq FROM outbox_events ORDER BY delivery_seq",
            )
          ).rows.map((r) => r.delivery_seq),
          [1, 2, 3],
        );
        assert.equal(await appendDelivery(pool, ball("failed"), project), 4);
      },
    );
  } finally {
    await pool.end();
    await admin.query("DROP SCHEMA " + schema + " CASCADE");
  }
});
