import { defineConfig, devices } from "@playwright/test";

// E2E contra um servidor já construído (pnpm build && pnpm start) ou BASE_URL de preview.
// CHROME_PATH permite usar um Chrome do sistema quando os browsers do Playwright não estão instalados.
const executablePath = process.env.CHROME_PATH || undefined;

/** WebGL por software no navegador headless (galeria virtual em 3D). */
const GL = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"];

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 30_000,
  use: { baseURL: process.env.BASE_URL ?? "http://localhost:3000", trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], launchOptions: { executablePath, args: GL } } },
    { name: "mobile", use: { ...devices["Pixel 7"], launchOptions: { executablePath, args: GL } } },
  ],
});
