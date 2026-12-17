import { afterEach, expect, test, vi } from "vitest";
import { extract } from "../src/server/extract";
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
const input = { prompt: "I need a laptop" };
const draft = { title: "Laptop", description: input.prompt };
function mock(content: unknown) {
  vi.stubEnv("AI_API_KEY", "test");
  vi.stubGlobal(
    "fetch",
    vi.fn(async () =>
      Response.json({
        choices: [{ message: { content: JSON.stringify(content) } }],
      }),
    ),
  );
}
test("extracts a validated preview", async () => {
  mock(draft);
  await expect(extract(input)).resolves.toEqual(draft);
});
test("rejects generated status injection", async () => {
  mock({ ...draft, status: "APPROVED" });
  await expect(extract(input)).rejects.toMatchObject({ status: 502 });
});
test("missing configuration returns a useful error", async () => {
  vi.stubEnv("AI_API_KEY", "");
  await expect(extract(input)).rejects.toMatchObject({ status: 503 });
});
