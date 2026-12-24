# Authentication

## Architecture

Krikbuzz Live uses short-lived signed access tokens and persistent, rotating refresh sessions.

- Passwords use Node.js `scrypt` with an independent random salt.
- Access tokens are HMAC-SHA256 signed bearer tokens with a 15-minute default lifetime.
- Refresh tokens are random 48-byte values stored in PostgreSQL only as HMAC hashes.
- Refresh cookies are `HttpOnly`, `SameSite=Strict`, and `Secure` in production.
- The frontend keeps access tokens only in memory and restores the session through the refresh cookie.
- Logout revokes the refresh session and clears the cookie.

## Registration and login

Registration normalizes email addresses, rejects invalid or weak credentials, prevents public role assignment, and always creates a `fan`. Login verifies the password and creates an access token plus refresh session. Login attempts are limited per IP and normalized email.

## Authorization

`authenticate` verifies the bearer access token. `authorize("admin")` and future role middleware enforce backend permissions from the verified token, never a role supplied by the browser.

## Protected API

See [API.md](API.md) for endpoint details.

## Development accounts

Run `npm run db:migrate` then `npm run db:seed-auth`. These accounts are unavailable in production:

- Fan: `fan@krikbuzz.test`
- Admin: `admin@krikbuzz.test`

Passwords default to `FanPassword@123` and `AdminPassword@123`. Override them with `DEV_FAN_PASSWORD` and `DEV_ADMIN_PASSWORD`.
