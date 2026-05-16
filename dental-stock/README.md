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

---

## Setup

### Prerequisites
- Node.js 18+
- PostgreSQL (running locally)
- pgAdmin4 (optional, for DB inspection)

### 1. Database
Create the database in pgAdmin or psql:
```sql
CREATE DATABASE dental_stock;
```

### 2. Server
```bash
cd server
cp .env.example .env
# Edit .env — fill in your database credentials and secrets
npm install
npm run generate   # generate SQL migration from schema
npm run migrate    # apply migration to database
npm run seed       # seed 20 example products + categories
```

### 3. Client
```bash
cd client
npm install
```

### 4. Run both together (from root)
```bash
cd ..           # back to project root
npm install
npm run dev     # starts server on :3001 and client on :5173
```

Open `http://localhost:5173` — you'll be redirected to `/register`. The first account created becomes admin automatically.

---

## Environment Variables

Located at `server/.env`:

```env
DATABASE_URL=postgresql://youruser@localhost:5432/dental_stock
JWT_SECRET=a_long_random_string_minimum_32_characters
ADMIN_PASSWORD=not_used_anymore   # kept for reference, auth is now per-user
PORT=3001
```

---

## Database Migrations (Drizzle)

Always use Drizzle for schema changes — never edit the database manually.

```bash
cd server

# After changing src/db/schema.ts:
npm run generate   # creates a new file in drizzle/
npm run migrate    # applies it to the database
```

The `drizzle/` folder contains auto-generated SQL files. Commit them — they are the source of truth for your schema history.

---

## Features

- **Inventory management** — add, edit, delete products with category, location, unit, min. threshold
- **Stock adjustments** — use/restock/adjust with optional note, logged with timestamp and user
- **Per-user pinning** — pin products to your dashboard; pins are personal, not shared
- **Low stock alerts** — dashboard highlights products below minimum threshold
- **Export to Excel** — full inventory exported as .xlsx with status column
- **Global search** — search across all products from the dashboard
- **Multi-language** — English and Dutch, preference saved per browser
- **Accounts** — register/login with email + password; first user is admin
- **Admin panel** — promote/demote users, delete accounts
- **Profile page** — edit your info, change password, view personal movement history
- **Pagination** — all tables paginate at 15 rows using TanStack Query
- **Request logging** — every API request logged 3× (received → action → result)

---

## Password Requirements

Minimum 8 characters, must include:
- At least one uppercase letter (A–Z)
- At least one number (0–9)
- At least one special character (!@#$%^&* etc.)