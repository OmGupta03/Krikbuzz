import pg from "pg";

export function createPool(connectionString, options = {}) {
  if (!connectionString)
    throw new Error(
      "Set a PostgreSQL connection URL before running database commands.",
    );
  const pool = new pg.Pool({
    connectionString,
    max: 10,
    connectionTimeoutMillis: 5000,
    idleTimeoutMillis: 30000,
    ...options,
  });
  pool.on("error", (error) =>
    console.error(
      JSON.stringify({ event: "database_connection_error", code: error.code }),
    ),
  );
  return pool;
}

export async function transaction(pool, work) {
  const client = await pool.connect();
  let discard = false;
  try {
    await client.query("BEGIN");
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch {
      discard = true;
    }
    throw error;
  } finally {
    client.release(discard);
  }
}
