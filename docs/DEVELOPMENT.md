# Development guide

Use Node.js 24 and npm from the repository root. Install locked workspace dependencies with `npm ci`. Run `npm run dev` to start the API and Vite together. Open http://127.0.0.1:5173 and use **Check connection** to refresh the status. Stop the development command with Ctrl+C.

## Configuration

Defaults work without a configuration file. For overrides, copy `.env.example` to `.env` in the repository root and restart the processes. Shell variables take precedence.

| Variable | Default   | Purpose                                        |
| -------- | --------- | ---------------------------------------------- |
| API_HOST | 127.0.0.1 | API listen address and local proxy destination |
| API_PORT | 3001      | API listen port                                |
| WEB_PORT | 5173      | Frontend development port                      |

The browser requests the same-origin health path. Vite forwards it to Express during development. Express serves both the compiled frontend and API in the production build. Phase 1 requires no database, container runtime or external service credentials.

## Build and verify

| Command              | Result                                                                               |
| -------------------- | ------------------------------------------------------------------------------------ |
| npm run lint         | Check JavaScript and JSX with ESLint                                                 |
| npm run format:check | Check formatting with Prettier                                                       |
| npm run format       | Apply project formatting                                                             |
| npm test             | Start the API on an ephemeral port and assert the health and unknown-route responses |
| npm run build        | Compile frontend assets into apps/frontend/dist. The backend runs directly on Node.  |
| npm start            | Serve the built application and API at http://127.0.0.1:3001                         |

Stop the development processes before starting the production server on the same port. On Windows, use npm.cmd if PowerShell blocks npm.ps1.

For a manual check, request /api/health on each development port and confirm HTTP 200 with {"status":"ok"}. In the browser, verify the connection status reads Connected. To exercise the unavailable state, run the frontend separately with `npm run dev -w @krikbuzz/web` while the API is stopped, then select Check connection. Start the API with `npm run dev -w @krikbuzz/api` and retry.

## Database development

See the [PostgreSQL guide](DATABASE.md) for connection variables, migrations, fixtures and database integration tests.
