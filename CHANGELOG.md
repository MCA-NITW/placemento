# Changelog

## [3.1.7] - 2027-01-01

### Security

- A password reset OTP is eight random letters and digits instead of six digits, and stops working after five tries. Capital and small letters both
  work.
- The password reset routes give one answer for a wrong, expired, used up or never requested OTP (`400 Incorrect or expired OTP`), and
  `/auth/verify-email` answers before the mail is sent. Neither shows whether an email is registered.
- A password change or reset signs out every session from before it.
- Only an admin can delete or unverify an admin account. Coordinators still manage everyone else.
- Signup accepts exactly one `@student.nitw.ac.in` address; a second address in front of it used to pass.
- The MongoDB in `docker-compose.yml`, which has no password, is published on `127.0.0.1` only.

### Fixed

- OTP mails are sent from the account's own address. nodemailer 11 refuses a sender that is only a name.

### CI

- `ci.yml` and `release.yml` run with a read-only token, and only the job that creates the GitHub Release may write. `release.yml` passes the version
  through environment variables instead of writing it into the shell script.

### Docs

- The department link in the README opens the page that describes the MCA programme; the old address is gone.

## [3.1.6] - 2026-12-29

### Fixed

- Profile: opening `/profile` signed out, or when the profile request fails, shows "Sign in to view your profile" instead of a blank page.
- Profile: a failed company lookup shows the server's error. The Location list used to stay empty with no message.
- Server: every setting in `server/.env` counts now. The file was read after the app had loaded, so `CORS_ORIGIN`, `TRUST_PROXY`, `LOG_LEVEL`,
  `NODE_ENV`, `EMAIL_ID` and `EMAIL_PASSWORD` only worked as real environment variables, and a password reset set up through the file could not send
  its email.

### Security

- Patched one critical, one high and one moderate MongoDB driver advisory: mongoose 9.13.6 (driver 7.9.1), and mongodb-memory-server 12.1.0 (driver
  7.10.1) for the server tests and `pnpm demo`. The demo now runs MongoDB 8.3 and downloads that binary once.
- es-toolkit 1.54.0, parse5 8.1.1 and semver 6.3.2 and 7.8.6, each patched for its own advisory.

### Docs

- `server/README.md` describes the TypeScript server: pnpm, the variables it reads, every route with the roles it accepts, the rate limits, the logs
  and the shape of the answers. It still described the older JavaScript server.
- `CONTRIBUTING.md` and `.github/GITHUB_ACTIONS_SETUP.md` name commands, paths and checks that exist.

## [3.1.5] - 2026-11-26

### Changed

- The Stats page (and recharts) now loads as its own chunk on the first visit to `/stats`. The entry bundle drops from 793.70 KB to 414.49 KB (236.92
  KB to 128.23 KB gzip), so every other page loads about half the JavaScript. `/stats` looks the same while it loads.

## [3.1.4] - 2026-10-24

### Fixed

- Profile: saving after editing Backlogs or Gap no longer fails with `400 Backlogs must be a non-negative integer`. The page now sends both as numbers
  instead of the input's text.
- Profile: a failed save shows the server's error messages instead of a bare "Failed".

## [3.1.3] - 2026-10-24

### Security

- `PUT /users/update/:id` only copies numbers and strings from the request body into the update, so a crafted object can no longer reach the query.
  Any other value keeps the stored field.
- `PUT /users/company/:id` rejects a `companyId` that is not a string with `400 Invalid company ID` before it reaches `Company.findById`.

## [3.1.2] - 2026-10-23

### Docs

- README architecture diagram redrawn with orrery 0.12.0, which draws icons at 64 px instead of 48 px. The spec is unchanged.

## [3.1.1] - 2026-10-21

### Docs

- README architecture diagram is now a picture drawn with orrery from `docs/diagrams/architecture.yaml`, in dark and light versions, replacing the
  Mermaid flowchart. It also corrects the old flowchart, which sent the `/auth` routes through the JWT check; signup, login and the OTP endpoints are
  public. The per-route rate limits and the 10 kb JSON cap moved into the text under the picture.

## [3.1.0] - 2026-10-18

### Added

- `pnpm demo`: runs the API on an in-memory MongoDB replica set seeded with a fake batch (60 students, 20 companies, 6 interview experiences) plus the
  Vite client. Demo logins for each role, password `Demo@1234`. No Atlas, Docker, Gmail or `.env` needed.
- `pnpm seed`: loads the same deterministic demo dataset into `DB_CONNECTION_STRING`. Refuses to touch a database that already has users unless
  `--reset` is passed.
- `docker-compose.yml`: local MongoDB as a single-node replica set (needed for the placement transaction), initiated by its healthcheck.
- README screenshots (desktop and 390 px phone) captured from `pnpm demo`, a data-model diagram, and setup docs for the demo, Docker and seed paths.
- `TRUST_PROXY` env var so rate limits key on the client IP behind a reverse proxy.
- Server tests for the demo data (logins work, placements match company selections and cutoffs) and for account-enumeration resistance: 35 to 44.

### Security

- App-wide rate limiter (300 requests per 5 minutes per IP) mounted before routing and `authenticateUser`, so the per-request user lookup and the read
  and stats routes are throttled too.
- Login returns one `401 Invalid email or password` for an unknown email and a wrong password, with the same bcrypt cost on both paths. "Account not
  verified" is only shown after the password matches.
- `/auth/verify-email` answers the same for registered and unknown emails; `/auth/verify-otp` and `/auth/reset-password` no longer return
  `404 User not found` before the OTP is checked.
- CR and LF are stripped from user-supplied values (emails, names, company names) before they are logged, which blocks forged log lines.

## [3.0.3] - 2026-10-18

### Fixed

- Forgot-password flow: `/auth/verify-otp` no longer deletes the OTP, so the follow-up `/auth/reset-password` call succeeds instead of always
  returning "No OTP generated".
- `PUT /users/company/:id` returns 404 for a well-formed but unknown company id instead of marking the student placed with "Not Placed" data.
- Client dev server: removed the unused API proxy, which hijacked the `/stats` and `/companies` routes on refresh or direct visit.
- Navbar no longer overflows on phones when signed in (8 icons); the icon row scrolls sideways inside the bar.
- Client now typechecks (`tsc --noEmit`): added `vite-env.d.ts` and loosened the `CompanyForm` action type.
- Replaced the deprecated Mongoose `new: true` option with `returnDocument: 'after'`.
- `release.yml` verifies and packages `client/build` (Vite's configured `outDir`) instead of the non-existent `client/dist`.

### Security

- Students can only update their own placement location (`PUT /users/companyLocation/:id`).
- Only the experience owner or staff can delete comments on an experience.
- `release.yml` passes `release_notes` through an environment variable instead of interpolating it into the shell script.
- Dependency refresh to latest stable; `pnpm audit` goes from 11 advisories (2 critical, 3 high) to 0, including nodemailer 10.1.2, express 5.3.0,
  mongoose 9.11.2 and patched transitive proxy-addr, shell-quote, ip-address, moment and source-map-js.

### CI

- Client tests are a required step again (the jsdom/undici `continue-on-error` workaround is no longer needed).

### Docs

- README rewritten to match the code: pnpm, React 19, Vite, Recharts, real env var names and scripts, architecture diagram, tech decisions and test
  coverage.

## [3.0.2] - 2026-09-03

### Security

- Bump transitive qs to 6.16.0 (alerts #172, #173: array-limit bypass, isBuffer DoS).

## [3.0.1] - 2026-09-03

- Security: bump transitive dependencies via pnpm overrides to resolve all 10 open Dependabot alerts
  - nanoid 3.3.16 -> 3.3.18 (GHSA alert #171, high)
  - postcss 8.5.22 -> 8.5.26 (alert #170, medium)
  - ip-address 10.2.0 -> 10.7.0 (alerts #161, #162, #168)
  - undici 7.28.0 -> 7.29.0 (alerts #163-#167), kept on 7.x for jsdom compatibility

## [3.0.0] - 2026-02-28

- Full-stack rewrite: pnpm monorepo with React 19 + TypeScript frontend, Express backend
- CI/CD infrastructure with GitHub Actions
- Configure Renovate for dependency management

## [2.0.0] - 2025-08-02

- Revamp Home Page with live stats, interactive elements, and enhanced UI
- Add comprehensive GitHub Actions workflows and security audits
- Refactor CSS to utility classes for maintainability
- Add reusable components: buttons, form fields, loading indicators, data tables
- Implement ExperienceForm component
- Add PropTypes validation across all components
- Add animation utilities and styles

## [1.0.0] - 2024-01-08

- Initial placement management system for MCA NIT Warangal
- Authentication with JWT (token expiration, login/signup forms)
- Company and student CRUD with controllers and routes
- Profile management with role-based navbar
- Express backend with logging and default model values
