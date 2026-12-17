import { defineConfig } from "@playwright/test";
process.loadEnvFile(".env.local");
if (!process.env.SUPABASE_URL?.startsWith("http://127.0.0.1:"))
  throw Error("Local Supabase only");
export default defineConfig({
  testDir: "e2e",
  workers: 1,
  timeout: 90000,
  use: {
    baseURL: "http://127.0.0.1:3100",
    viewport: { width: 1440, height: 900 },
    video: { mode: "on", size: { width: 1440, height: 900 } },
  },
  webServer: {
    command: "npm run start -- -p 3100 -H 127.0.0.1",
    url: "http://127.0.0.1:3100/login",
  },
});
