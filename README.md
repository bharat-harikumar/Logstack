# LogStack

A daily work log for a small, invite-only group. Each person sees only their own logs; one super admin manages accounts.

## Features

- Logs with entry types, rich-text description, todos and an optional deadline
- Filters kept in the URL (dates, types, overdue / due in 7 days / no deadline, open todos) and column sorting
- Global search with ⌘K / Ctrl+K across titles, descriptions and todos
- Export matching or selected logs to Excel, PDF, Word (.doc), CSV or JSON, with a column picker
- Dashboard with streak, totals and type breakdown
- Super admin: invite emails, see users (last login, log count), reset a password to a temporary one that must be changed at next sign-in, and an actions-only activity log (no log content, kept 90 days)

## Stack

Next.js 16 (App Router) · React 19 · TypeScript 6 · Tailwind 4 · MongoDB (driver 7) · NextAuth 4 (email + password, JWT sessions) · TanStack Query · Vitest · Node 26 LTS (24 works). Hosted on Vercel; database on MongoDB Atlas.

## Run locally

```bash
cp .env.local.example .env.local   # fill in the values
npm install
npm run dev                         # http://localhost:3000
npm test                            # starts an in-memory MongoDB, no setup needed
npm run lint
```

`.env.local`:

| Variable | What it is |
|---|---|
| `MONGODB_URI` | Atlas connection string (`mongodb+srv://…`) |
| `MONGODB_DB` | Database name, e.g. `logstack` |
| `NEXTAUTH_URL` | `http://localhost:3000` locally; the site URL in production |
| `NEXTAUTH_SECRET` | Long random string: `openssl rand -base64 32` |

## Admin

- Make an account the super admin: `node scripts/make-admin.mjs you@example.com` (prints `matched 1`).
- Signup is invite-only. Add emails in **Admin → Users → Invites**. The very first account on an empty database may sign up without an invite.
- Forgot password doesn't send email. The admin resets it in **Admin → Users** and passes on the temporary password.

## Scripts

- `scripts/make-admin.mjs <email>`: give a user the admin role
- `scripts/backfill-search-text.mts`: index older logs for search (safe to re-run; run it after restoring or importing logs)
- `scripts/import-logs.mjs`: import the old Supabase export (`logs_rows.sql`) into MongoDB

Deployment: see [DEPLOYMENT.md](DEPLOYMENT.md).
