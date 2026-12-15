# Deploying LogStack

Vercel runs the app; MongoDB Atlas holds the data.

## 1. Database (MongoDB Atlas)

1. In Atlas, open the project and make sure the cluster is **Active**. Free clusters pause after long inactivity: click **Resume**.
2. **Network Access**: allow `0.0.0.0/0` (Vercel has no fixed IPs).
3. **Database Access**: a user with read/write on the `logstack` database.
4. Copy the `mongodb+srv://…` connection string.

Indexes are created by the app on first use.

## 2. Vercel

Project → Settings → Environment Variables (Production):

| Variable | Value |
|---|---|
| `MONGODB_URI` | the Atlas connection string |
| `MONGODB_DB` | `logstack` |
| `NEXTAUTH_URL` | the production URL, e.g. `https://your-app.vercel.app` |
| `NEXTAUTH_SECRET` | a long random string, different from local |

Node version comes from `package.json` `engines` (26 LTS). Pushing to `main` deploys.

## 3. First deploy after this release

Run these against the production database (set `MONGODB_URI` / `MONGODB_DB` in the shell, or in `.env.local`):

```bash
node scripts/backfill-search-text.mts      # before deploying: lets search find existing logs
node scripts/make-admin.mjs you@example.com
```

Then deploy, sign in, open **Admin → Users** and invite the other person's email.

## Troubleshooting

- **Every login fails**: the database is unreachable. Check the cluster is Active and `MONGODB_URI` is right (Vercel → Logs shows the error).
- **Logged out right after login, or redirect loops**: `NEXTAUTH_URL` doesn't match the site URL, or `NEXTAUTH_SECRET` is missing.
- **Someone can't sign up**: their email isn't in Admin → Invites (invites are removed once used).
- **Forgot password**: no email is sent; an admin resets it in Admin → Users.
