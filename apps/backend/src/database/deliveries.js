import { transaction } from "./pool.js";

// The scoring module supplies its projection writes on this same client.
export function appendDelivery(
  pool,
  { matchId, innings, sourceKey, facts },
  project,
) {
  return transaction(pool, async (client) => {
    const state = await client.query(
      "SELECT * FROM match_state WHERE match_id=$1 FOR UPDATE",
      [matchId],
    );
    if (!state.rowCount) throw new Error("Missing match state");
    const existing = await client.query(
      "SELECT seq, innings=$3 AND facts=$4::jsonb AS identical FROM deliveries WHERE match_id=$1 AND source_key=$2",
      [matchId, sourceKey, innings, JSON.stringify(facts)],
    );
    if (existing.rowCount) {
      if (!existing.rows[0].identical)
        throw new Error("Conflicting delivery revision");
      return existing.rows[0].seq;
    }
    const seq = state.rows[0].last_seq + 1;
    await client.query(
      "INSERT INTO deliveries(match_id,seq,innings,source_key,facts) VALUES($1,$2,$3,$4,$5)",
      [matchId, seq, innings, sourceKey, JSON.stringify(facts)],
    );
    await project(client, state.rows[0], seq);
    await client.query(
      "UPDATE match_state SET last_seq=$2, innings=$3 WHERE match_id=$1",
      [matchId, seq, innings],
    );
    await client.query(
      "INSERT INTO outbox_events(match_id,delivery_seq,kind,payload) VALUES($1,$2,'ball',$3)",
      [matchId, seq, JSON.stringify({ type: "ball", seq, innings, facts })],
    );
    return seq;
  });
}
export async function ballsSince(pool, matchId, since) {
  const { rows } = await pool.query(
    "SELECT seq, innings, facts FROM deliveries WHERE match_id=$1 AND seq>$2 ORDER BY seq",
    [matchId, since],
  );
  return rows;
}
