::: {align="center"}
# 🏏 Krikbuzz Live --- Broadcast Edition

### Every ball. Every moment. One match centre.

A real-time cricket experience featuring live delivery updates, match
analytics, fan predictions, community chat, and match-grounded
intelligence.

[![Next.js](https://img.shields.io/badge/Next.js-App%20Router-000000?logo=next.js)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Fastify](https://img.shields.io/badge/Fastify-API-000000?logo=fastify)](https://fastify.dev/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Database-4169E1?logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Redis](https://img.shields.io/badge/Redis-Messaging-DC382D?logo=redis&logoColor=white)](https://redis.io/)
[![License](https://img.shields.io/badge/License-MIT-informational)](LICENSE)

**[Live Website](https://krikbuzz-live-nine-flax.vercel.app)** · **[Live
API](https://krikkbuzz-live-1.onrender.com)** · **[API
Health](https://krikbuzz-live-1.onrender.com/api/health)** · **[GitHub
Repository](https://github.com/Chandushre/KrikkBuzz_LIve)**
:::

------------------------------------------------------------------------

## Live deployment

Krikbuzz Live is deployed as a separate frontend and backend:

  --------------------------------------------------------------------------------------------------
  Component               Hosting                 URL
  ----------------------- ----------------------- --------------------------------------------------
  Web frontend            Vercel                  https://krikbuzz-live-nine-flax.vercel.app

  API and WebSocket       Render                  https://krikkbuzz-live-1.onrender.com
  backend                                         

  API health check        Render                  https://krikkbuzz-live-1.onrender.com/api/health
  --------------------------------------------------------------------------------------------------

The Next.js frontend uses `NEXT_PUBLIC_API_URL` to communicate with the
deployed API. The API uses a Render-hosted PostgreSQL database.

**Free-tier hosting note:** The Render free web service can spin down
after inactivity. The first request after a quiet period may take longer
while the service starts. The public health-check endpoint can be used
to confirm API availability.

------------------------------------------------------------------------

## Product preview

Krikbuzz Live uses an obsidian and midnight-navy visual system,
electric-blue actions, restrained cricket-gold highlights, and rose
wicket states. The landing page introduces the match experience; the
authenticated match-centre brings its core tools into one workspace.

```{=html}
<p align="center">
```
`<img src="docs/screenshots/landing-hero.webp" alt="Krikbuzz Live landing page hero" width="100%">`{=html}
```{=html}
</p>
```
```{=html}
<p align="center">
```
`<em>`{=html}Landing experience --- stadium-inspired hero and
match-centre entry point.`</em>`{=html}
```{=html}
</p>
```
## At a glance

  -----------------------------------------------------------------------
  Experience                          What it provides
  ----------------------------------- -----------------------------------
  Live match centre                   Scoreboard, over progression,
                                      delivery feed and sync state

  Match analytics                     Runs-per-over visualisation,
                                      innings progression and over
                                      summaries

  Fan predictions                     Over-run category predictions and
                                      scoring

  Fan zone                            Match-focused fan conversation with
                                      moderation and rate limiting

  Ask the Match                       Questions answered from available
                                      recorded match facts

  Admin console                       Role-restricted simulator and match
                                      operations
  -----------------------------------------------------------------------

## Interface gallery

### 01 · Landing and access

```{=html}
<table>
```
```{=html}
<tr>
```
```{=html}
<td width="50%">
```
`<img src="docs/screenshots/landing-hero.webp" alt="Landing hero">`{=html}
```{=html}
</td>
```
```{=html}
<td width="50%">
```
`<img src="docs/screenshots/landing-features-signup.webp" alt="Product features and fan signup">`{=html}
```{=html}
</td>
```
```{=html}
</tr>
```
```{=html}
</table>
```
### 02 · Match centre

```{=html}
<p align="center">
```
`<img src="docs/screenshots/match-centre-scoreboard.png" alt="Live match scoreboard" width="100%">`{=html}
```{=html}
</p>
```
```{=html}
<p align="center">
```
`<img src="docs/screenshots/overview-dashboard.webp" alt="Match overview dashboard" width="100%">`{=html}
```{=html}
</p>
```
### 03 · Live delivery feed

```{=html}
<p align="center">
```
`<img src="docs/screenshots/live-centre-ball-feed.webp" alt="Ball-by-ball commentary and match pulse" width="100%">`{=html}
```{=html}
</p>
```
### 04 · Match analytics

```{=html}
<table>
```
```{=html}
<tr>
```
```{=html}
<td width="50%">
```
`<img src="docs/screenshots/analytics-dashboard.webp" alt="Analytics dashboard">`{=html}
```{=html}
</td>
```
```{=html}
<td width="50%">
```
`<img src="docs/screenshots/over-summary.webp" alt="Over summary table">`{=html}
```{=html}
</td>
```
```{=html}
</tr>
```
```{=html}
</table>
```
### 05 · Fan predictions

```{=html}
<p align="center">
```
`<img src="docs/screenshots/fan-predictions.webp" alt="Fan predictions and leaderboard" width="100%">`{=html}
```{=html}
</p>
```
### 06 · Fan zone

```{=html}
<p align="center">
```
`<img src="docs/screenshots/fan-zone-chat.webp" alt="Fan zone chat" width="100%">`{=html}
```{=html}
</p>
```
## What the product does

-   **Live match experience:** Displays match score, wickets, overs, run
    rate, recent deliveries and delivery commentary.
-   **Real-time event delivery:** Uses a WebSocket connection for live
    match events and supports replay from a supplied sequence number.
-   **Match analytics:** Presents run-rate and innings progression views
    derived from recorded delivery data.
-   **Fan predictions:** Lets authenticated fans choose a runs category
    for an innings and over.
-   **Leaderboard:** Displays prediction points and fan performance.
-   **Fan zone:** Provides match chat with message validation and
    moderation.
-   **Role-aware access:** Public signup creates fan accounts.
    Administrative capabilities are intended for server-provisioned
    administrators.
-   **Match simulation:** Provides a development/demo match event
    stream. The stadium artwork is project-generated and is not a
    photograph of a specific venue.

> **Demo-data note:** The screenshots show the application using
> simulated match data. Player identity chips are illustrative
> team/initial treatments, not licensed player photographs. This project
> should not be represented as an official live cricket data service.

------------------------------------------------------------------------

## Architecture

Krikbuzz Live is organised as a TypeScript monorepo with a web
application, API application and shared package.

``` mermaid
flowchart TB
    FAN["Fan / Administrator"]
    WEB["Next.js Web Application"]
    API["Fastify API"]
    WS["WebSocket Server"]
    DB[("PostgreSQL")]
    REDIS[("Redis · optional")]
    SHARED["Shared cricket rules and scoring"]
    LLM["Optional LLM adapter"]

    FAN --> WEB
    WEB -->|"HTTP + Bearer JWT"| API
    WEB <-->|"Match events"| WS
    API --> DB
    API --> SHARED
    API -.-> REDIS
    API -.-> LLM
    WS -.-> REDIS
```

### Real-time delivery lifecycle

``` mermaid
sequenceDiagram
    participant SIM as Match simulator
    participant API as Fastify API
    participant DB as PostgreSQL
    participant BUS as Redis / local fan-out
    participant CLIENT as Web client

    SIM->>API: Create delivery event
    API->>DB: Persist delivery
    DB-->>API: Stored event
    API->>BUS: Publish match event
    BUS-->>CLIENT: Broadcast event
    CLIENT->>CLIENT: Update score and delivery feed
```

The exact runtime path depends on the configured Redis availability. The
current implementation also contains a local WebSocket fan-out path.

### Fan journey

``` mermaid
flowchart LR
    A["Landing page"] --> B["Sign up / sign in"]
    B --> C["Match overview"]
    C --> D["Live centre"]
    C --> E["Analytics"]
    C --> F["Predictions"]
    C --> G["Fan zone"]
    C --> H["Ask the Match"]
    F --> I["Prediction scoring"]
    I --> J["Leaderboard"]
```

------------------------------------------------------------------------

## Technology stack

  -----------------------------------------------------------------------
  Area                                Technology
  ----------------------------------- -----------------------------------
  Web                                 Next.js App Router, React,
                                      TypeScript

  Styling and UI                      Tailwind CSS, Framer Motion, Lucide

  API                                 Node.js, Fastify, TypeScript

  Real-time                           `ws` WebSocket library

  Data                                PostgreSQL, Prisma ORM

  Messaging                           Redis, ioredis (optional
                                      configuration)

  Validation                          Zod

  Authentication                      JWT and bcryptjs

  Shared logic                        `packages/shared` cricket rules and
                                      prediction scoring

  Local infrastructure                Docker Compose
  -----------------------------------------------------------------------

------------------------------------------------------------------------

## Repository layout

``` text
Krikbuzz_Live/
├── apps/
│   ├── web/                 # Next.js application
│   └── api/                 # Fastify API and WebSocket server
├── packages/
│   └── shared/              # Shared cricket rules and scoring
├── docs/
│   └── screenshots/         # README product screenshots
├── scripts/
├── docker-compose.yml
├── package.json
├── package-lock.json
├── pnpm-workspace.yaml
├── tsconfig.base.json
├── setup-windows.ps1
├── .env.example
├── .gitignore
├── ARCHITECTURE.md
├── COMPETITION_STATUS.md
└── README.md
```

------------------------------------------------------------------------

## Run locally (Windows PowerShell)

### Prerequisites

-   Node.js 20 or later
-   npm
-   Docker Desktop
-   Git

### 1. Clone the repository

``` powershell
git clone https://github.com/Chandushre/KrikkBuzz_LIve.git
cd KrikkBuzz_LIve
```

### 2. Install dependencies

``` powershell
npm install
```

### 3. Configure environment variables

For the supplied project configuration, copy the API environment
template:

``` powershell
Copy-Item apps/api/.env.example apps/api/.env
```

Open `apps/api/.env` and configure the database, JWT and web-origin
values. Example values for a local development environment:

``` env
DATABASE_URL="postgresql://krikbuzz:krikbuzz@localhost:5432/krikbuzz?schema=public"
REDIS_URL="redis://localhost:6379"
JWT_SECRET="replace-with-a-long-random-secret"
WEB_ORIGIN="http://localhost:3000"
```

Use your own strong secret. Do not commit `.env` files or real
credentials.

### 4. Start local services

``` powershell
docker compose up -d
```

Check service status:

``` powershell
docker compose ps
```

### 5. Generate Prisma Client and apply migrations

``` powershell
npm run db:generate
npm run db:migrate
```

### 6. Start the applications

``` powershell
npm run dev
```

Open the web application at:

-   Web: `http://localhost:3000`
-   API health: `http://localhost:4000/api/health`

The health endpoint should return:

``` json
{
  "status": "ok"
}
```

> Use the environment-file location and scripts in the checked-out
> repository as the source of truth. If the project templates change,
> update these instructions to match.

------------------------------------------------------------------------

## Authentication and admin access

-   Public signup creates a `fan` account.
-   The client must not be trusted to assign its own role.
-   Admin access is intended to be provisioned server-side using
    environment-backed seed configuration.
-   Protected API requests use a Bearer JWT.

See `apps/api/.env.example` and `apps/api/src/seed-admin.ts` for the
admin provisioning flow if those files are present in your checkout.
Never promote an account by editing browser storage or trusting a role
supplied by the client.

------------------------------------------------------------------------

## API reference

The following routes are documented by the current server
implementation. Protected routes require authentication unless otherwise
specified.

  ----------------------------------------------------------------------------------
  Method                  Route                              Purpose
  ----------------------- ---------------------------------- -----------------------
  `GET`                   `/api/health`                      Health check

  `POST`                  `/api/auth/signup`                 Create fan account

  `POST`                  `/api/auth/login`                  Authenticate and issue
                                                             token

  `GET`                   `/api/matches`                     List matches

  `GET`                   `/api/matches/:id/balls?since=N`   Retrieve delivery
                                                             events after sequence
                                                             `N`

  `POST`                  `/api/matches/:id/predictions`     Submit an over
                                                             prediction

  `GET`                   `/api/matches/:id/leaderboard`     Retrieve prediction
                                                             leaderboard

  `GET`                   `/api/matches/:id/chat`            Retrieve chat messages

  `POST`                  `/api/matches/:id/chat`            Submit a chat message

  `POST`                  `/api/matches/:id/ask`             Ask a match question

  `POST`                  `/api/matches/:id/simulate`        Admin simulator
                                                             controls

  `WS`                    `/ws?matchId=demo&since=N`         Connect to match event
                                                             stream
  ----------------------------------------------------------------------------------

A prediction-window endpoint may be present in a local working copy if
the corresponding route has been added. Confirm that route in
`apps/api/src/server.ts` before documenting it as part of a pushed
release.

------------------------------------------------------------------------

## Prediction model

The prediction interface offers three run buckets:

  Bucket     Predicted over total
  -------- ----------------------
  `0-5`               0 to 5 runs
  `6-10`             6 to 10 runs
  `11+`           11 or more runs

The shared scoring utility defines the prediction scoring rules. The
intended scoring shown in the application is:

  Outcome             Points
  ----------------- --------
  Exact bucket            10
  Adjacent bucket          3
  Otherwise                0

Prediction locking and scoring should be treated as release-critical
behavior and verified under concurrent requests before production use.

------------------------------------------------------------------------

## Verification and release status

The supplied Broadcast Edition notes report the following checks from
the archive preparation process:

  Check                                                   Reported result
  ------------------------------------------------------- -------------------------
  Shared TypeScript build                                 Passed
  Shared unit tests                                       6 passed, 0 failed
  Updated web page TypeScript/JSX transpile diagnostics   0
  Archive integrity                                       Checked after packaging

The following were **not verified** in that environment:

-   Full Next.js production build.
-   Full API build against installed runtime dependencies.
-   PostgreSQL and Redis integration.
-   Signup, login and admin seed end-to-end flows.
-   Full HTTP contract suite.
-   50+ concurrent WebSocket load test and latency measurements.
-   Full compliance with every competition rubric requirement.

Run the available build and test scripts in your own environment and
record their actual results before claiming production readiness.

------------------------------------------------------------------------

## Known engineering follow-ups

The underlying competition status notes identify work that remains
important before a production release:

-   Distributed Redis sliding-window chat rate limiting.
-   Concurrency-safe prediction scoring and locking.
-   Complete T20 innings, batter, bowler and chase semantics.
-   Strict LLM JSON validation and circuit-breaker behavior.
-   Database-backed API contract tests.
-   Measured WebSocket load results with 50+ concurrent clients.

The refreshed interface does not by itself complete these backend
requirements. See `COMPETITION_STATUS.md` for the project status record.

------------------------------------------------------------------------

## Scaling considerations

For a high-concurrency deployment, a future architecture could:

1.  Separate WebSocket gateways from API workers.
2.  Use Redis Streams, Pub/Sub or a durable event log for event fan-out.
3.  Partition match-event persistence by match or time.
4.  Apply connection admission control and backpressure.
5.  Cache match snapshots for reconnecting clients.
6.  Enforce AI provider quotas, timeouts and circuit breakers.

These are architectural considerations, not claims of measured
production capacity.

------------------------------------------------------------------------

## Screenshots

All README screenshots are stored locally in
[`docs/screenshots/`](docs/screenshots/). They are included in this
repository so GitHub can render the gallery without external image
hosting.

## Credits

**Project:** Krikbuzz Live --- Broadcast Edition\
**Developer:** Chandu Shree\
**GitHub:** [@Chandushre](https://github.com/Chandushre)

::: {align="center"}
**Built for cricket fans. Built to make every ball count. 🏏**
:::
