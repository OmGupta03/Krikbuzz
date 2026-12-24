# API

All responses use a success envelope.

## Health

`GET /api/health`

## Authentication

### Register

`POST /api/auth/register`

```json
{
  "name": "Manav Varshney",
  "email": "manav@example.com",
  "password": "ExamplePassword@123"
}
```

Success: `201`.

### Login

`POST /api/auth/login`

```json
{
  "email": "manav@example.com",
  "password": "ExamplePassword@123"
}
```

Success: `200` with `data.accessToken` and `data.user`. A refresh cookie is set.

### Current user

`GET /api/auth/me`

Requires `Authorization: Bearer <access-token>`. Success: `200`.

### Refresh

`POST /api/auth/refresh`

Requires the refresh cookie. On success, it revokes the old refresh session and returns a new access token and refresh cookie.

### Logout

`POST /api/auth/logout`

Requires the access bearer token and revokes the refresh cookie session.

### Admin verification

`GET /api/admin/verify`

Requires an admin access bearer token. Success: `200`; fan access: `403`.

## Error format

```json
{
  "success": false,
  "error": {
    "code": "INVALID_CREDENTIALS",
    "message": "Invalid email or password"
  }
}
```

Relevant statuses: `400`, `401`, `403`, `409`, `422`, `429`, and `500`.
