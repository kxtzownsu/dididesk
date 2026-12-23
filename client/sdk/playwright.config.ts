import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "test/browser",
  timeout: 30_000,
  fullyParallel: true,
  reporter: "list",
  use: {
    channel: "chrome",
    headless: true,
    permissions: ["microphone"],
    viewport: { width: 1000, height: 700 },
    launchOptions: {
      args: [
        "--allow-loopback-in-peer-connection",
        "--disable-features=WebRtcHideLocalIpsWithMdns",
      ],
    },
  },
});
