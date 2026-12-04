# EduTracker backend

The API for EduTracker, a result-card system for schools, built for a real school. It also serves the built frontend, so the app and the API share one address.

Node 22, Express 5, Prisma 6, PostgreSQL, Zod, TypeScript (ESM).

**Demo:** https://edutracker-demo.onrender.com (made-up data; click "Fill in" on the sign-in page)
**Frontend repo:** https://github.com/farahShabbirButt/EduTracker

## Run it locally

You need Node 22 and a PostgreSQL database.

```bash
cp .env.example .env     # set DATABASE_URL, JWT_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD
npm ci
npx prisma generate
npx prisma migrate dev   # creates the tables in the edu_tracker schema
npx prisma db seed       # creates the admin user and the school row
npm run start:local      # http://localhost:5000
```

- Keep `?schema=edu_tracker` on `DATABASE_URL`. A migration names that schema.
- `SEED_DEV_DATA=true` also adds sample grade bands and classes, and **wipes existing ones**. Never use it on live data.
- `DEMO_MODE=true` makes a public demo copy: it writes a made-up school into an empty database on every start, blocks changing the login, and resets every few hours. It refuses to run on a database that holds any other school. See `DEPLOYMENT.md`, section 10.
- Run the frontend next to it: see the frontend repo's README.

## Commands

| Command | What it does |
|---|---|
| `npm run start:local` | Compile on change and run with nodemon |
| `npm run build:prod` | Compile to `dist/` |
| `npm run lint` | Prettier check and ESLint (run before a pull request) |
| `npm run lint-and-fix` | The same, fixing what it can |
| `npm run build:render` / `npm run start:render` | What Render runs. Start applies pending migrations first |
| `npx prisma migrate dev --name <what>` | Create a migration after editing `prisma/schema.prisma` |
| `bash scripts/backup-db.sh` / `scripts/restore-db.sh` | Back up and restore the database. See the operations doc |

There are no automated tests. Changes are checked by hand and in a browser.

## How the code is laid out

- `src/modules/<name>/`: one folder per area (class, student, test, studentScore, report, ...), each with a controller, service, routes, Zod validation, messages and types, exported through `index.ts`.
- `src/middleware/`: sign-in check, request validation, rate limits, security headers, serving the frontend, logging.
- `src/lib/`: settings (`env.ts`), email, Prisma client, import helpers.
- `prisma/`: the schema, migrations and the seed.

The rules the code follows (response format, `externalId` UUIDs, soft deletes, uniqueness, imports) are in `CLAUDE.md`.

## Documentation

The full set is in `eduTrackerDocs/`, next to this repo on the owner's computer:

- **Architecture and operations**: how it is deployed, settings, backups, restore, what to do when something breaks.
- **API reference**: every route and its request and response.
- **Privacy and data**: what is stored and who can reach it.
- **Handover guide**: for a school's admin and teachers.
- `DEPLOYMENT.md` (in this repo): step-by-step setup of a new copy on Render, Neon and Brevo.

## Deploying

Merging to `main` deploys on Render by itself. The build also fetches the frontend's `main` branch. Merging only the frontend changes nothing until the next backend deploy or a Manual Deploy in Render.

## License

None yet. Until one is added, the code is all rights reserved.
