import { configDefaults, defineConfig } from "vitest/config";

const dbTests = ["src/**/*.db.test.ts", "scripts/**/*.db.test.ts"];

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    environment: "node",
    passWithNoTests: true,
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          include: ["src/**/*.test.ts"],
          exclude: [...configDefaults.exclude, ...dbTests],
        },
      },
      {
        extends: true,
        test: {
          name: "db",
          include: dbTests,
          globalSetup: ["src/test/db-setup.ts"],
          setupFiles: ["src/test/close-db.ts"],
          testTimeout: 60_000,
          env: {
            DATABASE_URL: "postgres://app_user:app_user@localhost:5433/entrepreneur_test",
            BETTER_AUTH_SECRET: "test-secret-that-is-at-least-32-characters",
            BETTER_AUTH_URL: "http://localhost:3000",
          },
        },
      },
    ],
  },
});
