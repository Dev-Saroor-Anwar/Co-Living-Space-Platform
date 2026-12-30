# CoLiving: Technical Documentation

Describes the `develop` branch with the audit fixes, password reset and day 7 test fixes included. Last updated 30 December 2026.

See also the [PRD](PRD.md) and the [README](../README.md).

**How claims are marked.** The setup commands, tests, build and main API flows below were run on Linux with Node 22.24 and PostgreSQL 16. Anything not run carries a **Not checked** label, which includes every step on a hosting provider's website.

**Contents:** [Architecture](#architecture) · [Database](#database) · [API](#api) · [Environment variables](#environment-variables) · [Setup and run](#setup-and-run) · [Testing](#testing) · [Security](#security) · [Deployment](#deployment) · [Known limitations](#known-limitations)

## Architecture

```mermaid
flowchart LR
  B[Browser: React app] -->|JSON over HTTP, bearer token| A[Express API]
  A -->|SQL| D[(PostgreSQL)]
  A -->|HTTPS| E[Brevo email]
```

The repository is an npm workspaces monorepo with one lockfile at the root.

### Web app (`apps/web`)

React 19, Vite 6, Tailwind CSS 4 and React Router 7. Home and Sign in are in the first download, and the other pages load when first visited.

| Path | Page | Who can open it |
| --- | --- | --- |
| `/` | Home | Everyone |
| `/spaces`, `/spaces/:id` | Explore Spaces, property page | Everyone |
| `/roommates` | Roommates | Everyone |
| `/login`, `/register`, `/verify-email` | Sign in, sign up, email code | Everyone |
| `/profile` | Profile and preferences | Any signed-in user |
| `/bookings` | My Bookings | Tenant |
| `/owner` | Owner Portal | Owner, admin |
| `/admin` | Admin console | Admin |

`src/api.js` sends every request and adds the token from the browser's `localStorage`. `AuthContext` holds the signed-in user, and `ProtectedRoute` guards pages by role. The API checks roles again, so the page guard is for convenience only.

### API (`apps/api/src`)

| Folder or file | Purpose |
| --- | --- |
| `server.js` | Loads settings, runs the production check and starts listening |
| `app.js` | Proxy setting, security headers, CORS, body limit, rate limit, routes and error handling |
| `config/` | Loads the root `.env` and checks production settings |
| `db/` | Connection pool, schema, migration and demo data |
| `middleware/` | Sign-in and role checks, rate limits |
| `routes/` | One file per area of the API |
| `services/` | Brevo email, and notification wording and delivery |
| `utils/` | Compatibility score, demand level, email codes, activity tracking |

SQL is written by hand with the `pg` library. There is no ORM.

### How key flows work

- **Sign-up:** the API stores the account, saves a keyed hash of a 6-digit code and emails the code. A token is issued only after the code is entered.
- **Booking approval, cancellation and move-out:** each runs in one database transaction that locks the booking and the room, so two approvals cannot fill the same bed.
- **Notifications:** saved to the database after the booking change is committed. The email is sent in the background, and a mail failure is logged without affecting the booking. The bell refreshes on page change, every minute, and when the window regains focus.

## Database

PostgreSQL. The schema is in [`apps/api/src/db/schema.sql`](../apps/api/src/db/schema.sql).

| Table | Holds | Main columns and rules |
| --- | --- | --- |
| `users` | All accounts | Unique `email`, `password_hash`, `role` (tenant, owner, admin), `verification_status` (unverified, pending, verified, rejected), `id_document_url` (old typed references only), `is_active`, `email_verified_at`, `last_active_at` |
| `id_documents` | The uploaded ID, one per user | `mime_type`, `content` (encrypted), `uploaded_at` |
| `email_verification_codes` | The current sign-up code, one per user | `code_hash`, `expires_at`, `attempts`, `last_sent_at` |
| `password_reset_codes` | The current password reset code, one per user | Same columns as the sign-up codes |
| `roommate_preferences` | Lifestyle preferences, one row per user | Budget range, `preferred_city`, `preferred_room_type`, `gender_preference`, `sleep_schedule`, `cleanliness_level` (1 to 5), `smoking`, `pets`, `work_from_home`, `guests_policy` |
| `properties` | Listings | `owner_id`, `name`, `description`, `address`, `city`, `gender_preference` (male, female, coed), `house_rules`, `approval_status` (pending, approved, rejected) |
| `rooms` | Rooms in a property | `property_id`, `title`, `room_type` (shared, private), `rent_monthly`, `deposit_amount`, `capacity`, `occupied_count`, `available_from`, `is_available` |
| `amenities` | Amenity list | Unique `name`, `category` |
| `property_amenities` | Which property has which amenity | `property_id`, `amenity_id` |
| `bookings` | Requests and stays | `room_id`, `tenant_id`, `move_in_date`, `status` (pending, approved, rejected, cancelled, completed), `message`, `owner_notes`, `moved_out_on` |
| `complaints` | Reported issues | `reporter_id`, optional `property_id`, `subject`, `description`, `status` (open, in_review, resolved), `admin_notes` |
| `notifications` | Bell notifications | `user_id`, `type`, `title`, `body`, `link`, `read_at` |

```mermaid
erDiagram
  users ||--o| email_verification_codes : has
  users ||--o| password_reset_codes : has
  users ||--o| id_documents : uploads
  users ||--o| roommate_preferences : sets
  users ||--o{ properties : owns
  users ||--o{ bookings : requests
  users ||--o{ complaints : reports
  users ||--o{ notifications : receives
  properties ||--o{ rooms : contains
  properties ||--o{ property_amenities : offers
  amenities ||--o{ property_amenities : "listed in"
  rooms ||--o{ bookings : "booked in"
  properties |o--o{ complaints : about
```

Deleting a user or property also deletes the rows that belong to it. The exception is complaints about a property, which are kept with the property link cleared.

**Migrations.** `db:migrate` runs the whole schema file, which is written to be safe to repeat. There are no numbered migrations and no automatic rollback.

## API

The base path is `/api`. Requests and responses are JSON. Signed-in requests send `Authorization: Bearer <token>`.

There are 47 endpoints. "Optional" means the endpoint works without a token and adds personal results with one.

### Health

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/health` | Public | Confirms the API is running. Does not check the database |

### Accounts

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/auth/register` | Public | Create a tenant or owner account and email a code |
| POST | `/auth/verify-email` | Public | Confirm the code and receive a token |
| POST | `/auth/resend-verification` | Public | Send a new code |
| POST | `/auth/login` | Public | Sign in and receive a token |
| POST | `/auth/forgot-password` | Public | Email a password reset code |
| POST | `/auth/reset-password` | Public | Set a new password with the code |
| POST | `/auth/change-password` | Signed in | Change the password, given the current one |
| GET | `/auth/me` | Signed in | Current user |

### Profiles

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/profiles/me` | Signed in | Own profile and preferences |
| PUT | `/profiles/me` | Signed in | Update name, phone, gender, occupation and bio |
| PUT | `/profiles/preferences` | Signed in | Save roommate preferences |
| POST | `/profiles/verify` | Signed in | Upload an ID. The body is the file itself: JPG, PNG or PDF, up to 5 MB |
| GET | `/profiles/roommates` | Optional | Tenant profiles with scores. Filters: `city`, `roomType`, `gender` |

### Properties and rooms

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/properties` | Public | Approved properties. Filters: `q`, `city`, `minBudget`, `maxBudget`, `roomType`, `gender`, `amenity` |
| GET | `/properties/stats` | Public | Live listing, city, verified host and open bed counts for the home page |
| GET | `/properties/amenities/list` | Public | All amenities |
| GET | `/properties/:id` | Optional | Property, rooms, amenities and current residents. Tenants also get match scores. Unapproved properties are a 404 for everyone except their owner and admins |
| GET | `/properties/owner/mine` | Owner, admin | Own properties with rooms |
| POST | `/properties` | Owner, admin | Create a property, pending approval |
| PUT | `/properties/:id` | Its owner, admin | Update a property and its amenities. `sent_for_review` says whether the edit needs a new approval |
| POST | `/properties/:id/rooms` | Its owner, admin | Add a room |
| PUT | `/properties/rooms/:roomId` | Its owner, admin | Update a room |

### Bookings

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/bookings` | Tenant | Request a room. Checks the date, availability and the property's gender rule |
| GET | `/bookings/me` | Tenant | Own bookings |
| GET | `/bookings/owner` | Owner, admin | Bookings for the caller's own properties |
| PATCH | `/bookings/:id/status` | See note | Approve, reject or cancel |
| PATCH | `/bookings/:id/move-out` | Property owner, admin | End a stay and free the bed |

Only the property owner or an admin can approve or reject, and only while the booking is pending. Only the tenant or an admin can cancel, while it is pending or approved. A move-out date cannot be in the future or before the move-in date.

### Complaints and notifications

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/complaints` | Signed in | Report an issue |
| GET | `/complaints/me` | Signed in | Own reports |
| GET | `/notifications` | Signed in | Latest notifications and unread count. `limit` from 1 to 50, default 20 |
| PATCH | `/notifications/read-all` | Signed in | Mark all as read |
| PATCH | `/notifications/:id/read` | Signed in | Mark one as read |

### Admin

Every endpoint here requires the admin role.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/admin/kpis` | KPI figures. Formulas are in the [PRD](PRD.md#6-kpis-and-how-each-is-calculated) |
| GET | `/admin/demand` | Occupancy and demand by city and room type |
| GET | `/admin/users` | All users |
| GET | `/admin/users/:id/document` | Download the uploaded ID |
| PATCH | `/admin/users/:id/verify` | Set the ID verification status |
| PATCH | `/admin/users/:id/status` | Activate or deactivate an account |
| GET | `/admin/properties` | All properties with rooms and amenities, pending first |
| PATCH | `/admin/properties/:id/approval` | Approve, reject or return to pending |
| GET | `/admin/amenities` | All amenities |
| POST | `/admin/amenities` | Add an amenity |
| DELETE | `/admin/amenities/:id` | Remove an amenity |
| PATCH | `/admin/amenity-categories` | Rename a category, or merge it into another |
| GET | `/admin/complaints` | All complaints |
| PATCH | `/admin/complaints/:id` | Update status or admin notes |

### Errors

Errors return a `message`. Some also return a `code` that the web app acts on, such as `EMAIL_NOT_VERIFIED` or `RATE_LIMITED`.

| Status | Meaning |
| --- | --- |
| 400 | Missing or invalid input |
| 401 | No token, a bad token, a deactivated account or wrong sign-in details |
| 403 | Wrong role, not the owner, a gender rule, or signing in to a deactivated or unverified account |
| 404 | Not found |
| 409 | Email already registered, a duplicate booking request or a duplicate amenity |
| 413 | Request body over 100 KB, or an ID over 5 MB |
| 429 | Too many requests |
| 500 | Unexpected error |
| 502 | The verification email could not be sent on a resend |

## Environment variables

Names only. Real values belong in the untracked `.env` file or in the hosting provider's settings, never in the repository.

### API

Read from `.env` at the project root. Variables already set in the shell or by the host take priority over the file.

| Name | Purpose | Required in production |
| --- | --- | --- |
| `NODE_ENV` | `production` turns on the startup check and hides internal errors | Yes |
| `PORT` | API port, 4000 by default | No |
| `DATABASE_URL` | PostgreSQL connection string | Yes |
| `JWT_SECRET` | Signs tokens and protects email codes. At least 32 random characters | Yes |
| `JWT_EXPIRES_IN` | Token lifetime, `7d` by default | No |
| `DOCUMENT_KEY` | Encrypts uploaded ID documents. At least 32 random characters, different from `JWT_SECRET`. Never change it later, or stored documents can no longer be opened | Yes |
| `CLIENT_URL` | The web app's address, used for CORS and email links. One address, no trailing slash | Yes |
| `BREVO_API_KEY` | Brevo key. When empty in development, emails are printed in the terminal | Yes |
| `MAIL_FROM_EMAIL` | A sender verified in Brevo | Yes |
| `MAIL_FROM_NAME` | Sender and app name in emails, `CoLiving` by default | No |
| `TRUST_PROXY` | Number of proxies in front of the API, so rate limits see the real visitor | Set to `1` behind a host's proxy |
| `RATE_LIMIT` | `off` disables rate limits, for local test scripts only | Leave on |

The API refuses to start in production if a required value is missing, or if `JWT_SECRET` is too short or looks like a placeholder. It does not check `TRUST_PROXY`.

### Web app

| Name | Purpose |
| --- | --- |
| `VITE_API_URL` | API address including `/api`. Defaults to `http://localhost:4000/api` |
| `VITE_SHOW_DEMO_ACCOUNTS` | `true` shows the demo sign-in buttons in a production build. Not listed in `.env.example` |

Vite puts these values into the public JavaScript when it builds, so never store a secret in a `VITE_` variable. A change needs a new build.

> [!IMPORTANT]
> The web app does **not** read the root `.env`, even though `.env.example` lists `VITE_API_URL`. To change it locally, create `apps/web/.env.local` or set it in the shell. The default is correct for normal local use.

## Setup and run

The [README](../README.md#run-it-locally) has the full step-by-step setup. This section covers the details behind it.

**Requirements**

- Node.js 22 or newer. The `helmet` 9 package requires it.
- PostgreSQL. Checked on version 16. The project is reported to run on 18.

**What runs where**

| Service | Address |
| --- | --- |
| Web app, `npm run dev` | `http://127.0.0.1:5173` |
| API | `http://localhost:4000` |
| Built web app, `npm run preview -w apps/web` | `http://127.0.0.1:4173` |

**The browser address must match `CLIENT_URL`.** The API accepts browser requests from that one address. With the default settings, sign-in works from `http://127.0.0.1:5173` and is blocked from `http://localhost:5173`. To use the preview build, set `CLIENT_URL` to its address and restart the API.

**Resetting demo data.** `db:seed` does nothing when the database already has users, so running it again does not reset anything. To start again, stop the app and recreate the local database. This deletes everything in it:

```bash
psql -U postgres -c "DROP DATABASE coliving_db" -c "CREATE DATABASE coliving_db"
npm run db:migrate -w apps/api
npm run db:seed -w apps/api
```

**Email in development.** With `BREVO_API_KEY` empty, codes and notification emails are printed in the API terminal. Notification emails are never sent to addresses ending in `.local`, `.test`, `.example`, `.invalid` or `.localhost`, which covers the demo accounts. Sign-up codes do not have this filter, so do not sign up with a made-up address while a real key is set.

## Testing

```bash
npm test
```

This runs Vitest with Supertest: 77 tests in 9 files, all passing. No database server or `.env` file is needed.

| File | Covers | Tests |
| --- | --- | --- |
| `compatibility.test.js` | Roommate score | 2 |
| `demand.test.js` | Demand levels | 5 |
| `health.test.js` | Health endpoint | 1 |
| `notifications.test.js` | Who is notified and the wording | 7 |
| `otp.test.js` | Email codes | 5 |
| `password.test.js` | Password reset and change | 26 |
| `requirements.test.js` | Account access, listing review, filters, booking rules, ID documents, amenity categories, scoring | 16 |
| `verification.test.js` | ID decision notifications | 7 |
| `security.test.js` | Headers, bad input, production settings check | 8 |

**Not covered by automated tests:** the web app, the KPI queries and most sign-in routes. There is no linting or continuous integration set up in the repository.

For this document, these were also run by hand against a local database: migrating and seeding twice, booking, approval, move-out, notifications, role refusals, the sign-in rate limit, and the production startup check.

## Security

| Area | Measure |
| --- | --- |
| Passwords | Hashed with bcrypt (cost 10). Minimum 6 characters |
| Sessions | Signed JSON Web Token, 7 days by default. The account is read on every request, so deactivating a user or changing their role takes effect at once |
| ID documents | Encrypted with AES-256-GCM, checked by file content, downloadable by admins only |
| Roles | Checked by the API on every protected route, with ownership checks for properties, rooms and bookings |
| Sign-up | Admin accounts cannot be created through the API |
| Email codes | 6 random digits, 10-minute life, 5 attempts, 60 seconds between codes. Stored as a keyed hash |
| Account privacy | Sign-in gives the same answer for an unknown email and a wrong password. There are exceptions, listed under [Known limitations](#known-limitations) |
| Browser access | CORS limited to `CLIENT_URL` |
| HTTP headers | `helmet` defaults |
| Input | 100 KB body limit (5 MB for an ID upload), and SQL parameters for all user input |
| Email content | User text is escaped before it goes into HTML email |
| Errors | Internal details are hidden in production |
| Settings | The API will not start in production with missing or weak settings |

**Rate limits**

| Action | Limit | Counted by |
| --- | --- | --- |
| Failed sign-ins | 10 in 15 minutes | Network address and email |
| All sign-ins | 50 in 15 minutes | Network address |
| Sign-ups | 10 in 60 minutes | Network address |
| Code checks | 15 in 15 minutes | Network address |
| Code resends | 5 in 15 minutes | Network address |
| Password reset codes | 5 in 15 minutes, and 5 in 60 minutes per email | Network address, email |
| Password reset attempts | 15 in 15 minutes | Network address |
| Wrong current passwords | 10 in 15 minutes | User |
| ID uploads | 10 in 15 minutes | User |
| All API requests | 900 in 15 minutes | Network address |

Counts are kept in the API's memory. They reset on restart and are not shared between several API instances.

On 30 December 2026, `npm audit` reported no known issues.

## Deployment

> [!NOTE]
> Nothing has been deployed yet. The commands were tested locally in production mode. The steps on the Neon, Render and Vercel websites come from their documentation and are **not checked**.

Deploy in this order: database, API, web app. Then connect the two addresses.

### 1. Database on Neon

1. Create a project and copy the **direct** connection string. Neon recommends the direct one for migrations, and the pooled one (with `-pooler` in the host name) for the running app.
2. If the string ends in `sslmode=require`, change that part to `sslmode=verify-full`. The current `pg` library treats both the same and prints a warning for `require`.
3. From your computer, set the connection string for this terminal only, then create the tables and demo data.

   macOS or Linux:

   ```bash
   export DATABASE_URL="<direct connection string>"
   npm run db:migrate -w apps/api
   npm run db:seed -w apps/api
   ```

   Windows PowerShell:

   ```powershell
   $env:DATABASE_URL="<direct connection string>"
   npm run db:migrate -w apps/api
   npm run db:seed -w apps/api
   ```

4. **Change the admin password straight away.** The seed gives every demo account the same password, and it is public in the source code. Create a hash for a new, strong password:

   ```bash
   node -e "import('bcryptjs').then(b => b.default.hash(process.argv[1], 10)).then(console.log)" "<new password>"
   ```

   Then run this in Neon's SQL editor:

   ```sql
   UPDATE users SET password_hash = '<hash>' WHERE email = 'admin@coliving.local';
   ```

   The demo owner and tenant accounts stay open to anyone who reads the code. Change or deactivate them too if real people will use the site.

5. Close that terminal, so later commands do not reach the hosted database.

The seed is the only built-in way to create an admin account.

### 2. API on Render

Create a web service from the repository.

| Setting | Value |
| --- | --- |
| Root directory | Leave empty, because the lockfile is at the repository root |
| Build command | `npm ci` |
| Start command | `npm start -w apps/api` |
| Health check path | `/api/health` |

Set these environment variables: `NODE_ENV` to `production`, `TRUST_PROXY` to `1`, `NODE_VERSION` to a version 22 or newer, plus `DATABASE_URL` (pooled), `JWT_SECRET`, `DOCUMENT_KEY`, `CLIENT_URL`, `BREVO_API_KEY` and `MAIL_FROM_EMAIL`. Render provides `PORT`.

`CLIENT_URL` is needed before the API will start. Use the address you expect from Vercel, and correct it in step 4 if it differs.

Generate a new `JWT_SECRET` and a separate `DOCUMENT_KEY` for production, running this once for each:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

After deploying, confirm that rate limits count visitors separately. The right `TRUST_PROXY` number depends on the host's proxy setup, and `1` is **not checked** on Render.

### 3. Web app on Vercel

1. `apps/web/vercel.json` is already in the repository. It sends every address to the app, so refreshing a page such as `/spaces` works.
2. Import the repository and set the root directory to `apps/web`. The build command is `npm run build` and the output folder is `dist`.
3. Set `VITE_API_URL` to the Render address followed by `/api`.
4. For a review demo only, set `VITE_SHOW_DEMO_ACCOUNTS` to `true` to show the demo buttons.

### 4. Connect and check

1. Set `CLIENT_URL` on Render to the exact Vercel address, starting with `https://` and with no trailing slash. Vercel preview addresses will not work with the API, because only one address is allowed.
2. Open `/api/health` on the Render address.
3. On the live site, refresh `/spaces`, sign up with a real email address, and go through booking, approval and move-out.
4. Confirm that the admin account rejects the old demo password.

**Free plan:** Render stops a free service after 15 minutes without traffic, and waking it takes about a minute. Open the site shortly before a demo.

Provider references: [Neon connection strings](https://neon.com/docs/connect/connection-pooling), [Render first deploy](https://render.com/docs/your-first-deploy), [Render environment variables](https://render.com/docs/environment-variables), [Render Node version](https://render.com/docs/node-version), [Vite on Vercel](https://vercel.com/docs/frameworks/frontend/vite).

## Known limitations

- Names and lifestyle details of tenants are public, through roommate profiles and the current residents of a property.
- Some replies reveal that an email is registered: sign-up for a confirmed account, sign-in for a deactivated account, and a repeated code request for an unconfirmed account.
- Changing or resetting a password does not end sessions that are already open.
- Tokens are kept in `localStorage`, so a script injected into the page could read them.
- Admin notes on complaints and owner notes on bookings can be sent to the API, but no page has a field for them.
- Listings, users and complaints are returned in full, without paging.
