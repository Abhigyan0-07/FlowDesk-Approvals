import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
const credentials = (role: string) => ({
  email: role + "@flowdesk.example",
  password: process.env.DEMO_PASSWORD!,
});
test("API permissions, concurrency, RLS and history", async ({
  request,
  playwright,
  baseURL,
}) => {
  const reviewer = await playwright.request.newContext({ baseURL });
  expect((await request.get("/api/requests")).status()).toBe(401);
  for (const [ctx, role] of [
    [request, "creator"],
    [reviewer, "reviewer"],
  ] as const)
    expect(
      (await ctx.post("/api/login", { data: credentials(role) })).status(),
    ).toBe(200);
  const path = "/api/requests";
  const data = {
    title: "Software renewal",
    description: "Please renew the annual subscription.",
  };
  expect((await reviewer.post(path, { data })).status()).toBe(403);
  expect(
    (
      await request.post(path, { data: { ...data, status: "APPROVED" } })
    ).status(),
  ).toBe(422);
  const created = await request.post(path, { data });
  expect(created.status()).toBe(201);
  const { id } = await created.json();
  const url = path + "/" + id;
  expect((await reviewer.get(url)).status()).toBe(404);
  const db = createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_ANON_KEY!,
  );
  const {
    data: { user },
  } = await db.auth.signInWithPassword(credentials("creator"));
  expect(user).toBeTruthy();
  expect(
    (await db.from("profiles").update({ role: "REVIEWER" }).eq("id", user!.id))
      .error?.code,
  ).toBe("42501");
  expect(
    (
      await db.rpc("write_request", {
        actor: user!.id,
        item: id,
        target: "SUBMITTED",
        expected: 1,
      })
    ).error,
  ).toBeTruthy();
  expect(
    (
      await request.post(url, { data: { target: "APPROVED", version: 1 } })
    ).status(),
  ).toBe(403);
  expect(
    (
      await request.post(url, { data: { target: "SUBMITTED", version: 1 } })
    ).ok(),
  ).toBeTruthy();
  const race = await Promise.all(
    ["APPROVED", "REJECTED"].map((target) =>
      reviewer.post(url, { data: { target, version: 2 } }),
    ),
  );
  expect(race.map((r) => r.status()).sort()).toEqual([200, 409]);
  expect(
    (
      await request.post(url, { data: { target: "CANCELLED", version: 3 } })
    ).status(),
  ).toBe(409);
  expect((await (await request.get(url)).json()).history).toHaveLength(3);
  for (const submit of [true, false]) {
    const next =
      path + "/" + (await (await request.post(path, { data })).json()).id;
    if (submit)
      expect(
        (
          await request.post(next, {
            data: { target: "SUBMITTED", version: 1 },
          })
        ).ok(),
      ).toBeTruthy();
    expect(
      (
        await request.post(next, {
          data: { target: "CANCELLED", version: submit ? 2 : 1 },
        })
      ).ok(),
    ).toBeTruthy();
    expect((await reviewer.get(next)).status()).toBe(404);
  }
  await reviewer.dispose();
});
test("demonstration", async ({ page }) => {
  page.on("dialog", (d) => d.accept());
  const pause = () => page.waitForTimeout(1300);
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  async function login(role: string) {
    await page.goto("/login");
    await page.getByLabel("Email address").fill(credentials(role).email);
    await page.getByLabel("Password").fill(credentials(role).password);
    await button("Sign in");
    await expect(
      page.getByRole("heading", {
        name: role === "creator" ? "My requests" : "Review queue",
      }),
    ).toBeVisible();
    await pause();
  }
  async function logout() {
    await button("Sign out");
    await page.waitForURL("**/login");
  }
  const title = "Product research workshop";
  const row = page.getByRole("button").filter({ hasText: title }).first();
  await login("creator");
  await button("New request");
  await page.getByLabel("Title", { exact: true }).fill(title);
  await page
    .getByLabel("Description")
    .fill(
      "Please approve two seats for the customer interview workshop in May.",
    );
  await pause();
  await button("Save draft");
  await pause();
  await row.click();
  await pause();
  await button("Submit");
  await expect(row).toContainText("Submitted");
  await pause();
  await logout();
  await login("reviewer");
  await row.click();
  await page
    .getByLabel("Review comment")
    .fill("Approved from the training budget.");
  await pause();
  await button("Approve");
  await expect(row).toHaveCount(0);
  await button("History");
  await pause();
  await row.click();
  await expect(page.getByRole("dialog")).toContainText(
    "Approved from the training budget.",
  );
  await pause();
  await button("Close");
  await logout();
  await login("creator");
  await page.getByLabel("Search requests").fill("workshop");
  await expect(row).toContainText("Approved");
  await row.click();
  await pause();
  await pause();
  await button("Close");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByText("My requests").last()).toBeVisible();
  expect(
    await page.evaluate(() => document.body.scrollWidth),
  ).toBeLessThanOrEqual(390);
});
