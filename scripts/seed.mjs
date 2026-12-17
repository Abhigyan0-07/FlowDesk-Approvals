import { createClient } from "@supabase/supabase-js";
const {
  SUPABASE_URL: url,
  SUPABASE_SERVICE_ROLE_KEY: key,
  DEMO_PASSWORD: password,
} = process.env;
if (!password || password.length < 14)
  throw Error("Set a strong DEMO_PASSWORD");
if (!url.startsWith("http://127.0.0.1:") && process.env.ISOLATED_DEMO !== "yes")
  throw Error("Use only an isolated demo project");
const db = createClient(url, key, { auth: { persistSession: false } });
async function check(promise) {
  const { data, error } = await promise;
  if (error) throw error;
  return data;
}
async function account(role, full_name) {
  const { user } = await check(
    db.auth.admin.createUser({
      email: role + "@flowdesk.example",
      password,
      email_confirm: true,
      user_metadata: { full_name },
    }),
  );
  if (role === "reviewer")
    await check(
      db
        .from("profiles")
        .update({ role: "REVIEWER", updated_at: new Date().toISOString() })
        .eq("id", user.id)
        .select()
        .single(),
    );
  return user.id;
}
const actor = await account("creator", "Alex Morgan"),
  reviewer = await account("reviewer", "Jordan Lee");
for (const [heading, body, state] of [
  [
    "Design conference travel",
    "Train tickets for the design conference in March.",
    "REJECTED",
  ],
  [
    "Cloud sandbox access",
    "Read access to the staging environment for QA.",
    "APPROVED",
  ],
  [
    "Annual leave",
    "I would like to take leave from 12 to 15 April.",
    "SUBMITTED",
  ],
  [
    "Monitor stand",
    "A height adjustable stand for the shared desk.",
    "CANCELLED",
  ],
  [
    "Figma team subscription",
    "One editor seat for the product team.",
    "APPROVED",
  ],
  [
    "Laptop replacement",
    "The battery no longer holds a charge. Please approve a replacement.",
    "SUBMITTED",
  ],
  [
    "Accessibility training",
    "Online workshop for accessible web applications.",
    "DRAFT",
  ],
]) {
  const item = await check(db.rpc("write_request", { actor, heading, body }));
  if (state === "DRAFT") continue;
  await check(
    db.rpc("write_request", {
      actor,
      item,
      target: state === "CANCELLED" ? state : "SUBMITTED",
      expected: 1,
    }),
  );
  if (["APPROVED", "REJECTED"].includes(state))
    await check(
      db.rpc("write_request", {
        actor: reviewer,
        item,
        target: state,
        expected: 2,
      }),
    );
}
console.log("Demo ready");
