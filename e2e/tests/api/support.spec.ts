import { test, expect } from "@playwright/test";
import { E2E_URLS } from "../../support/env";
import { bearer, createActor, type Actor } from "../../support/users";
import { asPlatformAdmin } from "../../support/admin";

test.describe("Support requests", () => {
  let user: Actor;

  test.beforeEach(async ({ playwright }) => {
    user = await createActor(playwright, { displayName: "Support Seeker" });
  });

  test.afterEach(async () => {
    await user.api.dispose();
  });

  const send = (data: Record<string, unknown>) => user.api.post("/api/support/queries", { headers: bearer(user.token), data });

  test("a signed-in user raises a request, the admin answers it and the user reads the answer", async ({ playwright }) => {
    const created = await send({ subject: "Stickers not delivered", message: "I ordered three days ago and nothing has arrived yet." });
    expect(created.status(), await created.text()).toBe(201);
    const id: string = (await created.json()).query.id;

    const before = (await (await user.api.get("/api/support/queries", { headers: bearer(user.token) })).json()).queries;
    expect(before).toEqual([expect.objectContaining({ id, status: "OPEN", reply: null })]);

    await asPlatformAdmin(playwright, async (adminApi, headers) => {
      const listed = (await (await adminApi.get("/api/admin/queries", { headers })).json()) as { id: string; name: string; phoneNumber: string }[];
      expect(listed.find((query) => query.id === id)).toMatchObject({ name: "Support Seeker", phoneNumber: user.user.phoneNumber });
      const resolved = await adminApi.patch(`/api/admin/queries/${id}/resolve`, { headers, data: { reply: "Your parcel left today with TCS." } });
      expect(resolved.status(), await resolved.text()).toBe(200);
    });

    const after = (await (await user.api.get("/api/support/queries", { headers: bearer(user.token) })).json()).queries;
    expect(after[0]).toMatchObject({ id, status: "RESOLVED", reply: "Your parcel left today with TCS." });
  });

  test("requests are validated, private to their owner, and limited while many are open", async ({ playwright }) => {
    expect((await send({ subject: "x", message: "too short" })).status()).toBe(400);
    expect((await send({ subject: "Valid title", message: "A proper description of the problem.", email: "not-an-email" })).status()).toBe(400);

    const anonymous = await playwright.request.newContext({ baseURL: E2E_URLS.backend });
    expect((await anonymous.post("/api/support/queries", { data: { subject: "Hello there", message: "Anonymous attempt to send." } })).status()).toBe(401);
    await anonymous.dispose();

    for (let i = 0; i < 5; i++) expect((await send({ subject: `Request ${i}`, message: "Something needs attention here." })).status()).toBe(201);
    expect((await send({ subject: "One too many", message: "Something else needs attention." })).status()).toBe(429);

    const other = await createActor(playwright, { displayName: "Someone Else" });
    expect((await (await other.api.get("/api/support/queries", { headers: bearer(other.token) })).json()).queries).toHaveLength(0);
    await other.api.dispose();
  });
});
