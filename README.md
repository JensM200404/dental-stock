# DentalStock

Dental clinic inventory management system.

## Stack
- **Frontend**: React + TypeScript + Vite + Tailwind CSS
- **Backend**: Node.js + Express + TypeScript
- **Database**: PostgreSQL + Drizzle ORM

## Setup

### 1. Database
Create a PostgreSQL database called `dental_stock`:
```sql
CREATE DATABASE dental_stock;
```

### 2. Server
```bash
cd server
cp .env.example .env
# Edit .env with your DB credentials and secrets
npm install
npm run generate   # generate Drizzle migrations
npm run migrate    # run migrations
npm run dev
```

### 3. Client
```bash
cd client
npm install
npm run dev
```

### 4. Or run both together (from root)
```bash
npm install
npm run dev
```

App runs at: http://localhost:5173  
API runs at: http://localhost:3001

## Default login
Password is set via `ADMIN_PASSWORD` in `server/.env`
