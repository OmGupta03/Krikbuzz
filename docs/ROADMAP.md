# Development roadmap

Complete and review each phase before beginning the next. The official assessment takes precedence over this preliminary sequence.

| Phase | Deliverable                                          | Status or prerequisite                                         |
| ----- | ---------------------------------------------------- | -------------------------------------------------------------- |
| 1     | Requirements, architecture and running foundation    | Implemented and verified. Ready for phase review.              |
| 2     | Database design and backend foundation               | Implemented and verified on PostgreSQL 17.12                   |
| 3     | Identity, roles and protected HTTP and socket access | Implemented authentication, refresh sessions and authorization |
| 4     | Provider abstraction and looping demo simulator      | Required demo runs independently of external feed credentials  |
| 5     | Transactional cricket scoring and delivery history   | Requires normalized feed inputs                                |
| 6     | Match subscriptions, ordering and reconnect replay   | Requires persistent sequences                                  |
| 7     | Accessible frontend design system and home page      | Requires match discovery and status contracts                  |
| 8     | Live match centre and full scorecard                 | Requires scoring and replay                                    |
| 9     | Over predictions, points and leaderboard             | Requires identity, over transitions and bucket rules           |
| 10    | Match chat and AI moderation                         | Requires identity and shared rate-limit semantics              |
| 11    | Asynchronous commentary and Ask the Match            | Requires verified deliveries and statistics                    |
| 12    | Match analytics and innings summaries                | Requires complete innings facts                                |
| 13    | Admin dashboard and operational controls             | Requires authorized management operations                      |
| 14    | Redis integration and horizontal scaling             | Requires tested recovery across instances                      |
| 15    | System verification and performance testing          | Exercise hot matches, reconnect bursts and worker outages      |
| 16    | Deployment and final documentation                   | Requires reviewed acceptance and load-test evidence            |

## Phase 2 review

The schema, repeatable demo fixture, bounded pool and delivery transaction are implemented. Integration tests cover concurrent migration and delivery retries, conflicting inputs, constraints, ordered replay and rollback. See [Database setup and design](DATABASE.md). Phase 3 adds signup, login and role enforcement.

## Phase 3 review

Registration, login, logout, refresh, current-user and admin verification are implemented. Passwords use salted scrypt, refresh sessions persist in PostgreSQL, and access tokens protect backend routes. The React login and registration pages restore sessions and protect the admin area. Add and run the authentication integration tests before beginning Phase 4.
