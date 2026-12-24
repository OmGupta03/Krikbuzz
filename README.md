# Krikbuzz Live

A mobile-first cricket match centre. Phase 1 delivers the landing page, a working API connection and a tested application foundation. The match feed currently shows its empty state.

## Run locally

Install Node.js 24 and run these commands from the repository root.

```sh
npm ci
npm run dev
```

Open [the match centre](http://127.0.0.1:5173). The API health check is available at [the health endpoint](http://127.0.0.1:3001/api/health). All configuration has local defaults.

## Project layout

| Path                               | Responsibility                                                                                                             |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| apps/frontend                      | React landing page, Vite development proxy and production build                                                            |
| apps/backend                       | Express server, static asset hosting, JSON logging, request errors and HTTP smoke test                                     |
| packages/shared                    | Health endpoint path used by both applications                                                                             |
| config.js, .env.example            | Validated server and development settings                                                                                  |
| package.json, package-lock.json    | npm workspaces, commands and locked dependencies                                                                           |
| eslint.config.js, .prettierrc.json | Linting and formatting                                                                                                     |
| docs                               | [Architecture and contract](docs/ARCHITECTURE.md), [development guide](docs/DEVELOPMENT.md) and [roadmap](docs/ROADMAP.md) |

## Database foundation

Phase 2 adds PostgreSQL migrations, an optional simulated match fixture and integration tests. See the [database guide](docs/DATABASE.md) for setup and verification.

## Phase 3 authentication

Use `npm run db:migrate` and `npm run db:seed-auth` for development accounts. Then open `/login` or `/register`. See [authentication](docs/AUTHENTICATION.md) and [API documentation](docs/API.md).
