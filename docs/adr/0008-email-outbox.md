# 0008. Email through an outbox in the database

**Decision.** A change that causes an email writes an `EmailOutbox` row in the same
transaction. A sender inside the API claims due rows with `FOR UPDATE SKIP LOCKED`,
sends them over SMTP and retries failures with a growing delay.

**Why.** An email is sent only if its change was saved, and a change is never lost
because the mail server was down. A unique key per template, cause and recipient
stops duplicates. PostgreSQL is already there, and the project rules out a queue
or Redis.

**Cost.** Sending polls the database every few seconds, and an email can wait that
long. The outbox grows, so old sent rows will need pruning. A queue can replace the
sender later without changing the callers.
