# LeadDesk Mini

A small lead-capture product: a public landing page with a validated intake
form, and a session-authenticated admin dashboard to triage and track leads.

Built for the Digital Heroes Full Stack Development internship task
(Task A + Task B).

## What's inside

- **Public landing page** (`/`) — lead form with client-side *and*
  server-side validation.
- **Admin dashboard** (`/admin`) — search, status filter, and a per-row
  status toggle (New / Contacted / Closed), behind real login.
- **Real auth** — bcrypt-hashed passwords, server-side sessions, no
  hardcoded credential check.
- **Tests** — validation logic and data-layer behavior (happy path + edge
  cases).

## Quick start

Requires Node.js 18+.

```bash
npm install
cp .env.example .env
# edit .env — at minimum set ADMIN_PASSWORD and SESSION_SECRET
npm start
```

Open:

- `http://localhost:3000` — public intake form
- `http://localhost:3000/admin` — admin dashboard (redirects to login)

If you skip setting `ADMIN_PASSWORD`, the server generates one on first run
and prints it once to the console — check the terminal output for
`[leaddesk] password: ...`.

### Run the tests

```bash
npm test
```

Covers the validation module (happy path, invalid email, short message,
invalid budget range, whitespace trimming, fully-empty submission) and the
data layer (status persists across reads, invalid status is rejected, search
matches name/email/message).

## API contract

### `POST /api/leads`

Creates a lead. Accepts either a browser form submit
(`application/x-www-form-urlencoded`, redirects back to `/` with a success
banner or inline errors) or a JSON request (returns JSON, useful for testing
or a future separate frontend).

**Request body**

| field         | type   | rules                                  |
|---------------|--------|-----------------------------------------|
| `name`        | string | 2–100 chars                             |
| `email`       | string | must match a basic email pattern        |
| `budgetRange` | string | one of `<$1k`, `$1k-$5k`, `$5k-$15k`, `$15k+` |
| `message`     | string | 10–2000 chars                           |

**Responses**

- `201` — `{ ok: true, lead: { id, name, email, budgetRange, message, status: "New", createdAt } }`
- `400` — `{ ok: false, errors: { field: "message", ... } }` (only the fields that failed are present)

### `GET /admin?q=&status=` *(requires login)*

Renders the dashboard. `q` searches name/email/message (case-insensitive
substring match); `status` filters to `New`, `Contacted`, or `Closed`.

### `POST /admin/leads/:id/status` *(requires login)*

Body: `status` (one of the three valid statuses). Updates the lead and
redirects back to the dashboard, preserving the current search/filter via
hidden fields.

### Auth routes

`GET /admin/login`, `POST /admin/login` (username + password), and
`POST /admin/logout`.

## Data model

Leads:

```
{ id, name, email, budgetRange, message, status, createdAt }
```

Admins:

```
{ id, username, passwordHash }
```

**Assumption I made and want to flag:** the task lists Postgres / MySQL /
MongoDB / SQLite / Supabase / Firebase as database options. I initially
reached for SQLite (`better-sqlite3`), but this sandbox's network egress
blocks the native-module download it needs at install time, and there's no
reachable hosted database from here either. Rather than block on that, I
built the data layer (`db.js`) as a thin, swappable module — every route
only calls `db.createLead`, `db.listLeads`, `db.updateLeadStatus`, etc., and
never touches storage directly. Right now those functions read/write a
single JSON file (`data/db.json`) with atomic writes (write-to-temp-then-
rename, so a crash mid-write can't corrupt it). Swapping in real Postgres
(e.g. via Supabase, which was on the approved list) means rewriting the
inside of `db.js` only — no route or view changes required. I'd make that
swap before this touched real production traffic; a flat file has no
concurrent-write safety and won't survive a serverless platform's ephemeral
filesystem.

## Auth approach

- Passwords are hashed with `bcryptjs` (cost factor 10) — never stored or
  compared in plaintext.
- Sessions use `express-session` with an httpOnly, `sameSite: lax` cookie.
  `secure` is enabled automatically when `NODE_ENV=production`, which
  requires the app to actually be served over HTTPS (see deployment notes).
- `req.session.regenerate()` is called on login to rotate the session ID and
  avoid session-fixation.
- The admin dashboard and status-toggle route are both behind a
  `requireAuth` middleware that checks for a valid session — there is no
  client-side-only gate.
- The initial admin account is seeded from `ADMIN_USERNAME` /
  `ADMIN_PASSWORD` env vars on first boot (or a random generated password if
  you don't set one) — never a hardcoded string in the source.

## Deploying

This app is stateless except for `data/db.json`, so it needs a host with a
**persistent filesystem** (Render, Railway, Fly.io, a small VPS). It will run
on a serverless platform (Vercel, Netlify Functions) but the JSON file won't
persist between invocations there — swap `db.js` for a hosted Postgres
client first if you deploy to one of those.

1. Set `SESSION_SECRET`, `ADMIN_USERNAME`, `ADMIN_PASSWORD`, and
   `NODE_ENV=production` in your host's environment variables.
2. Make sure the platform serves the app over HTTPS (required for secure
   cookies once `NODE_ENV=production`).
3. `npm install && npm start`.
4. Confirm `/admin` redirects to login from a fresh, logged-out browser, and
   that a wrong password is rejected.

## Design decisions worth calling out

1. **JSON-file storage behind a swappable module** — explained above. The
   goal was to keep every consumer of the data layer ignorant of the
   storage format so the real-database swap is contained to one file.
2. **Server-rendered pages (EJS) over a separate SPA** — the brief needs a
   form, validation feedback, and a searchable/filterable table, not a rich
   client app. Server rendering means validation errors and the admin table
   both work correctly even with JavaScript disabled; the client-side
   validation in `public/landing.js` is a progressive enhancement on top,
   not the only line of defense.
3. **Session auth over JWTs in a cookie** — for a same-origin app with no
   separate API consumer, server-side sessions are simpler to reason about
   and revoke (log out actually invalidates the session server-side, rather
   than waiting out a token's expiry).

## What I'd do with another day

- Swap the JSON file for Postgres and add a migration.
- Rate-limit `/api/leads` and `/admin/login` to blunt spam/brute-force.
- Add pagination to the admin table once lead volume grows past a page.
- Add CSRF tokens to the state-changing admin forms (currently relying on
  `sameSite: lax` cookies, which blocks most cross-site POSTs but isn't a
  substitute for a dedicated token).
