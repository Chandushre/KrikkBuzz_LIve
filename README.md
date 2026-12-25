# Krikbuzz Live — Broadcast Edition

A TypeScript monorepo for a real-time cricket match centre. This release refreshes the product experience using the supplied CarePath project's multi-section landing page, protected role-aware layouts, dashboard navigation, and operational-console patterns as structural inspiration. It does not copy CarePath healthcare code or data.

## Visual direction
- Obsidian / midnight-navy interface, electric blue primary actions, restrained cricket-gold highlights, rose wicket states.
- Full-width stadium hero, editorial landing page, feature overview, match-centre access panel.
- Authenticated match-centre shell with overview, live centre, analytics, predictions, fan zone, Ask the Match and admin console.
- Admin navigation and simulator controls are only rendered for a user whose server-issued role is `admin`.
- Stadium artwork is generated for this project and stored locally at `apps/web/public/stadium-night.png`. It is not a photograph of a specific venue.
- Player identity chips use team/initial treatments; do not mistake them for licensed player photographs.

## Stack
- `apps/web`: Next.js App Router, React, TypeScript, Tailwind CSS.
- `apps/api`: Fastify, WebSocket (`ws`), Zod, JWT, bcryptjs, Prisma, PostgreSQL, optional Redis.
- `packages/shared`: shared cricket rules and prediction scoring.
- `docker-compose.yml`: PostgreSQL and Redis services.

## Local setup (Windows PowerShell)
1. Install Node.js 20+ and Docker Desktop.
2. From this folder run:
   ```powershell
   npm install
   docker compose up -d
   Copy-Item apps/api/.env.example apps/api/.env
   ```
3. Set the database and auth values in `apps/api/.env`:
   ```env
   DATABASE_URL="postgresql://krikbuzz:krikbuzz@localhost:5432/krikbuzz?schema=public"
   REDIS_URL="redis://localhost:6379"
   JWT_SECRET="replace-with-a-long-random-secret"
   WEB_ORIGIN="http://localhost:3000"
   ```
4. Prepare Prisma and database:
   ```powershell
   npm run db:generate
   npm run db:migrate
   ```
5. Start both apps:
   ```powershell
   npm run dev
   ```
6. Open `http://localhost:3000`; API health is `http://localhost:4000/api/health`.

### Admin account
Public signup always creates a `fan`. Admin must be provisioned server-side using the environment-backed admin seed command. See `apps/api/.env.example` and `apps/api/src/seed-admin.ts`; never promote a user by editing browser storage or sending a role from the client.

## Main routes
- `GET /api/health`
- `POST /api/auth/signup`, `POST /api/auth/login`
- `GET /api/matches`
- `GET /api/matches/:id/balls?since=N`
- WebSocket `/ws?matchId=demo&since=N`
- `POST /api/matches/:id/predictions`
- `GET /api/matches/:id/leaderboard`
- `GET` and `POST /api/matches/:id/chat`
- `POST /api/matches/:id/ask`
- Admin-only `POST /api/matches/:id/simulate`

## Feature map
- Landing / access page with sign-in and fan signup.
- Role-aware dashboard navigation; admin-only match operations panel.
- Live match hero and ball-by-ball replay/live WebSocket stream.
- Delivery-derived over chart and innings progression.
- Prediction form and leaderboard.
- Moderated fan chat and grounded Ask the Match interface.
- Browser notification permission and Web Speech API voice input.
- Service-worker registration and locally cached score history.

## Verification report (honest status)
Checks run while preparing this archive:
- Shared TypeScript build: **passed**.
- Shared unit tests: **6 passed, 0 failed**.
- Updated `apps/web/app/page.tsx` TypeScript/JSX transpile syntax diagnostics: **0**.
- Archive integrity: checked after packaging.

Not verified in this environment:
- Full Next.js production build (Next.js executable was not available in the supplied dependency cache).
- Full API build against installed runtime dependencies.
- PostgreSQL/Redis integration, auth flows, admin seeding, and end-to-end browser workflows.
- Full HTTP contract suite and 50+ concurrent WebSocket load test.
- 100% compliance with every competition rubric item.

Do not represent the unexecuted checks as passing. Run `npm run build` and `npm test` in the target Windows environment after dependency installation, then run the WebSocket load script against the live API and record actual measurements.

## Known engineering follow-ups
The underlying competition codebase's own `COMPETITION_STATUS.md` records outstanding work: distributed Redis sliding-window chat limiting, concurrency-safe prediction scoring/locking, complete T20 innings/batter/bowler/chase semantics, strict LLM JSON/circuit-breaker implementation, real database-backed contract tests, and measured 50-client load results. The refreshed UI does not magically complete those backend requirements. Treat them as release gates.

## Walkthrough narrative
1. Reconnect replay: a fan reconnects with the last seen sequence; the server replays persisted deliveries after that sequence in ascending order before live events.
2. Grounded AI: retrieve structured match facts first, then constrain answer generation to those facts and refuse unsupported questions.
3. Scaling: at 100,000 concurrent fans, separate WebSocket gateways from API workers, use Redis streams/pub-sub or a durable event log for fan-out, partition match event persistence, apply backpressure and connection admission, cache snapshots, and enforce provider quotas/circuit breakers for AI.
