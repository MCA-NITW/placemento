# CLAUDE.md

> Stacks on the workspace root `CLAUDE.md`, which loads by itself. Only what the code does not show.

Placement management portal for MCA students at NIT Warangal (MCA-NITW org repo): student profiles, company tracking, placement stats and interview
experiences. Public. Nothing in this repo deploys it. The repo homepage, placemento.onrender.com, serves an older server-rendered build, not this code
(checked 2026-12-29: no `/health`, `/` redirects to `/login`).

## Run and check

```
pnpm install
pnpm dev                 # server on :5000, client on :3000
pnpm demo                # in-memory MongoDB with fake data, plus client; logins in server/src/seed/demoData.ts
docker compose up -d     # local MongoDB replica set (transactions need one) on :27017; MONGO_PORT changes it
pnpm seed                # demo data into DB_CONNECTION_STRING; refuses if users exist
pnpm test                # server, then client; the server tests download a mongod binary the first time
pnpm format              # CI runs a Prettier check
pnpm --filter client exec tsc --noEmit -p .
pnpm --filter server build
```

CI on a PR typechecks neither package (`vite build` and Vitest skip it), so run the last two after type changes.

## Not visible in the code

- `release.yml` builds a GitHub Release from a `v*.*.*` tag or a manual run. None has been published yet (checked 2026-12-29).
- CI calls reusable workflows in `MCA-NITW/.github` and sets its test values inline in `ci.yml`; no workflow reads `.env.ci`.
- Server variables: `DB_CONNECTION_STRING`, `JWT_SECRET` and `JWT_SALT_ROUNDS` are required at startup; also `LOCAL_DB_CONNECTION_STRING` (fallback),
  `EMAIL_ID`, `EMAIL_PASSWORD`, `CORS_ORIGIN`, `TRUST_PROXY`. Client: `VITE_API_BASE_URL`.
- `docs/diagrams/*.svg` are rendered by orrery from the `.yaml` beside them. `docs/screenshots/` come from `pnpm demo` (fake data only): recapture
  them when the demo data or the UI changes.

## Gotchas

- `pnpm seed --reset` deletes every user, company, experience and OTP in `DB_CONNECTION_STRING` before seeding. Never run it against a real batch.
- Do not add a Vite dev proxy for API paths: `/stats` and `/companies` are also client routes, and a proxy breaks refreshing them.
- Set `TRUST_PROXY` behind a reverse proxy, or all clients share one rate-limit bucket.
- `pnpm-workspace.yaml` holds the security `overrides` and `allowBuilds`. Keep both.
- pnpm enforces a minimum release age, so a Renovate PR merged the day its dependency was published fails `pnpm install --frozen-lockfile`
  (`ERR_PNPM_MINIMUM_RELEASE_AGE_VIOLATION`). Re-run CI a day later.

## Rules here

- Auth answers must not reveal whether an email is registered: login returns `401 Invalid email or password` for an unknown email and a wrong password
  alike. Keep new auth responses uniform, and pass user-supplied values through `sanitizeForLog()` before logging them.
