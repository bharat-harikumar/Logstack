# LogStack Release — Design + Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make LogStack ready for a second user: a super admin (invite, users, temp-password reset, actions-only activity), better log filter/sort, global search, and Excel/PDF/Word export, while each user's logs stay private.

**Architecture:** Stay on MongoDB + NextAuth (JWT). Data stays per user (`userId` filter on every log query). Admin features are new collections + `/api/admin/*` routes behind one guard. Log features extend the existing `/api/logs` query and add `/api/logs/export` and `/api/search`. UI is ported from Kurian (most refined: exports, sort buttons) and SiteOps (admin users, change password, live feed, global search, filter panel).

**Tech Stack:** Node 26 LTS, Next.js 16.5 (app router, `proxy.ts`), React 19, Tailwind 4, TypeScript 6.0, NextAuth 4, MongoDB driver 7, @tanstack/react-query 5, framer-motion, sonner, zod 4, sanitize-html (already installed).
New runtime deps: `write-excel-file` 4.1.1, `pdf-lib` 1.17.1, `@pdf-lib/fontkit` 1.1.1 (same versions as Kurian). New dev deps: `vitest`, `mongodb-memory-server`.

**Spec:** this document. One doc by owner's request.

---

## Design

**Why:** a second person wants to use the app. The owner must control who joins and help them (password resets) without reading their notes. Both users need to find and export their own logs easily.

### Goals
1. **Invite only:** signup works only for emails on the admin's allow-list.
2. **Admin → Users:** every user with email, name, role, joined, last login and log count.
3. **Reset password:** admin clicks Reset → server makes a temp password, shown once. That user's next login is forced to a change-password screen before anything else.
4. **Admin → Activity:** a timeline of actions only, never log titles or content. Auto-deleted after 90 days.
5. **Filter/sort:**
   - Filters live in the URL, so refresh, back and shared links keep them.
   - New filters: deadline (overdue / next 7 days / none) and "has open todos".
   - Sort by clicking table headers (date, type, title, deadline, last updated).
   - On mobile, filters fold behind a "Filters (N)" button.
6. **Global search:**
   - Ctrl/⌘+K, or the search icon in the nav, from any dashboard page.
   - Searches your own logs' title, description text and todos.
   - Shows highlighted snippets; Enter opens the log.
7. **Export:**
   - Formats: Excel (.xlsx), PDF and Word (.doc). CSV and JSON stay.
   - Exports *all logs matching the current filters*, or only the selected rows. Today it wrongly exports just the visible page.
   - Choose which columns to include; the choice is remembered on that device.
8. **Fixes bundled in:**
   - Mongo client reuse
   - DB indexes
   - Search text escaped (`C++` and `(` work)
   - Nav: only the current tab highlighted, plus links on mobile

### Non-goals
- Sending emails
- A UI for multiple admins
- Admin reading or editing other users' logs
- Teams
- Import, attachments, AI summaries, new analytics
- Moving to Supabase
- True `.docx` files

### Anti-goals (failure even if it "works")
- Admin can see another user's log title or description, anywhere: activity, users page, search or export.
- A non-admin reaches any `/api/admin/*` route or `/dashboard/admin` page.
- A temp-password user uses the app without changing it.
- An old session keeps working after the admin resets that user's password.
- Search or export returns another user's logs.
- An export silently drops rows (cap hit without telling the user).

### Approaches considered
| Decision | Options | Picked (by) |
|---|---|---|
| Database | Stay MongoDB / back to Supabase for SiteOps backend reuse | MongoDB (owner). Reusable code is mostly UI; re-migrating data + auth costs more |
| Admin identity | `role` in DB / `SUPER_ADMIN_EMAIL` env | Role in DB (owner) |
| Allow-list | Admin page / env var / admin creates accounts | Admin page (owner) |
| Reset | Temp password + forced change / reset link / admin sets final password | Temp + forced change (owner) |
| Activity detail | Actions only / actions + logs / summary only | Actions only (owner) |
| PDF | Kurian pdf-lib table / browser print | pdf-lib (owner): consistent download; descriptions become plain text |
| Word | HTML saved as `.doc` / `docx` library | `.doc` from HTML (owner): keeps bold/lists, no dependency |
| Search engine | Escaped regex on a stored `searchText` field / Mongo `$text` index / Atlas Search | Regex on `searchText` (builder): partial-word matches, few logs per user, no Atlas tier needed. `$text` misses partial words; Atlas Search adds setup |
| Export where | Server returns all matching rows, browser builds file / server builds file | Browser builds (builder): same as Kurian, no serverless timeout, libraries lazy-loaded |

### Builder's calls (owner can override)
- Activity TTL 90 days.
- JWT re-checks the DB at most every 5 minutes. An admin reset bumps the user's `sessionVersion`, which ends their old sessions. A user changing their own password doesn't sign out their other devices (personal app; owner can override).
- Temp password: 14 characters from SiteOps' no-lookalike alphabet, made on the server, returned once.
- The admin can't reset their own password from the admin page.
- The forced change reuses `POST /api/auth/password`.
- Export cap 5,000 rows; the UI tells the user if it's hit.
- Excel and PDF descriptions use plain text (HTML stripped); Word keeps the formatting.
- PDF fonts: Noto Sans Regular + SemiBold copied from Kurian `public/fonts/pdf/` (covers ₹ and non-Latin text).
- Search: 8 results while typing, 50 on Enter, debounce 180 ms (SiteOps values).
- Column choice key: `logstack-export-columns-logs`.

### Data model
- `users` (existing), plus:
  - `role?: 'admin' | 'user'`: missing means user
  - `mustChangePassword?: boolean`
  - `sessionVersion?: number`: missing means 0; admin reset adds 1
- `logs` (existing), plus:
  - `searchText: string`: lowercase title + description as plain text + todo texts, set on create/update and backfilled by script
  - Indexes: `{ userId: 1, deletedAt: 1, date: -1 }` and `{ userId: 1, deletedAt: 1, updatedAt: -1 }`
- `allowedEmails` (new): `{ email (lowercase, unique), addedAt: Date, addedBy: ObjectId }`
- `activity` (new):
  - Fields: `{ userId: ObjectId, action: ActivityAction, at: Date, count?: number }`
  - Indexes: TTL on `at` = 7,776,000 s, plus `{ at: -1 }`
  - `ActivityAction` = `'signup' | 'login' | 'log_created' | 'log_updated' | 'log_deleted' | 'password_changed' | 'password_reset_by_admin'`

### Pages
- `/dashboard/admin/users`: allowed-emails panel plus users table, with Reset → temp password dialog. Ported from SiteOps admin users.
- `/dashboard/admin/activity`: timeline (SiteOps live feed). Row = email · action in words · relative time. "Load more".
- `/change-password`: SiteOps change-password page with Kurian's password input.
- `/dashboard/logs`:
  - URL filters, header sort (Kurian `SortButton`) and the new filters.
  - Mobile: filters fold away (SiteOps `FilterPanel` + `countActiveFilters`).
  - Export menu: Excel, PDF, Word, CSV, JSON, then Kurian's "Choose columns" dialog.
- Nav:
  - Search button (⌘K) opens SiteOps' `GlobalSearchOverlay`.
  - "Admin" link shown only to admins.
  - On mobile, the links appear in the profile menu.

## Global Constraints

- Every log query, including search and export, filters by `userId` from the server session; never from the request.
- Every admin handler starts with `requireAdmin()`.
- Activity documents never contain log `title`, `description`, `todos` or free text.
- User search text is always regex-escaped before use (`escapeRegex`).
- Port, don't import across repos. Since the Task 0 upgrade, LogStack matches Kurian/SiteOps on React 19 and Tailwind 4, so copied markup and classes stay as they are. Copied files are adapted to:
  - `framer-motion` (not `motion/react`)
  - NextAuth `useSession` (not Supabase)
  - `@tanstack/react-query` (not SWR or `useApiQuery`)
  - LogStack's `components/ui/*`
- Export libraries are loaded with dynamic `import()` only when the user exports.
- Copy: sentence case, no exclamation marks.
- Password minimum stays as `authSchema` in `lib/validation.ts` (8).

## Review Focus

1. **Reset while logged in:** admin resets user B while B is active → within 5 minutes, B is signed out or sent to `/change-password`. Test: Task 3.
2. **Special characters in search:** typing `C++` or `(` in search or the filter box → shows matching logs, no 500 error. Test: Task 8 (`escapeRegex`) and Task 9.
3. **Cross-user leak:** user A's search and export never include user B's logs. Test: Tasks 9 and 10.
4. **Temp password, direct API call:** a temp-password user calls `/api/logs` directly → 403, not data. Test: Task 3 (`decideAccess`).
5. **Large export:** an export larger than 5,000 rows → file has 5,000 rows and the UI says "First 5,000 of N exported". Test: Task 10.

---

## File Map

| File | Job |
|---|---|
| `lib/mongodb.ts` (modify) | One cached client everywhere; `ensureIndexes()` once |
| `lib/db/activity.ts` (new) | `recordActivity`, `listActivity` |
| `lib/db/allowed-emails.ts` (new) | allow-list CRUD |
| `lib/db/admin-users.ts` (new) | `listUsersForAdmin`, `setTempPassword` |
| `lib/db/logs.ts` (modify) | `searchText`, new filters/sorts, `getLogsForExport`, `searchLogs` |
| `lib/text.ts` (new) | `escapeRegex`, `htmlToPlainText`, `buildSearchText` |
| `lib/temp-password.ts` (new, SiteOps) | `generateTempPassword` |
| `lib/access.ts` (new) | `decideAccess` (pure rules for proxy) |
| `lib/admin-guard.ts` (new) | `requireAdmin()` |
| `lib/auth.ts`, `proxy.ts` (modify) | roles, forced change, session refresh |
| `lib/search/highlight.ts`, `snippet.ts` (new, SiteOps) | search display helpers |
| `lib/export/*` (new, Kurian) | `build-export-excel.ts`, `build-export-pdf.ts`, `pdf-fonts.ts`, `build-export-doc.ts`, `export-columns.ts`, `log-export-columns.ts` |
| `app/api/admin/**`, `app/api/search/route.ts`, `app/api/logs/export/route.ts` (new, POST) | APIs |
| `app/dashboard/admin/**`, `app/change-password/page.tsx` (new) | pages |
| `components/admin/**`, `components/search/**`, `components/export/**` (new, ported) | UI |
| `components/logs/*`, `app/dashboard/logs/page.tsx`, `components/DashboardNav.tsx` (modify) | filters, sort, export, nav |
| `scripts/make-admin.mjs`, `scripts/backfill-search-text.mjs` (new) | one-off scripts |
| `public/fonts/pdf/NotoSans-{Regular,SemiBold}.ttf` (copied from Kurian) | PDF fonts |
| `tests/**` | vitest |

---

### Task 0: Dependency + Node upgrade (done, added by owner request)

Done on branch `feat/admin-search-export`:
- Updates: React 19, Next 16.5, Tailwind 4 (official upgrade tool), MongoDB 7, ESLint 10 flat config, TypeScript 6.0, lucide 1, recharts 3, sonner 2, date-fns 4, framer-motion 15.
- Removed unused packages and code: `@auth/mongodb-adapter`, `resend`, `react-markdown`, `autoprefixer`, `useVirtualScroll`.
- Node pinned with `engines >=24 <27` and `.nvmrc` = 26.
- Fixed the mobile logs-list crash on logs with todos (`LogCard` parsed an array as JSON).

### Task 1: Test setup, Mongo client reuse, indexes

**Files:** Modify `package.json`, `lib/mongodb.ts`. Create `vitest.config.ts`, `tests/setup-mongo.ts`, `tests/mongodb.test.ts`.

**Interfaces (produces):**
- `tests/setup-mongo.ts`:
  - Starts `MongoMemoryServer`.
  - Sets `MONGODB_URI` and `MONGODB_DB='logstack_test'` before app imports.
  - Exports `resetDb()` (drops all collections).
- Vitest alias `@/` → project root.
- `ensureIndexes(db: Db): Promise<void>` in `lib/mongodb.ts`:
  - Creates the log, activity and allowedEmails indexes from the Design.
  - Called once by `getDb()`, guarded by a module flag.

- [ ] **Step 1:** `npm i -D vitest mongodb-memory-server`; add `"test": "vitest run"`.
- [ ] **Step 2: Failing tests** (`tests/mongodb.test.ts`):
  - `reuses one client in production`: with `NODE_ENV='production'`, two `await clientPromise` → `toBe` the same object.
  - `retries after a failed connect`: the first connect rejects, so the cache is cleared and the second call connects.
  - `creates log, activity TTL and allowedEmails unique indexes`: check `indexes()` for `expireAfterSeconds: 7776000` and `unique: true`.
- [ ] **Step 3:** `npm test -- mongodb` → FAIL.
- [ ] **Step 4:** Implement:
  - Cache on `global._mongoClientPromise` in every env and drop the cache on a rejected connect.
  - Add `ensureIndexes`.
- [ ] **Step 5:** `npm test -- mongodb` → PASS; `npm run build` → OK.
- [ ] **Step 6:** Commit `fix(db): reuse one Mongo client and add indexes`.

### Task 2: Activity + allow-list data layer

**Files:** Create `lib/db/activity.ts`, `lib/db/allowed-emails.ts`, `tests/activity.test.ts`, `tests/allowed-emails.test.ts`.

**Interfaces (produces):**
- `type ActivityAction` (Design values).
- `recordActivity(userId: string, action: ActivityAction, count?: number): Promise<void>`: never throws (logs and swallows errors).
- `listActivity(opts: { before?: Date; userId?: string; limit?: number })`:
  - Returns `Promise<{ items: Array<{ id: string; userId: string; email: string; action: ActivityAction; at: string; count?: number }>; nextBefore: string | null }>`.
  - Default limit 50, newest first, `$lookup` to `users.email`.
- Allow-list functions. All lowercase and trim the email.
  - `isEmailAllowed(email: string): Promise<boolean>`
  - `addAllowedEmail(email: string, addedBy: string): Promise<'added' | 'exists'>`
  - `removeAllowedEmail(email: string): Promise<boolean>`
  - `listAllowedEmails(): Promise<Array<{ email: string; addedAt: string }>>`

- [ ] **Step 1: Failing tests:**
  - `recordActivity stores only userId, action, at, count`: keys equal `['_id','action','at','count','userId']`.
  - `listActivity pages newest first`: insert 3 → limit 2 gives `nextBefore` set → next page has 1 and `nextBefore` null.
  - `isEmailAllowed is case- and space-insensitive`: add `invited@example.com` → `' Invited@Example.com '` returns true.
  - `addAllowedEmail twice returns 'exists'`.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat(db): activity log and allowed emails`.

### Task 3: Roles, forced password change, session refresh

**Files:**
- Modify: `lib/db/users.ts`, `lib/auth.ts`, `proxy.ts`, `app/api/auth/password/route.ts`
- Create: `lib/access.ts`, `lib/admin-guard.ts`, `lib/temp-password.ts`, `scripts/make-admin.mjs`
- Tests: `tests/auth-session.test.ts`, `tests/access.test.ts`, `tests/temp-password.test.ts`

**Interfaces:**
- `UserDocument` gains `role?`, `mustChangePassword?` and `sessionVersion?`.
- `Session.user` and `JWT` gain `role: 'admin' | 'user'` and `mustChangePassword: boolean`. `JWT` also gains `sessionVersion: number` and `checkedAt: number` (ms).
- `refreshTokenFromDb(token: JWT): Promise<JWT | null>` (`lib/auth.ts`):
  - Returns `null` if the user is gone or the DB `sessionVersion` is greater than the token's.
  - Otherwise copies `role`/`mustChangePassword` and sets `checkedAt`.
  - The `jwt` callback calls it when `Date.now() - checkedAt > 300_000`, or on `trigger === 'update'`.
  - It ignores any data the client sends with `update()`; values come from the DB only. This stops a stolen old cookie from renewing itself.
- `decideAccess(pathname: string, token: { role: 'admin' | 'user'; mustChangePassword: boolean } | null)` (`lib/access.ts`):
  - Returns `'allow' | 'login' | 'change-password' | 'password-change-required-json' | 'dashboard'`.
  - `proxy.ts` only maps the result to a redirect or response.
- `requireUser(): Promise<{ session: Session } | { response: NextResponse }>` (`lib/admin-guard.ts`):
  - 401 when logged out; 403 `{ error: 'PASSWORD_CHANGE_REQUIRED' }` when `mustChangePassword`.
  - Replaces the inline `getServerSession` checks in `/api/logs/*`, `/api/profile` and `/api/search`.
  - The real check lives here: the proxy only reads the cookie and never runs the `jwt` callback, so a revoked session is caught by `getServerSession`, not the proxy.
- `requireAdmin()`: same return type; `requireUser()` plus 403 when not admin.
- `generateTempPassword(): string`: copied from SiteOps `components/admin-users/tempPassword.ts`.
- `updatePassword(userId, hash)` also sets `mustChangePassword: false`. It does not change `sessionVersion`.

- [ ] **Step 1: Failing tests:**
  - `refreshTokenFromDb returns null after an admin reset`: token `sessionVersion 0`, DB `sessionVersion 1`.
  - `refreshTokenFromDb ignores client update data`: `update({ role: 'admin' })` from a user token keeps `role: 'user'`.
  - `refreshTokenFromDb copies role and mustChangePassword`.
  - `decideAccess('/api/logs', { role:'user', mustChangePassword:true })` → `'password-change-required-json'`.
  - `decideAccess('/dashboard/logs', same)` → `'change-password'`.
  - `decideAccess('/change-password', same)` and `('/api/auth/password', same)` → `'allow'`.
  - `decideAccess('/dashboard/admin/users', { role:'user', mustChangePassword:false })` → `'dashboard'`.
  - `decideAccess('/dashboard', null)` → `'login'`.
  - `decideAccess('/api/logs', null)` → `'allow'` (route gives 401).
  - `requireUser with mustChangePassword → 403 PASSWORD_CHANGE_REQUIRED`.
  - `generateTempPassword is 14 chars and has none of 0 O 1 l I`.
  - `updatePassword clears mustChangePassword`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement:
  - `authorize` returns `role` and `mustChangePassword`.
  - The `jwt` callback sets `sessionVersion`/`checkedAt` on sign-in; the `session` callback copies the flags.
  - The `signIn` event records `'login'`; the password route records `'password_changed'`.
  - Proxy matcher adds `/change-password`, `/api/logs/:path*`, `/api/search`, `/api/profile/:path*` and `/api/admin/:path*`.
  - `withAuth`'s `authorized` callback returns `false` only for `'login'`. All other outcomes are handled in the middleware function through `req.nextauth.token`.
  - `decideAccess` returns `'allow'` for a logged-out `/api/*` request, so the route answers 401 JSON instead of a redirect to an HTML login page.
  - `scripts/make-admin.mjs <email>` loads `.env.local` like `scripts/import-logs.mjs`, sets `role: 'admin'`, and prints the matched count.
- [ ] **Step 4:** `npm test` → PASS; `npm run build` → OK.
- [ ] **Step 5:** Commit `feat(auth): roles, forced password change, session refresh`.

### Task 4: Invite-only signup + activity events

**Files:**
- Modify: `app/api/auth/signup/route.ts`, `app/api/logs/route.ts`, `app/api/logs/[id]/route.ts`, `app/signup/page.tsx`
- Tests: `tests/signup.test.ts`, `tests/log-activity.test.ts`

**Interfaces:** consumes `isEmailAllowed` and `recordActivity`. Tests call the route handlers directly and mock `getServerSession` with `vi.mock('next-auth')`.

- [ ] **Step 1: Failing tests:**
  - `signup rejects uninvited email → 403 { error: 'NOT_INVITED' }`.
  - `signup accepts Invited@Example.com when invited@example.com is listed` and records `'signup'`.
  - `creating a log records log_created with no title field`.
  - `bulk delete of 20 logs records one log_deleted with count 20`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement. The signup page shows: "This email isn't invited. Ask the admin to add it."
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat: invite-only signup and activity events`.

### Task 5: Admin API

**Files:**
- Create:
  - `lib/db/admin-users.ts`
  - `app/api/admin/users/route.ts` (GET)
  - `app/api/admin/users/[id]/reset-password/route.ts` (POST)
  - `app/api/admin/allowed-emails/route.ts` (GET, POST `{ email }`, DELETE `?email=`)
  - `app/api/admin/activity/route.ts` (GET `?before=&userId=`)
- Test: `tests/admin-api.test.ts`

**Interfaces:**
- `listUsersForAdmin(): Promise<Array<{ id: string; email: string; name: string | null; role: 'admin' | 'user'; createdAt: string; lastLoginAt: string | null; logCount: number; mustChangePassword: boolean }>>`. `logCount` counts non-deleted logs with `$count`; no other log fields are read.
- `setTempPassword(userId: string): Promise<string>`:
  - bcrypt cost 12.
  - Sets `passwordHash` and `mustChangePassword: true`, and runs `$inc: { sessionVersion: 1 }`.
  - Records `'password_reset_by_admin'` for the target user, then returns the plain temp password.
- Responses: `{ users }`, `{ tempPassword }`, `{ emails }`, and `{ items, nextBefore }`.

- [ ] **Step 1: Failing tests:**
  - `every admin route: 401 logged out, 403 non-admin`.
  - `listUsersForAdmin returns exactly the typed keys` (no `passwordHash` or reset fields).
  - `reset → temp password signs in via authorize() and sets mustChangePassword`.
  - `admin resetting self → 400 { error: 'USE_SETTINGS' }`.
  - `allowed-emails POST invalid email → 400`: uses zod `z.email()`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement. Each handler's first line is `const g = await requireAdmin(); if ('response' in g) return g.response`.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat(api): admin users, reset, allow-list, activity`.

### Task 6: Admin pages + change-password page

**Files:**
- Create:
  - `components/admin/`: `UsersTable.tsx`, `UserRow.tsx`, `UsersToolbar.tsx`, `UsersHeader.tsx`, `ResetPasswordDialog.tsx`, `TempPasswordField.tsx`, `AllowedEmailsPanel.tsx`, `ActivityTimeline.tsx`
  - `app/dashboard/admin/users/page.tsx`, `app/dashboard/admin/activity/page.tsx`
  - `app/change-password/page.tsx`
  - `components/ui/password-input.tsx`

**Port from:**
- SiteOps:
  - `components/admin-users/*`
  - `app/app/admin/users/AdminUsersPageClient.tsx`
  - `app/app/admin/live-feed/page.tsx` → `ActivityTimeline`
  - `app/auth/change-password/ChangePasswordPageClient.tsx` and `changePasswordForm.ts`
- Kurian: `web/src/client/components/ui/password-input.tsx`
- Drop fields LogStack lacks (sites, phone, branches).

**Behavior:**
- Activity wording:
  - `signup` → "signed up"
  - `login` → "logged in"
  - `log_created` → "added a log"
  - `log_updated` → "edited a log"
  - `log_deleted` → "deleted a log", or "deleted N logs" when there's a count
  - `password_changed` → "changed password"
  - `password_reset_by_admin` → "password reset by admin"
- Temp password field: monospace, with a Copy button and the note "Shown once. Send it to them."
- Change-password page:
  - The first field is labelled "Temporary password" when `mustChangePassword`.
  - On success: `await update()` from `useSession`, then `router.replace('/dashboard')`.
- At 390 px wide, the users table becomes stacked cards.

- [ ] **Step 1:** Port.
- [ ] **Step 2:** `npx tsc --noEmit` and `npm run build` → clean.
- [ ] **Step 3: Manual check at 1440 and 390 wide:**
  - Invite → sign up → admin Reset → log in with the temp password → forced to `/change-password` → set a new one → dashboard.
  - Activity shows each step.
  - No horizontal scroll.
- [ ] **Step 4:** Commit `feat(ui): admin users, activity, change password`.

### Task 7: Nav fixes

**Files:** Modify `components/DashboardNav.tsx`.

- [ ] **Step 1:** Active rule: `href === '/dashboard' ? pathname === '/dashboard' : pathname === href || pathname.startsWith(href + '/')`.
- [ ] **Step 2:** Add `{ name: 'Admin', href: '/dashboard/admin/users', icon: Shield }` only when `session.user.role === 'admin'`.
- [ ] **Step 3:** Below `sm`, list the nav items at the top of the profile dropdown.
- [ ] **Step 4: Manual check at 1440 and 390 on `/dashboard`, `/dashboard/logs` and `/dashboard/admin/users`:** exactly one tab is highlighted, and every page is reachable on mobile.
- [ ] **Step 5:** Commit `fix(nav): single active tab and mobile links`.

### Task 8: Logs filter + sort

**Files:**
- Create: `lib/text.ts`, `scripts/backfill-search-text.mjs`, `components/logs/FilterPanel.tsx` (SiteOps), `components/logs/SortButton.tsx` (Kurian `sort-button.tsx`), `lib/hooks/useLogFilters.ts`
- Modify: `lib/validation.ts` (`logsQuerySchema`), `lib/db/logs.ts`, `components/logs/LogsFilter.tsx`, `components/logs/LogsTable.tsx`, `components/logs/ActiveFilters.tsx`, `app/dashboard/logs/page.tsx`
- Tests: `tests/text.test.ts`, `tests/logs-query.test.ts`

**Interfaces:**
- `escapeRegex(s: string): string`
- `htmlToPlainText(html: string | null): string`:
  - `sanitize-html` with `allowedTags: []`, then decode `&amp; &lt; &gt; &quot; &#39; &nbsp;` and collapse whitespace.
  - Block ends (`</p>`, `</li>`, `<br>`) become spaces first, so words don't join.
- `LOG_HTML_SANITIZE: sanitizeHtml.IOptions`: the allowlist now copied in `app/api/logs/route.ts:70` and `app/api/logs/[id]/route.ts:70`, moved here. Both routes and the Word export use it.
- `buildSearchText(log: { title: string; description: string | null; todos: { text: string }[] | null }): string`: lowercased.
- `logsQuerySchema` changes:
  - `sortBy` gains `'entry_type' | 'deadline'`.
  - Adds `deadline: z.enum(['overdue','next7','none']).optional()` and `openTodos: z.coerce.boolean().optional()`.
  - Adds `now: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/).optional()`. `deadline` is stored as a local `YYYY-MM-DDTHH:mm` string with no timezone, so the browser sends its own local `now` and the server compares strings. Server UTC time would be off by the user's offset.
- Deadline sort runs as an aggregation with `$addFields: { _noDeadline: { $eq: ['$deadline', null] } }` and sorts `_noDeadline: 1` first, so logs without a deadline come last in both directions.
- `getLogs` uses `searchText: { $regex: escapeRegex(term.toLowerCase()) }` instead of regex on raw `title`/`description`. `createLog`/`updateLog` set `searchText`.
- `useLogFilters(): { filters: LogsQuery; setFilter(key, value): void; clear(): void }`: reads and writes `useSearchParams` with `router.replace` (no scroll).

- [ ] **Step 1: Failing tests:**
  - `escapeRegex('C++ (v2)')` → `'C\\+\\+ \\(v2\\)'`.
  - `htmlToPlainText('<p>a <strong>b</strong></p><ul><li>c</li></ul>')` → `'a b c'`.
  - `htmlToPlainText('<p>R&amp;D</p><p>next</p>')` → `'R&D next'`.
  - `search 'C++' matches a log titled 'Learned C++' and does not throw`.
  - `search 'strong' does not match a log whose description only has <strong> tags`.
  - `deadline=overdue&now=2026-12-15T10:00 returns the 09:59 log, not the 10:01 one`.
  - `openTodos=true returns only logs with a todo where done=false`.
  - `sortBy=deadline puts logs without a deadline last in both orders`.
  - `user A's query never returns user B's logs`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement the data layer and the backfill script (sets `searchText` on logs missing it; prints the count).
- [ ] **Step 4:** UI:
  - Header `SortButton`s on Date, Type, Title, Deadline and Updated.
  - New filter chips: Overdue, Due in 7 days, No deadline, Has open todos.
  - Below `md`, the filter body is wrapped in `FilterPanel`; the button reads `Filters (N)` using `countActiveFilters`.
  - All state goes through `useLogFilters`.
- [ ] **Step 5:** `npm test` → PASS. Manual check at 1440 and 390:
  - The list is visible in the first screen on mobile.
  - Refresh keeps the filters; Back restores the previous filters.
- [ ] **Step 6:** Commit `feat(logs): URL filters, header sort, deadline and todo filters`.

### Task 9: Global search

**Files:**
- Create:
  - `lib/search/highlight.ts` + `snippet.ts` (copied from SiteOps with their tests)
  - `app/api/search/route.ts`
  - `components/search/GlobalSearchOverlay.tsx`, `SearchHitRow.tsx`, `useGlobalSearch.ts` (ported from SiteOps)
- Modify: `lib/db/logs.ts`, `components/DashboardNav.tsx`
- Tests: `tests/search.test.ts`, `tests/highlight.test.ts`, `tests/snippet.test.ts`

**Interfaces:**
- `searchLogs(userId: string, q: string, limit: number): Promise<Array<{ id: string; title: string; date: string; entryType: string; snippet: string }>>`:
  - Matches `searchText`. The snippet comes from `makeSnippet(plain description or todo text, q)`.
  - Sort: exact title matches first, then newest.
- `GET /api/search?q=&limit=`:
  - Session required. `q` is trimmed, 1–100 chars; `limit` is 1–50 (default 8).
  - Returns `{ hits }`.
- `useGlobalSearch()` uses `useQuery` keyed by the debounced query (180 ms). Hit link: `/dashboard/logs/{id}/edit`.

- [ ] **Step 1: Failing tests:**
  - Copied SiteOps `highlight`/`snippet` tests pass unchanged.
  - `searchLogs finds a word inside a todo`.
  - `searchLogs never returns another user's log`.
  - `GET /api/search with q='' → 400` and `logged out → 401`.
  - `q='(' returns 200 with hits array`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement and port the overlay. Add a nav search button (icon plus a `⌘K` keycap; icon only on mobile).
  - ⌘K/Ctrl+K opens it, Esc closes it.
  - Arrow keys move the selection and Enter opens the hit.
  - Focus returns to the trigger on close.
  - On mobile it's a full-screen sheet.
- [ ] **Step 4:** `npm test` → PASS. Manual check: ⌘K on dashboard, logs and settings; type `C++`; open a hit.
- [ ] **Step 5:** Commit `feat(search): global search across your logs`.

### Task 10: Export (Excel, PDF, Word + existing CSV/JSON)

**Files:**
- Create:
  - `lib/export/build-export-excel.ts`, `build-export-pdf.ts`, `export-columns.ts` (Kurian)
  - `lib/export/pdf-fonts.ts`: Kurian `loadPdfFonts` + `wrapWithin` from `bill-pdf.ts` only
  - `lib/export/build-export-doc.ts`, `lib/export/log-export-columns.ts`
  - `components/export/ExportMenu.tsx`, `components/export/ExportColumnsDialog.tsx` (Kurian)
  - `app/api/logs/export/route.ts`
- Copy: Kurian `public/fonts/pdf/NotoSans-Regular.ttf` and `NotoSans-SemiBold.ttf`
- Modify: `app/dashboard/logs/page.tsx` (remove both inline CSV/JSON blocks), `components/logs/LogsBulkActions.tsx`
- Tests: `tests/export.test.ts`, `tests/export-route.test.ts`

**Interfaces:**
- `getLogsForExport(userId: string, filters: LogsQuery, ids?: string[]): Promise<{ logs: Log[]; total: number }>`: same filters as `getLogs`, no paging, cap `EXPORT_CAP = 5000`.
- `POST /api/logs/export` with body `{ filters: LogsQuery, ids?: string[] }` (max 5,000 ids) → `{ logs, total, capped: boolean }`. POST, because a long `ids` list doesn't fit in a URL.
- `LOG_EXPORT_COLUMNS: ExportColumn[]`:
  - Date (width 12, `keepWhole`), Type (16), Title (40), Description (60), Todos (40), Deadline (18, `keepWhole`), Created (18, `hiddenByDefault`), Updated (18, `hiddenByDefault`).
  - Description is `htmlToPlainText`; Todos is `"☐ a; ☑ b"`.
- `logsToRows(logs: Log[]): ExportCell[][]`: same column order.
- `buildExportDoc(title: string, logs: Log[], chosen: boolean[]): Blob`:
  - Wraps one `<section>` per log in a minimal Word HTML shell. Each section: a heading (date · type · title, HTML-escaped), the description re-sanitized with `LOG_HTML_SANITIZE`, then a todo list.
  - MIME `application/msword`, file `.doc`.
- Kurian's `downloadFile(fileName, blob)` is reused for every format. File names: `logstack-logs-YYYYMMDD.{xlsx,pdf,doc,csv,json}`.
- CSV keeps today's columns but uses the chosen columns and escapes quotes. JSON is unchanged.

- [ ] **Step 1: Failing tests:**
  - `logsToRows strips HTML from description and formats todos`.
  - `pickColumns with Created unticked drops that column from header and rows`: Kurian's existing test, ported.
  - `buildExportDoc output contains each title and no <script>`: description `<p>x</p><script>alert(1)</script>`.
  - Port Kurian's `data-export/__tests__/build-export-excel.test.ts` and `build-export-pdf.test.ts` with their test environment settings, adapting paths only.
  - `export route returns all 37 matching logs when page size is 10`.
  - `export route caps at 5000 and sets capped: true`.
  - `export route with ids from another user returns none of them`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** `npm i write-excel-file@4.1.1 pdf-lib@1.17.1 @pdf-lib/fontkit@1.1.1`. Port and implement. Load every builder with `await import()` inside the click handler.
- [ ] **Step 4:** UI:
  - `ExportMenu` replaces the CSV/JSON buttons with an "Export" dropdown: Excel, PDF, Word, CSV, JSON.
  - Selecting a format opens `ExportColumnsDialog` (except JSON), then downloads.
  - Bulk-selection mode passes `ids`. A capped export shows the toast "First 5,000 of N exported".
- [ ] **Step 5:** `npm test` → PASS. `npm run build` → the logs page's first-load JS doesn't grow by more than 10 kB, which shows the export libs are lazy-loaded.
- [ ] **Step 6: Manual check:** export each format with a filter applied; open the `.xlsx` in Excel, the `.pdf` in Preview and the `.doc` in Word or Google Docs; on mobile the menu and dialog fit 390 px.
- [ ] **Step 7:** Commit `feat(export): Excel, PDF and Word export of filtered or selected logs`.

### Task 11: Go live

- [ ] **Step 1:** Owner resumes the Atlas cluster. Run:
  - `node scripts/make-admin.mjs <owner email>` → `matched 1`
  - `node scripts/backfill-search-text.mjs` → prints the count. Run it **before** deploying: old code ignores the field, and search would miss old logs until it runs.
- [ ] **Step 2:** Update `DEPLOYMENT.md` and `.env.local.example`:
  - Remove the Supabase sections.
  - List `MONGODB_URI`, `MONGODB_DB`, `NEXTAUTH_URL` and `NEXTAUTH_SECRET`.
  - Add `logs_rows.sql` to `.gitignore`.
- [ ] **Step 3:** In Vercel, confirm `NEXTAUTH_URL` is the production URL. Push, let it deploy, log in on production, then add the second user's email in Admin → Users.
- [ ] **Step 4:** Smoke test on production: login, search, an Excel export, and one invite → signup.
- [ ] **Step 5:** Commit `docs: MongoDB deployment notes`.
