# Architecture notes

## Sequence and replay
The database is authoritative for deliveries. Each match has a unique `(matchId, seq)` constraint and an index supporting `seq > cursor ORDER BY seq ASC`. The WebSocket gateway registers the socket before fetching replay, buffers concurrent broadcasts while replay runs, then flushes queued events above the replay high-water mark. Client-side sequence dedupe is mandatory. Redis Pub/Sub enables cross-process fan-out but is not a durable event log; use Redis Streams or a transactional outbox for stronger crash recovery.

## Prediction scoring
Prediction identity is constrained by `(userId, matchId, innings, over)`. A prediction is accepted only if no delivery exists for that innings/over. On over completion, actual runs are bucketed and each unscored prediction is conditionally updated. Score updates are idempotent.

## AI boundaries
AI is never on the ball delivery critical path. The starter uses deterministic commentary. Q&A derives a compact fact object from persisted data and uses conservative question routing; unknown facts are declined. A production provider adapter should use JSON schema output, short timeout, retry budget, and claim validation against source facts.

## Multi-instance operation
Redis Pub/Sub is enabled when `REDIS_URL` exists. Run one elected simulator leader per match; multiple independent simulator loops would race on sequence allocation. A robust multi-instance simulator should allocate sequence numbers transactionally (PostgreSQL sequence/row lock) and use leader election. Redis-backed rate limiting should replace the in-memory chat window map before horizontal scaling.
