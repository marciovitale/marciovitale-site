import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
      "server-only": path.resolve(import.meta.dirname, "tests/fixtures/server-only.ts"),
    },
  },
  test: {
    include: ["tests/unit/**/*.test.ts", "tests/integration/**/*.test.ts"],
    environment: "node",
    pool: "forks",
    fileParallelism: false,
    testTimeout: 60_000,
    hookTimeout: 60_000,
    globalSetup: ["tests/fixtures/global-setup.ts"],
    env: {
      NODE_ENV: "test",
      DATABASE_URL: process.env.TEST_DATABASE_URL ?? "postgres://postgres@localhost:5432/mvhub_test",
      AUTH_SECRET: "test-auth-secret-0123456789abcdef0123456789",
      TOKEN_ENCRYPTION_KEY: "dGVzdC1vbmx5LTMyLWJ5dGUta2V5LTAxMjM0NTY3ODk=",
      APP_URL: "http://localhost:3000",
      DB_POOL_MAX: "30",
    },
  },
});
