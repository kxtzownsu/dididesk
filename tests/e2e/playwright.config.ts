import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./scenarios",
  testMatch: "*.e2e.ts",
  timeout: 45_000,
  expect: { timeout: 10_000 },
  reporter: [["list"]],
  workers: 4,
  use: {
    channel: "chrome",
    headless: true,
    launchOptions: {
      args: [
        "--autoplay-policy=no-user-gesture-required",
        "--disable-features=WebRtcHideLocalIpsWithMdns",
      ],
    },
  },
  projects: [
    {
      name: "scenarios",
      outputDir: "./test-results/scenarios",
      testIgnore: "latency.e2e.ts",
      fullyParallel: true,
    },
    {
      name: "latency",
      outputDir: "./test-results/latency",
      testMatch: "latency.e2e.ts",
      workers: 1,
    },
  ],
});
