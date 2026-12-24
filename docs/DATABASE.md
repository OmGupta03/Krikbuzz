# PostgreSQL foundation

## Local setup

Use PostgreSQL 17 with an empty database owned by the application role. The included Compose service provides a local alternative to an existing server.

1. Copy `.env.example` to `.env` if you do not already have one. Choose a password for `POSTGRES_PASSWORD`.
2. For Compose, set `DATABASE_URL` to `postgresql://krikbuzz:<encoded-password>@127.0.0.1:5432/krikbuzz`. Substitute your password and percent-encode special characters in the URL. Start the service with `docker compose up -d --wait db`. With an existing server, supply its connection URL instead.
3. From the repository root, run `npm ci`, `npm run db:migrate` and `npm run db:seed`. The seed is optional. It creates fictional teams and a simulated match named `demo` in the upcoming state. Repeating it preserves existing progress.
4. For integration tests set `TEST_DATABASE_URL` to a local test database where the test role can create schemas. Run `npm run test:db`. Each run creates and removes its own uniquely named schema. Run `npm test` separately for HTTP smoke coverage.

Compose persists the database in a named volume. Stop the local service with `docker compose stop db`. The API health endpoint remains a process liveness check and can run independently.

## Data ownership and access patterns

| Tables                                 | Purpose and keys                                                                                                                                                                |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| users                                  | UUID identity, case-insensitive unique email, password hash and constrained role                                                                                                |
| auth_sessions                          | Refresh-session identifier and HMAC-hashed token, with expiry and revocation state                                                                                              |
| teams, players, matches, match_players | Teams and players have stable IDs. A match distinguishes its source and simulated status. Roster membership belongs to a match.                                                 |
| innings, match_state                   | Innings numbers are scoped to a match. One snapshot row per match holds its cursor and current scoreboard.                                                                      |
| deliveries                             | The primary key supports ordered reads after a cursor. A second unique key deduplicates source deliveries across retries. Normalized delivery facts are stored as JSON objects. |
| batting_stats, bowling_stats           | Per-innings projections reference a player on the match roster.                                                                                                                 |
| predictions, prediction_scores         | One bucket per fan, match, innings and over. Each prediction can receive one points award.                                                                                      |
| chat_messages                          | Match and message ID index supports history pagination. Store accepted messages here.                                                                                           |
| commentary, innings_summaries          | One commentary per delivery and one summary with three highlights per innings.                                                                                                  |
| outbox_events                          | Delivery publications reference committed deliveries. A partial index selects unpublished events in ID order.                                                                   |

## Write and replay boundaries

Create a bounded pool per process. Each append locks its match snapshot and checks the source key. Identical retries return the original sequence. Conflicting facts for an existing key fail for reconciliation. New deliveries, the supplied scoring projection, the cursor update and the publication record share one transaction and client. Different matches can progress independently. The scoring phase supplies the cricket calculations. Read history using a strictly exclusive cursor and ascending sequence.

The looping simulator must allocate distinct source keys and innings identifiers as it advances through cycles. Keep match sequences increasing. New matches require an innings and snapshot before their first append.

## Migration history

Add forward SQL migrations to `apps/backend/migrations` using increasing, zero-padded numeric prefixes. Run the migration command before deploying code that depends on a change. A transaction-scoped advisory lock serializes migration runners. The ledger records the filename and checksum of each applied migration. A changed file, missing history or SQL failure aborts the transaction. Apply later schema corrections through a new migration.
