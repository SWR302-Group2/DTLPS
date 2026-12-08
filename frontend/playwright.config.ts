import { defineConfig } from "@playwright/test";

const isCI = Boolean(process.env.CI && process.env.CI !== "false");
const port = Number(process.env.E2E_PORT ?? 4173);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("E2E_PORT must be an integer between 1 and 65535.");
}

const baseURL = `http://127.0.0.1:${port}`;
const dist = "e2e/.output/dist";

export default defineConfig({
  testDir: "./e2e",
  outputDir: "./e2e/.output/test-results",
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  // The microphone and canvas tests depend on real-time browser events.
  workers: 1,
  timeout: 60_000,
  reporter: [
    ["list"],
    ["html", { outputFolder: "e2e/.output/report", open: "never" }],
  ],
  use: {
    browserName: "chromium",
    baseURL,
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  webServer: {
    command: `pnpm build --outDir ${dist} && pnpm preview --host 127.0.0.1 --port ${port} --strictPort --outDir ${dist}`,
    env: { VITE_AUTH_URL: `${baseURL}/__test-auth` },
    url: baseURL,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
