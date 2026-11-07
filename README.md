# 1Т Підприємець

Заміна 1С 7.7 «Торговля+Склад»: облік товару за FIFO, склади, каса і взаєморозрахунки.

## Стек

- Next.js (App Router), React, TypeScript
- PostgreSQL + Drizzle ORM (драйвер `postgres`)
- Better Auth + plugin organizations (тенант = організація)
- Mantine, mantine-datatable
- Zod, next-intl, decimal.js
- Vitest, Prettier
- Node.js 24, pnpm, Docker (Cloud Run)

## Локальний запуск

```bash
pnpm install
cp .env.example .env.local   # заповнити BETTER_AUTH_SECRET: pnpm exec auth secret
pnpm db:up                   # Postgres у Docker на порту 5433
pnpm db:migrate
pnpm admin:create --email you@example.com --password <пароль> --name "Ім'я"
pnpm dev
```

Листи (відновлення пароля, зміна email) поки не відправляються: їх текст і посилання видно в консолі `pnpm dev`.

## Команди

| Команда                             | Що робить                                                        |
| ----------------------------------- | ---------------------------------------------------------------- |
| `pnpm dev`                          | Dev-сервер на http://localhost:3000                              |
| `pnpm build`                        | Production-збірка (`output: standalone`)                         |
| `pnpm lint` / `pnpm typecheck`      | ESLint / перевірка типів                                         |
| `pnpm format` / `pnpm format:check` | Відформатувати код Prettier / перевірити формат                  |
| `pnpm test`                         | Vitest                                                           |
| `pnpm db:generate`                  | Створити SQL-міграцію зі змін у `src/db/schema`                  |
| `pnpm db:migrate`                   | Застосувати міграції до `DATABASE_URL`                           |
| `pnpm db:studio`                    | Drizzle Studio                                                   |
| `pnpm admin:create`                 | Створити адміністратора (`--email`, `--password`, `--name`)      |
| `pnpm auth:generate`                | Оновити `src/db/schema/auth.ts` після зміни плагінів Better Auth |

## Структура

- `src/app/(public)` — `/`, `/login`, `/forgot-password`, `/reset-password`
- `src/app/admin` — адмінка: фірми і користувачі (тільки роль `admin`)
- `src/app/app` — кабінет клієнта його фірми
- `src/lib/session.ts` — перевірка доступу: `requireAdmin()`, `requireTenant()`
- `src/proxy.ts` — без cookie сесії перенаправляє `/admin` і `/app` на `/login`
- `src/db` — клієнт Drizzle і схема таблиць
- `src/lib/auth.ts`, `src/lib/auth-client.ts` — Better Auth на сервері і в браузері
- `src/i18n/request.ts`, `messages/uk.json` — переклади
- `drizzle/` — SQL-міграції
