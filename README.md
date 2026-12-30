# Co-Living Space Platform

A web app for finding shared rooms, matching with compatible roommates and managing co-living properties. Tenants, owners and admins each get their own tools.

- **Tenants** browse approved spaces, see how well they match the current roommates, and request a room.
- **Owners** list properties and rooms, approve requests and record move-outs.
- **Admins** approve listings, verify IDs, handle complaints and follow the KPIs.

Rent and deposits are shown for information only. The app does not take payments.

## Documentation

- [Product requirements](docs/PRD.md): goals, roles, features, KPIs, scope and Phase 2
- [Technical documentation](docs/TECHNICAL.md): architecture, database, API, security and deployment

## Built with

| Part | Technology |
| --- | --- |
| Web app (`apps/web`) | React 19, Vite 6, Tailwind CSS 4, React Router 7 |
| API (`apps/api`) | Node.js, Express 4, JSON Web Tokens |
| Database | PostgreSQL |
| Email | Brevo |
| Tests | Vitest and Supertest |

## Run it locally

You need **Node.js 22 or newer**, npm and a running **PostgreSQL** server.

1. Clone the repository and install the packages.

   ```bash
   git clone https://github.com/Dev-Saroor-Anwar/Co-Living-Space-Platform.git
   cd Co-Living-Space-Platform
   git checkout develop
   npm install
   ```

2. Create an empty database.

   ```bash
   psql -U postgres -c "CREATE DATABASE coliving_db"
   ```

3. Copy the example settings, then open `.env` and set `DATABASE_URL` and `JWT_SECRET`.

   ```bash
   cp .env.example .env
   ```

   Leave `BREVO_API_KEY` empty. Verification codes are then printed in the terminal instead of being emailed.

4. Create the tables and add demo data.

   ```bash
   npm run db:migrate -w apps/api
   npm run db:seed -w apps/api
   ```

5. Start the web app and the API together.

   ```bash
   npm run dev
   ```

Open **http://127.0.0.1:5173**. Use that exact address: with the default settings, sign-in fails from `http://localhost:5173`. The API runs at `http://localhost:4000`, and `http://localhost:4000/api/health` shows whether it is up.

### Demo accounts

| Role | Email |
| --- | --- |
| Admin | `admin@coliving.local` |
| Owner | `arjun.owner@coliving.local`, `meera.owner@coliving.local` |
| Tenant | `ananya@coliving.local`, `rohan@coliving.local`, `sara@coliving.local`, `kabir@coliving.local` |

They share one demo password, set in [`apps/api/src/db/seed.js`](apps/api/src/db/seed.js). In development, the Tenant and Owner buttons on the sign-in page fill it in for you.

> [!WARNING]
> The demo password is public. If you seed a hosted database, [change the admin password](docs/TECHNICAL.md#1-database-on-neon) before sharing the site.

## Commands

Run these from the project root.

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the web app and the API |
| `npm run dev:web` / `npm run dev:api` | Starts only one of them |
| `npm test` | Runs the API tests. No database needed |
| `npm run build` | Builds the web app into `apps/web/dist` |
| `npm run db:migrate -w apps/api` | Creates or updates the tables. Safe to run again |
| `npm run db:seed -w apps/api` | Adds demo data, only if there are no users yet |

The two database commands need the `-w apps/api` part.

## Project structure

```text
.
├── apps/
│   ├── api/           Express API
│   │   ├── src/       Routes, middleware, services and database files
│   │   └── test/      Tests
│   └── web/           React web app
│       └── src/       Pages, components and the API helper
├── docs/              Product and technical documentation
├── .env.example       Every setting the API reads, with safe placeholders
└── package.json       Shared commands
```

## Branches

Work happens on a branch created from `develop` and is merged back into `develop` through a pull request. `main` receives `develop` on release day.
