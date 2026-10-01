# DentalStock

A dental clinic inventory management system built with React, Node.js, PostgreSQL, and Drizzle ORM.

---

## Stack

| Layer | Technology |
|---|---|
| Frontend | React + TypeScript + Vite |
| Styling | Tailwind CSS |
| Data fetching | TanStack Query |
| Backend | Node.js + Express + TypeScript |
| Database | PostgreSQL |
| ORM | Drizzle ORM |
| Auth | JWT + bcrypt + HttpOnly cookies |
| Email | Resend |
| Containerization | Docker + Docker Compose |

---

## Project Structure

```
dental-stock/
├── client/                        # React frontend (Vite, port 5173)
│   └── src/
│       ├── api.ts                 # All API calls (axios, withCredentials)
│       ├── location.ts            # Location helpers: names per language, grouping, search
│       ├── hooks.ts               # useCountUp, useLocationTree
│       ├── AuthContext.tsx        # Auth state (login, logout)
│       ├── App.tsx                # Routes + providers
│       ├── main.tsx               # Entry point, TanStack Query setup
│       ├── components/
│       │   ├── Layout.tsx         # Sidebar + navigation
│       │   ├── Pagination.tsx     # Shared pagination component
│       │   ├── ProductModal.tsx   # Add/edit product form
│       │   ├── AdjustModal.tsx    # Stock adjustment form
│       │   ├── LocationPicker.tsx # Area → spot picker in the product form
│       │   ├── LocationTag.tsx    # "Area › Spot" chip / hero
│       │   ├── StockBadge.tsx     # ok / low / out badge
│       │   ├── StockCharts.tsx    # Status ring + per-area status bars
│       │   ├── ConfirmDialog.tsx  # Confirmation modal
│       │   ├── PasswordInput.tsx  # Password field with show/hide toggle
│       │   └── Toast.tsx          # Toast notification system
│       ├── pages/
│       │   ├── DashboardPage.tsx
│       │   ├── InventoryPage.tsx
│       │   ├── ProductDetailPage.tsx
│       │   ├── ProfilePage.tsx
│       │   ├── LoginPage.tsx
│       │   ├── AdminUsersPage.tsx
│       │   └── LocationsPage.tsx  # Admin: manage storage locations (EN + NL)
│       └── i18n/
│           ├── translations.ts    # All EN/NL strings
│           └── LangContext.tsx    # Language state + hook
│
├── server/                        # Express backend (port 3001)
│   ├── drizzle/                   # Auto-generated migration files (commit these)
│   ├── src/
│   │   ├── index.ts               # Server entry, middleware, route registration
│   │   ├── logger.ts              # Colored terminal logger
│   │   ├── email.ts               # Resend email service (EN + NL)
│   │   ├── seed.ts                # Database seeder (locations + 20 demo products)
│   │   ├── locationNames.ts       # Joins + flattens location names onto product rows
│   │   ├── db/
│   │   │   ├── schema.ts          # Drizzle table definitions
│   │   │   └── index.ts           # DB connection
│   │   ├── middleware/
│   │   │   ├── auth.ts            # JWT cookie validation, role checking
│   │   │   └── requestLogger.ts   # Logs each request on arrival and completion
│   │   └── routes/
│   │       ├── auth.ts            # Login, logout, profile, password change
│   │       ├── products.ts        # CRUD + stock adjust + pin
│   │       ├── categories.ts      # Category management
│   │       ├── movements.ts       # Personal movement history
│   │       ├── locations.ts       # Storage locations (areas/spots, EN + NL)
│   │       └── admin.ts           # User management (admin only)
│   ├── drizzle.config.ts
│   └── .env.example
│
├── docs/
│   └── LOCATIONS.md               # How storage locations work (read before touching them)
├── Dockerfile.server
├── Dockerfile.client
├── nginx-client.conf
├── docker-compose.yaml
├── .gitignore
└── .env.example
```

---

## Local Development Setup

### Prerequisites
- Node.js 18+
- PostgreSQL running locally
- pgAdmin4 (optional)

### 1. Database
```sql
CREATE DATABASE dental_stock;
```

### 2. Server
```bash
cd server
cp .env.example .env
# Fill in DATABASE_URL, JWT_SECRET, RESEND_API_KEY, EMAIL_FROM
npm install
npm run generate   # generate migration from schema
npm run migrate    # apply to database
npm run seed       # optional: seed 20 demo products
```

### 3. Client
```bash
cd client
npm install
```

### 4. Run both
```bash
cd ..
npm install
npm run dev        # server on :3001, client on :5173
```

Open `http://localhost:5173`. The first user account must be created by running the seed or by temporarily adding a user directly via psql/pgAdmin.

---

## Docker Setup

```
internet ──https:443──▶ caddy ──/api/*──▶ server:3001   (not published)
         (http:80 → redirect)  └─ else ─▶ client:80      (not published)
                                          db:5432        (not published)
```

[Caddy](https://caddyserver.com) is the only public container: it terminates HTTPS, redirects HTTP, adds the security headers and routes `/api` to the server — see [`Caddyfile`](dental-stock/Caddyfile). The app and API share one origin, so the login cookie is `Secure; SameSite=Strict` and no CORS is involved.

```bash
cp .env.example .env
# Fill in all values (DOMAIN=localhost for a local run)
docker compose up --build -d

# First time only (migrations run automatically when the server starts)
docker compose exec server npm run seed   # optional demo data
```

With `DOMAIN=localhost` the app is on `https://localhost`; Caddy uses its own local certificate, so the browser warns once.

### Going live on your domain
1. Point the domain's DNS **A record** (and AAAA for IPv6) at the server's public IP
2. Open ports **80** and **443** in the server's firewall (Let's Encrypt needs port 80 to verify the domain)
3. Set `DOMAIN=voorraad.yourpractice.be` in `.env`
4. `docker compose up -d` — Caddy requests and renews a Let's Encrypt certificate automatically

Keep the `caddy_data` volume: it holds the certificates. Deleting it makes Caddy request new ones, and Let's Encrypt rate-limits repeated requests.

### Updating after code changes
```bash
git pull
docker compose up --build -d   # migrations run on server start
```

### Security headers (set by Caddy)
| Header | Effect |
|---|---|
| `Strict-Transport-Security` | Browser uses HTTPS only (sent for real domains, not `localhost`) |
| `Content-Security-Policy` | Scripts only from the app itself; styles/fonts also from Google Fonts; no framing, no plugins |
| `X-Frame-Options: DENY` | Can't be embedded in another site (clickjacking) |
| `X-Content-Type-Options: nosniff` | No MIME-type guessing |
| `Referrer-Policy`, `Permissions-Policy` | Minimal referrer; camera, microphone, location, payment off |

If you add a new external resource (another font host, an analytics script, an image CDN), add its host to the CSP in the `Caddyfile` or the browser will block it.

---

## Environment Variables

### Root `.env` — Docker
```env
DOMAIN=localhost                 # your real domain once you have it
DB_USER=dental
DB_PASSWORD=your_strong_password
JWT_SECRET=minimum_32_character_random_string
RESEND_API_KEY=re_xxxxxxxxxx     # optional: without it, welcome emails are skipped
EMAIL_FROM=noreply@yourdomain.com
```
`CLIENT_URL`, `VITE_API_URL` and `TRUST_PROXY` are derived/set in `docker-compose.yaml`; you no longer need them in `.env`.

### `server/.env` — local dev
```env
DATABASE_URL=postgresql://youruser@localhost:5432/dental_stock
JWT_SECRET=minimum_32_character_random_string
PORT=3001
RESEND_API_KEY=re_xxxxxxxxxx
EMAIL_FROM=noreply@yourdomain.com
```

---

## Database Migrations

Always use Drizzle — never edit the database manually.

```bash
cd server
npm run generate   # creates a new file in drizzle/
npm run migrate    # applies it to the database
```

Commit the `drizzle/` folder — it is the source of truth for schema history.

> **Upgrading an existing database to storage locations:** migrations `0002` + `0003` convert the old free-text `location` column into the `locations` table and drop the text column. Take a backup first, run `npm run migrate`, then translate the new locations on the **Locations** page. Details and rollback: [`docs/LOCATIONS.md`](dental-stock/docs/LOCATIONS.md#5-migration-from-the-old-text-column).

---

## Security

### Authentication
- JWT tokens stored as **HttpOnly cookies** — not accessible by JavaScript, protected against XSS
- Cookies are `SameSite=Strict` (app and API share one origin) for CSRF protection
- Cookies are `Secure` in production (HTTPS only)
- Tokens expire after 7 days, but can be **revoked** before that: each token carries the user's `token_version`, which the server checks (with the user's current role) on every request
  - **Logout** bumps the version → signs the user out on **all** devices
  - **Password change** bumps it → signs out every other device; the current one gets a fresh token
  - A **deleted** user is locked out immediately; a **role change** applies on the next request
- Request logs redact any body field whose name contains `pass`, `token` or `secret`

### Passwords
- Hashed with **bcrypt** (cost factor 12)
- Minimum 8 characters, must include uppercase, number, and special character
- Cannot reuse current password
- Password hash never returned in any API response
- Never sent by email: new users choose their own via a one-time invite link (see [Authentication & Accounts](#authentication--accounts))

### Input validation
- Every route validates its input before touching the database (`server/src/validation.ts`): types, required fields, whole numbers within range (quantities 0–1,000,000), text lengths matching the column sizes, valid email addresses, and that referenced categories/locations exist. Bad input gets a `400` with a clear message instead of a `500` or bad data
- `:id` route parameters must be positive integers (`router.param("id", validateIdParam)`)
- Malformed JSON gets a JSON `400`; unexpected errors a generic JSON `500` (never Express's HTML error page with a stack trace)
- The client checks the same limits up front so users see translated messages

### Timestamps
All timestamp columns are `timestamptz`, so stored moments don't depend on the database server's time zone (migration `0008` converted the old `timestamp` columns).

### Rate limiting
- Login endpoint limited to **10 attempts per IP per 15 minutes**
- Returns HTTP 429 with a translated error message when exceeded
- Blocks all login attempts from that IP (including correct passwords) until the window resets
- Rate limiter is registered after CORS middleware so 429 responses reach the browser correctly

### HTTP headers
- **Helmet** sets secure response headers on every request:
  - `X-Frame-Options: DENY` — prevents clickjacking via iframes
  - `X-Content-Type-Options: nosniff` — prevents MIME-type sniffing
  - `Strict-Transport-Security` — enforces HTTPS once enabled
  - `Content-Security-Policy` — controls allowed resource origins
  - And ~10 more headers automatically

### Access control
- All API routes (except login) require a valid JWT cookie
- Admin routes additionally require the user's **current** role (read from the database) to be `admin`
- Only admins can delete products (that also deletes their stock history) and manage users and storage locations
- Changing a product's quantity through the edit form is recorded as an *adjustment* stock movement, so stock never changes without a trace
- No public registration — only admins can create accounts
- CORS locked to `CLIENT_URL` environment variable

### Deployment
- HTTPS, HTTP→HTTPS redirect and security headers via Caddy (see [Docker Setup](#docker-setup)); only ports 80/443 are public
- Express runs with `trust proxy` (`TRUST_PROXY=1`) behind Caddy so rate limiting sees real client IPs; leave it unset when the server is reached directly

### What to add before a public-facing deployment
- Consider moving user display data out of localStorage into a `/me` call on app load

---

## Pagination

Page size is 15 rows. To change it, update two places that must match:

- **Frontend** — `client/src/api.ts`: `list: (page = 1, limit = 15)`
- **Backend** — `server/src/routes/products.ts`, `movements.ts`, `admin.ts`: `const limit = 15`

---

## Units

Product units (`pcs`, `boxes`, `packs`, `bottles`, `tubes`, `rolls`, `pairs`, `sets`) are stored as fixed keys in the `product_unit` Postgres enum, so the database rejects anything else. The UI translates them with singular/plural forms (EN: *1 box / 3 boxes*, NL: *1 doos / 3 dozen*).

To add a unit:
1. **Server** — add it to `productUnitEnum` in `server/src/db/schema.ts`, then `npm run generate` and `npm run migrate`
2. **Client** — add it to `UNITS` in `client/src/units.ts` (must match the enum exactly)
3. **Client** — add `[singular, plural]` labels under `units` for **both** languages in `client/src/i18n/translations.ts`

Migration `0004` converted the old free-text column: values are lower-cased and trimmed; anything unrecognised becomes `pcs` with the original noted in the product's notes (`(unit was: …)`).

---

## Authentication & Accounts

- No public registration — only admins can create accounts via the Users page
- **Invites instead of passwords:** the admin enters name + email only. The user gets an email (in the admin's current UI language) with a link to `/set-password`, chooses their own password there and is logged in. No password is ever emailed, and admins never know anyone's password
- Invite links are 256-bit random tokens, stored only as a SHA-256 hash (`password_tokens` table), valid for **48 hours** and **once**. Sending a new invite invalidates the previous link
- Until the invite is accepted the account shows *Invite pending* on the Users page and can't log in; admins can **resend** the invite from there
- If the email can't be sent (no `RESEND_API_KEY`, or Resend refuses it), the admin is shown the link once to pass on personally
- The very first admin is created with `npx tsx src/create-admin.ts <email> <password>` (in `server/`)
- JWT tokens expire after 7 days and are stored in HttpOnly cookies
- Code: `server/src/passwordTokens.ts` (tokens), `routes/admin.ts` (create/resend), `routes/auth.ts` (`GET /auth/invite/:token`, `POST /auth/set-password`), `client/src/pages/SetPasswordPage.tsx`. The `purpose` column already allows `reset`, for a future "forgot password" flow

---

## Features

- **Location-first UI** — the app is built around *where* things are: search shows the cabinet/shelf first, inventory groups by location, product pages lead with the location and what else is stored there
- **Storage locations** — areas (cabinets, fridge, rooms) and spots (shelves, drawers) in their own table, named in English **and** Dutch; managed by admins on the Locations page. See [`docs/LOCATIONS.md`](dental-stock/docs/LOCATIONS.md)
- **Inventory management** — add, edit, delete products with category, location, unit, min. threshold
- **Stock adjustments** — use/restock/adjust with note, logged with timestamp and user name
- **Per-user pinning** — each user pins their own products; pins are not shared between users
- **Low stock alerts** — dashboard highlights items below minimum threshold
- **Stock status charts** — donut chart (ok / low / out) and per-storage-area status bars on the Find page
- **Export to Excel** — full inventory as `.xlsx` with translated headers
- **Global search** — instant search by product, category or location (in either language) from the Find page
- **Multi-language** — English and Dutch; preference saved per browser; emails sent in user's language
- **Admin panel** — create/delete users, promote/demote to admin
- **Profile page** — edit name/phone, change password, personal movement history
- **Password visibility toggle** — show/hide button on all password fields
- **Toast notifications** — success/error feedback for all actions, fully translated
- **Confirm dialogs** — styled confirmation modals for all destructive actions
- **Pagination** — all tables paginate at 15 rows using TanStack Query
- **Request logging** — every API request logged on arrival and on completion
- **Docker support** — single command to run everything

---

## Password Requirements

- Minimum 8 characters
- At least one uppercase letter (A–Z)
- At least one number (0–9)
- At least one special character (!@#$%^&* etc.)
- Must differ from the current password.
