import { readdir, readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { transaction } from "./pool.js";
import { hashPassword } from "../auth/password.js";
const directory = new URL("../../migrations/", import.meta.url);
export async function migrate(pool) {
  const files = (await readdir(directory))
    .filter((name) => /^\d+_.*\.sql$/.test(name))
    .sort();
  return transaction(pool, async (client) => {
    await client.query("SELECT pg_advisory_xact_lock(137904, 1)");
    await client.query(
      "CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())",
    );
    const { rows } = await client.query(
      "SELECT name, checksum FROM schema_migrations ORDER BY name",
    );
    if (rows.some((row, i) => row.name !== files[i]))
      throw new Error("Migration history differs from this checkout");
    for (const [i, name] of files.entries()) {
      const sql = (await readFile(new URL(name, directory), "utf8")).replaceAll(
        "\r\n",
        "\n",
      );
      const digest = createHash("sha256").update(sql).digest("hex");
      if (i < rows.length) {
        if (rows[i].checksum !== digest)
          throw new Error("Applied migration changed: " + name);
        continue;
      }
      await client.query(sql);
      await client.query(
        "INSERT INTO schema_migrations (name,checksum) VALUES ($1,$2)",
        [name, digest],
      );
    }
    return files.length - rows.length;
  });
}
export async function seedDemo(pool) {
  const sql = await readFile(
    new URL("../../seeds/demo.sql", import.meta.url),
    "utf8",
  );
  return transaction(pool, (client) => client.query(sql));
}

export async function seedAuth(pool) {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Development accounts cannot be seeded in production");
  }
  const fanPassword = process.env.DEV_FAN_PASSWORD || "FanPassword@123";
  const adminPassword = process.env.DEV_ADMIN_PASSWORD || "AdminPassword@123";
  const fanHash = await hashPassword(fanPassword);
  const adminHash = await hashPassword(adminPassword);
  return transaction(pool, async (client) => {
    for (const account of [
      ["Demo Fan", "fan@krikbuzz.test", fanHash, "fan"],
      ["Demo Admin", "admin@krikbuzz.test", adminHash, "admin"],
    ]) {
      await client.query(
        `UPDATE users SET name=$1,password_hash=$3,role=$4,updated_at=now()
         WHERE lower(email)=lower($2)`,
        account,
      );
      await client.query(
        `INSERT INTO users(name,email,password_hash,role)
         SELECT $1,$2,$3,$4
         WHERE NOT EXISTS (SELECT 1 FROM users WHERE lower(email)=lower($2))`,
        account,
      );
    }
  });
}
