import { execSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
const status = execSync("npx supabase status -o env", { encoding: "utf8" });
const env = Object.fromEntries(
  [...status.matchAll(/^(\w+)="([^"]*)"/gm)].map((m) => [m[1], m[2]]),
);
if (!env.API_URL || !env.ANON_KEY || !env.SERVICE_ROLE_KEY)
  throw Error("Start Supabase first");
writeFileSync(
  ".env.local",
  [
    "SUPABASE_URL=" + env.API_URL,
    "SUPABASE_ANON_KEY=" + env.ANON_KEY,
    "SUPABASE_SERVICE_ROLE_KEY=" + env.SERVICE_ROLE_KEY,
    "DEMO_PASSWORD=" + randomBytes(18).toString("hex"),
    "AI_API_KEY=",
  ].join("\n"),
  { flag: "wx" },
);
