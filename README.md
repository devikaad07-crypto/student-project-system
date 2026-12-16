# ProjectHub — Student Project Management System

ProjectHub is a full-stack academic project management platform built with **React, TypeScript, Vite, Tailwind CSS, Express.js, and Supabase (PostgreSQL, Auth, Storage)**.

## Architecture & Directory Layout

- `src/` — React + TypeScript frontend (`pages/`, `layouts/`, `components/`, `context/`, `services/`, `types/`, `utils/`)
- `server/src/` — Express REST API (`config/`, `middleware/`, `routes/`, `services/`, `utils/`, `types/`, `app.ts`)
- `server.ts` — Unified Node/Express entry point serving `/api/*` and Vite in development (or `dist/` in production) on port `3000`
- `supabase/migrations/` — Sequential PostgreSQL schema, Row Level Security (RLS), and Storage bucket policies

## Setup & Local Development

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Supabase Database & Storage
Open your Supabase project's **SQL Editor** and run the scripts in `supabase/migrations/` in exact order:
1. `supabase/migrations/001_initial_schema.sql`
2. `supabase/migrations/002_rls_policies.sql`
3. `supabase/migrations/003_storage_policies.sql`

See `supabase/README.md` for details and admin account bootstrapping.

### 3. Configure Environment Variables
Copy `.env.example` to `.env` and fill in your Supabase credentials:

- **Server-only variables** (keep secret, never expose to browser):
  - `SUPABASE_URL`
  - `SUPABASE_ANON_KEY`
  - `SUPABASE_SERVICE_ROLE_KEY`
  - `PORT=3000`
  - `CLIENT_URL=http://localhost:3000`
  - `NODE_ENV=development`
- **Client-side variables** (safe public Supabase anon key for browser auth):
  - `VITE_SUPABASE_URL`
  - `VITE_SUPABASE_ANON_KEY`

### 4. Run Development Server
```bash
npm run dev
```
Open `http://localhost:3000` in your browser.

### 5. Build for Production
```bash
npm run build
NODE_ENV=production npm start
```
