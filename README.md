# 1T Entrepreneur

A web replacement for the 1C 7.7 "Trade+Warehouse" (Торговля+Склад) accounting database. It tracks goods with FIFO batches, warehouses, the cash desk, and customer and supplier debts.

The user interface and printed forms are in Ukrainian only. All UI text lives in `messages/uk.json`.

## Stack

- Next.js (App Router, Cache Components), React, TypeScript
- PostgreSQL + Drizzle ORM (`postgres` driver)
- Better Auth with the admin and organization plugins (one organization = one tenant)
- Tailwind CSS 4, shadcn/ui components on Base UI, AG Grid Community, Lucide icons
- Zod, next-intl, decimal.js
- Vitest, ESLint, Prettier
- Node.js 24, pnpm, Docker (Cloud Run)

## Getting started

Requirements: Node.js 24 (see `.nvmrc`), pnpm, Docker.

```bash
pnpm install
cp .env.example .env.local   # set BETTER_AUTH_SECRET, e.g. from: pnpm exec auth secret
pnpm db:up                   # Postgres in Docker on port 5433
pnpm db:migrate
pnpm admin:create --email you@example.com --password <password> --name "Your Name"
pnpm dev
```

Open http://localhost:3000 and sign in with the admin account. Sign-up is closed: the admin creates organizations and their users in the admin area.

To get test data, create an organization in the admin area, then run `pnpm db:seed --org "<its name>"`. The data is made up.

The app connects to Postgres as `app_user`, a role without owner rights, so Row Level Security keeps organizations apart. Migrations run as the owner from `MIGRATION_DATABASE_URL`. Docker creates `app_user` only on a new volume; for an older volume run `docker compose exec -T postgres psql -U postgres -d entrepreneur < docker/postgres/app-role.sql` once.

Emails (password reset, email change) are not sent yet. Their text and links are printed in the `pnpm dev` console.

## Scripts

| Command                             | What it does                                                          |
| ----------------------------------- | --------------------------------------------------------------------- |
| `pnpm dev`                          | Dev server on http://localhost:3000                                   |
| `pnpm build`                        | Production build (`output: standalone`)                               |
| `pnpm lint` / `pnpm typecheck`      | ESLint / type check                                                   |
| `pnpm format` / `pnpm format:check` | Format the code with Prettier / check formatting                      |
| `pnpm test`                         | Unit tests (Vitest)                                                   |
| `pnpm test:db`                      | Database tests: recreate `entrepreneur_test` and run posting checks   |
| `pnpm db:up`                        | Start the local Postgres in Docker                                    |
| `pnpm db:generate`                  | Create an SQL migration from changes in `src/db/schema`               |
| `pnpm db:migrate`                   | Apply migrations to `MIGRATION_DATABASE_URL`                          |
| `pnpm db:seed --org <name>`         | Fill an organization with fake test data (`--reset` deletes it first) |
| `pnpm db:check --org <name>`        | Check that stock, batches, debts and cash add up                      |
| `pnpm db:studio`                    | Drizzle Studio                                                        |
| `pnpm admin:create`                 | Create an admin user (`--email`, `--password`, `--name`)              |
| `pnpm auth:generate`                | Regenerate `src/db/schema/auth.ts` after changing Better Auth plugins |

## Project structure

- `src/app/(public)` — landing page, sign-in, password reset
- `src/app/admin` — admin area (role `admin`): organizations and users
- `src/app/app` — client cabinet for the user's organization
- `src/components` — shared UI: app frame with the sidebar, logo, tables, status pages; `ui` has the shadcn/ui components, `form` the form fields, `grid` the AG Grid table with cards for phones
- `src/lib/session.ts` — access checks: `requireAdmin()`, `requireOrganization()`
- `src/lib/auth.ts`, `src/lib/auth-client.ts` — Better Auth on the server and in the browser
- `src/proxy.ts` — redirects `/admin` and `/app` to `/login` when there is no session cookie
- `src/db` — Drizzle client and table schema
- `src/app/globals.css` — colors, fonts and the AG Grid styles
- `src/i18n`, `messages/uk.json` — translations
- `drizzle/` — SQL migrations

## License

Copyright (c) 2026 Yurii Karpinets. All rights reserved.

The source code is public for viewing only. You may not use, copy, modify, distribute or host it without written permission. See [LICENSE](LICENSE).
