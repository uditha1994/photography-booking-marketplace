# 0004. Access tokens checked against the user on every request

**Decision.** The API issues a single signed access token per sign-in, with no
refresh token. Each request loads the user and compares status and
`tokenVersion`. The web application keeps the token in the Auth.js session cookie.
The admin console uses an HttpOnly cookie set by the API.

**Why.** Suspension must take effect at once, which needs a database check anyway.
Rotating refresh tokens from Server Components is fragile, since they cannot write
cookies.

**Cost.** One indexed read per request. Revisit when a mobile application arrives.
