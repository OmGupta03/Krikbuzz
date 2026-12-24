# Architecture proposal

## Ownership and dependencies

Use a modular monolith with a Node.js and Express API and a React web client built by Vite. A single transactional boundary makes it possible to record a ball, update the scoreboard and schedule publication atomically. The frontend, API and background work have different latency requirements and should have distinct responsibilities even when deployed together.

| Component                  | Owns                                                                                                                                                                                                                               | Depends on                                                              |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Fan and admin frontend     | Responsive match lists, sticky scorecard, commentary, analytics, predictions, chat, assistant and admin views. Distinguish loading, empty, failed, offline and catching-up states. Support keyboard navigation and screen readers. | Authorized queries and ordered match updates                            |
| Identity and access        | Registration, password hashing, session or token lifecycle, fan and admin authorization on HTTP operations and socket subscriptions                                                                                                | Users and role records                                                  |
| Feed ingestion             | Centralized match discovery, metadata refresh, delivery normalization and source health                                                                                                                                            | Replaceable cricket provider and persistent source identities           |
| Scoring                    | Authoritative totals, extras, legal balls, wickets, player figures, run rates and innings transitions                                                                                                                              | Validated deliveries, match format and innings state                    |
| Match queries and realtime | Paginated history, snapshots, authenticated match subscriptions and ordered recovery                                                                                                                                               | Committed match state and event history                                 |
| Predictions                | One entry per fan and over, lock on first delivery, award 10 points for the correct bucket and 3 for a qualifying adjacent bucket, publish leaderboard changes                                                                     | Identity, authoritative over transitions and confirmed bucket rules     |
| Chat                       | Match history, identity, spam control, five messages per ten seconds and abuse rejection with HTTP 422                                                                                                                             | Identity, moderation decision before publication and shared rate limits |
| AI and analytics           | Delivery commentary, verified match answers, innings summary with three highlights                                                                                                                                                 | Committed facts, event history, aggregates and background jobs          |
| Admin and operations       | Manage users and matches, moderate chat, monitor feeds and inspect system health                                                                                                                                                   | Server-enforced admin permissions and observable module outcomes        |

## From provider to scoreboard

1. A provider adapter discovers live, upcoming and completed matches and retrieves teams, players, innings, deliveries and available statistics. Keep credentials, vendor schemas, pagination and polling or streaming details inside the adapter. The required simulator will drive a clearly marked demo through the same normalized inputs. Carry source provenance through storage and display.
2. Serialize scoring writes per match. Validate source identity and ordering before assigning a persistent match sequence. Store a uniqueness constraint on provider delivery identity within its source scope. A repeated delivery must return its existing outcome. On gaps or conflicting revisions, record the discrepancy and reconcile against the authorized source before treating the score as current.
3. Commit the delivery, innings and player aggregates, current match state and an outbox record in one transaction. Every accepted delivery advances the sequence, including a wide or no-ball. Track legal-ball count separately for over boundaries and rates. Prediction submission and the over-start transition must observe the same authoritative ordering.
4. Publish committed outbox events with retries. Consumers handle repeated publication by event identity. Update match subscribers immediately and queue commentary separately. Bound retries, record failures and expose outbox age and job backlog.

## Persistence and recovery

Users own predictions and chat messages. Teams and players participate in matches. Each match owns innings, ordered deliveries and a current MatchState snapshot carrying its sequence. BattingStats and BowlingStats belong to an innings and player. Index delivery history by match and sequence and chat history by match and message order. Enforce unique predictions by user, match, innings and over, and a single PredictionScores award per prediction. Link Commentary to a delivery and InningsSummaries to a completed innings. OutboxEvents retain publication state across restarts.

A new client uses the snapshot sequence as its starting cursor. On reconnect it supplies the last contiguous sequence it applied. The server subscribes to live events and buffers them before reading the committed high-water mark. Replay persisted deliveries through that mark in ascending order, discard buffered duplicates, then drain the buffer in order before switching to live forwarding. A sequence gap triggers another durable read. Bound per-client buffers and resume slow consumers from their cursor. The client advances its cursor only after applying an update. Confirm history retention and recovery semantics with the assessor.

PostgreSQL is the planned durable store. Redis is reserved for cross-instance Pub/Sub and caching when scaling out. Version cached scoreboards by match sequence and rebuild from persistent state on a miss. Pub/Sub distributes notifications. Durable delivery history supplies replay. Use bounded database connection pools and paginate historical reads.

## AI boundaries

Commentary workers receive only the committed delivery facts and store one result per delivery. For Ask the Match, map a supported question to a scoped server-side statistic, calculate it against a known match sequence, then render verified values. Decline when facts are missing or the question is unsupported. Build summaries from final innings totals and three traceable events or statistics. Retry failed generation independently of scoring. Chat moderation sits on the message acceptance path and needs a defined timeout and failure policy.

## Capacity and measurement

Treat 100,000 concurrent fans as a load-test scenario. A single popular match can concentrate most sockets on one room. Measure fan-out latency, outbound bandwidth, socket send queues and receive-to-client latency percentiles. Record provider receipt time separately from provider event time. Scale socket gateways across instances with match-specific subscriptions and incremental updates. A reconnect burst stresses historical reads. Measure replay lag and pool saturation, and batch indexed reads. Monitor provider quotas and freshness centrally. Measure per-match transaction time before increasing writer concurrency across independent matches. Isolate AI worker concurrency and cost from delivery processing.

## Assessment contract

Only the health route ships in Phase 1. The following interfaces guide subsequent phases.

| Interface                                 | Required behavior                                                                                                           |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| GET /api/health                           | Return {"status":"ok"}                                                                                                      |
| POST /api/auth/signup and /api/auth/login | Signup accepts email, password and name. Login accepts email and password. Return token and user for bearer authentication. |
| GET /api/matches                          | List matches including the always-live simulator match with ID demo                                                         |
| GET /api/matches/:id/balls?since=<seq>    | Return {"balls":[...]} with every ball after the cursor                                                                     |
| WS /ws?matchId=<id>&since=<seq>           | Replay missed balls then fan out each ball with type "ball" and increasing integer seq                                      |
| POST /api/matches/:id/predictions         | Accept innings, over and bucket. Allowed buckets are 0-5, 6-10 and 11+.                                                     |
| GET /api/matches/:id/leaderboard          | Return standings for the match                                                                                              |
| POST /api/matches/:id/chat                | Accept text for moderation and match chat                                                                                   |
| POST /api/matches/:id/ask                 | Accept question and return {"answer":"..."}                                                                                 |
| POST /api/matches/:id/simulate            | Restrict simulation control to admins                                                                                       |

The looping simulator must produce at least one ball every three seconds. Preserve increasing match sequences across loops and restarts. Real-feed integration can share the adapter boundary and requires separate provider access. The demo must work independently. Select an LLM provider before commentary, Q&A and moderation integration. Qualifying adjacency rules, any additional evaluation checklist and bonus requirements remain open.
