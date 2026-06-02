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
| Auth | JWT + bcrypt |
| Email | Resend |
| Containerization | Docker + Docker Compose |

---

## Project Structure

```
dental-stock/
├── client/                        # React frontend (Vite, port 5173)
│   └── src/
│       ├── api.ts                 # All API calls (axios)
│       ├── AuthContext.tsx        # Auth state (login, logout)
│       ├── App.tsx                # Routes + providers
│       ├── main.tsx               # Entry point, TanStack Query setup
│       ├── components/
│       │   ├── Layout.tsx         # Sidebar + navigation
│       │   ├── Pagination.tsx     # Shared pagination component
│       │   ├── ProductModal.tsx   # Add/edit product form
│       │   ├── AdjustModal.tsx    # Stock adjustment form
│       │   ├── ConfirmDialog.tsx  # Confirmation modal (replaces window.confirm)
│       │   └── Toast.tsx          # Toast notification system
│       ├── pages/
│       │   ├── DashboardPage.tsx
│       │   ├── InventoryPage.tsx
│       │   ├── ProductDetailPage.tsx
│       │   ├── ProfilePage.tsx
│       │   ├── LoginPage.tsx
│       │   └── AdminUsersPage.tsx
│       └── i18n/
│           ├── translations.ts    # All EN/NL strings
│           └── LangContext.tsx    # Language state + hook
│
├── server/                        # Express backend (port 3001)
│   ├── drizzle/                   # Auto-generated migration files (commit these)
│   ├── src/
│   │   ├── index.ts               # Server entry, route registration
│   │   ├── logger.ts              # Colored terminal logger
│   │   ├── email.ts               # Resend email service (EN + NL)
│   │   ├── seed.ts                # Database seeder (20 demo products)
│   │   ├── db/
│   │   │   ├── schema.ts          # Drizzle table definitions
│   │   │   └── index.ts           # DB connection
│   │   ├── middleware/
│   │   │   ├── auth.ts            # JWT validation, role checking
│   │   │   └── requestLogger.ts   # Logs every request 3 times
│   │   └── routes/
│   │       ├── auth.ts            # Login, profile, password change
│   │       ├── products.ts        # CRUD + stock adjust + pin
│   │       ├── categories.ts      # Category management
│   │       ├── movements.ts       # Personal movement history
│   │       └── admin.ts           # User management (admin only)
│   ├── drizzle.config.ts
│   └── .env.example
│
├── Dockerfile.server
├── Dockerfile.client
├── nginx-client.conf              # Nginx config for serving the React SPA
├── docker-compose.yaml
└── .env.example                   # Root env template (used by Docker)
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

Open `http://localhost:5173` and log in. The first registered account is admin — create it directly in the database or temporarily re-enable `/register` in `auth.ts` and `App.tsx`.

---

## Docker Setup

```bash
cp .env.example .env
# Fill in all values in .env
docker compose up --build -d

# Run migrations (first time only)
docker compose exec server npm run migrate

# Seed demo data (optional)
docker compose exec server npm run seed
```

App runs on `http://localhost`, API on `http://localhost:3001`.

### Updating after code changes
```bash
git pull
docker compose up --build -d
# If schema changed:
docker compose exec server npm run migrate
```

---

## Environment Variables

### Root `.env` — used by Docker
```env
DB_USER=dental
DB_PASSWORD=your_strong_password
JWT_SECRET=minimum_32_character_random_string
CLIENT_URL=http://localhost
VITE_API_URL=http://localhost:3001/api
RESEND_API_KEY=re_xxxxxxxxxx
EMAIL_FROM=noreply@yourdomain.com
```

### `server/.env` — used for local development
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

---

## Pagination

Page size is 15 rows. To change it, update in two places that must match:

- **Frontend** — `client/src/api.ts`: `list: (page = 1, limit = 15)`
- **Backend** — `server/src/routes/products.ts`, `movements.ts`, `admin.ts`: `const limit = 15`

---

## Authentication & Accounts

- No public registration — only admins can create accounts via the Users page
- First-ever account must be created directly (see setup note above)
- Admin creates accounts with a temporary password; user changes it on their profile
- Welcome email sent in the admin's current UI language (EN or NL)
- JWT tokens expire after 7 days
- Passwords require: 8+ characters, 1 uppercase, 1 number, 1 special character
- Cannot change password to the same password

---

## Features

- **Inventory management** — add, edit, delete products with category, location, unit, min. threshold
- **Stock adjustments** — use/restock/adjust with note, logged with timestamp and user name
- **Per-user pinning** — each user pins their own products; pins are not shared
- **Low stock alerts** — dashboard highlights items below minimum threshold with pagination
- **Stock status chart** — donut chart on dashboard showing ok/low/out-of-stock breakdown
- **Export to Excel** — full inventory as `.xlsx` with translated headers
- **Global search** — instant search across all products from the dashboard
- **Multi-language** — English and Dutch; preference saved per browser; emails sent in user's language
- **Admin panel** — create/delete users, promote/demote to admin
- **Profile page** — edit name/phone, change password, personal movement history
- **Toast notifications** — success/error feedback for all actions, fully translated
- **Confirm dialogs** — styled confirmation modals for destructive actions
- **Pagination** — all tables paginate at 15 rows using TanStack Query
- **Request logging** — every API request logged 3× (received → action → result)
- **Docker support** — single `docker compose up --build -d` to run everything

---

## Password Requirements

Minimum 8 characters, must include:
- At least one uppercase letter (A–Z)
- At least one number (0–9)
- At least one special character (!@#$%^&* etc.)
- Must differ from the current password
