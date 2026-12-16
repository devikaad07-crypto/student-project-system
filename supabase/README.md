# Supabase Database Setup Guide

Follow these steps in order in your Supabase project dashboard (**SQL Editor**):

## 1. Run SQL Migrations
Execute each file in `supabase/migrations/` sequentially:

1. **`001_initial_schema.sql`** — Creates all 8 tables (`profiles`, `teams`, `team_members`, `projects`, `tasks`, `documents`, `feedback`, `notifications`), foreign keys, indexes, `updated_at` triggers, and the `handle_new_user()` auth signup trigger.
2. **`002_rls_policies.sql`** — Enables Row Level Security on all tables, defines `SECURITY DEFINER` authorization helpers, blocks non-admin privilege escalation on `profiles`, and enforces strict student/faculty/admin isolation.
3. **`003_storage_policies.sql`** — Provisions the private `project-documents` bucket (10 MB limit, allowed office/PDF/image MIME types) and scopes object reads/writes/deletes to project team members, assigned faculty, and admins.

## 2. Create the First Administrator Account
Public registration intentionally restricts new accounts to `student` and `faculty` roles. To promote your first administrator:

1. Register a standard account via `/register` or Supabase Auth (**Authentication > Users**).
2. Run the following query in the Supabase SQL Editor (replace the email with your admin email):

```sql
UPDATE public.profiles
SET role = 'admin', institutional_id = 'ADMIN-001'
WHERE email = 'admin@university.edu';
```

## 3. Configure Authentication Settings
In **Authentication > Providers > Email**:
- Ensure Email/Password authentication is enabled.
- Set your Site URL and Redirect URLs to match `CLIENT_URL` (e.g., `http://localhost:3000`) so password reset links work seamlessly.
