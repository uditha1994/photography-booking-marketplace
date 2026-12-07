# 0009. Rate limits counted in PostgreSQL

**Decision.** Each limited request adds one to a counter row keyed by the limit,
the subject (account, address or user) and the start of a fixed window, with one
`INSERT ... ON CONFLICT DO UPDATE ... RETURNING`. A guard reads the limits from a
decorator on the route.

**Why.** Limits must hold when the API runs on more than one instance, which an
in-memory counter does not. PostgreSQL is already there, the project rules out
Redis, and the limited routes are slow by nature (sign-in hashes a password,
uploads re-encode an image), so one more small write is not noticed.

**Cost.** A fixed window lets up to twice the limit through around a window's
edge, which is acceptable for these limits. Each limited request writes a row,
and old rows are swept every ten minutes. Address limits depend on `TRUST_PROXY`
being set correctly behind the web server and load balancer.
