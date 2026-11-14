import { test, expect } from "@playwright/test";
import { bearer, buildTestUser, createActor, signIn, type Actor } from "../../support/users";
import { E2E_URLS } from "../../support/env";
import { admitCar, createEvent, newDriverPhone } from "../../support/events";

/** The Copilot streams server-sent events; the offline logic answers in e2e, so results are deterministic. */
interface CopilotEvent {
  type: string;
  [key: string]: unknown;
}

async function ask(actor: Actor, eventId: string, question: string): Promise<{ status: number; events: CopilotEvent[]; text: string }> {
  const response = await actor.api.post(`/api/admin/events/${eventId}/copilot`, {
    headers: bearer(actor.token),
    data: { messages: [{ role: "user", text: question }] },
  });
  const raw = await response.text();
  const events = raw
    .split("\n\n")
    .filter((chunk) => chunk.startsWith("data: "))
    .map((chunk) => JSON.parse(chunk.slice(6)) as CopilotEvent);
  const text = events.flatMap((event) => (event.type === "text" ? [String(event.delta)] : [])).join("");
  return { status: response.status(), events, text };
}

test.describe("Copilot", () => {
  let organizer: Actor;

  test.beforeEach(async ({ playwright }) => {
    organizer = await createActor(playwright, { displayName: "Copilot Organizer" });
  });
  test.afterEach(async () => {
    await organizer.api.dispose();
  });

  test("answers from the event's real numbers, with a stats block, and says it is offline", async () => {
    const event = await createEvent(organizer, { rowSlotCounts: [5] });
    await admitCar(organizer, event.id, "LEA-4729");
    await admitCar(organizer, event.id, "LEB-1234");

    const { status, events, text } = await ask(organizer, event.id, "How many cars are inside?");
    expect(status).toBe(200);
    expect(events[0]).toMatchObject({ type: "meta", mode: "offline" });
    expect(text).toContain("2 of 5 spaces are taken (3 free)");
    expect(events.find((e) => e.type === "block")).toMatchObject({ block: { type: "stats" } });
    expect(events.filter((e) => e.type === "tool").map((e) => e.status)).toEqual(["running", "done"]);
    expect(events.at(-1)).toEqual({ type: "done" });
  });

  test("finds a car by plate and never reveals the driver's phone number", async () => {
    const event = await createEvent(organizer, { rowSlotCounts: [5] });
    const phone = newDriverPhone();
    await admitCar(organizer, event.id, "LEA-4729", phone);

    const { events, text } = await ask(organizer, event.id, "Where is LEA 4729 parked?");
    expect(text).toContain("A-1-01");
    const everything = JSON.stringify(events);
    expect(everything).not.toContain(phone);
    expect(everything).not.toContain(phone.slice(4));
  });

  test("a gatekeeper gets gate answers but is refused the incident feed; outsiders get nothing", async ({ playwright }) => {
    const event = await createEvent(organizer, { rowSlotCounts: [3] });
    const staffLogin = buildTestUser({ displayName: "Gate Keeper" });
    const created = await organizer.api.post(`/api/admin/events/${event.id}/staff`, {
      headers: bearer(organizer.token),
      data: { name: staffLogin.displayName, phoneNumber: staffLogin.phoneNumber, role: "GATEKEEPER", password: staffLogin.password },
    });
    expect(created.status(), await created.text()).toBe(201);
    const staff: Actor = { ...organizer, token: await signIn(organizer.api, staffLogin) };

    const incidents = await ask(staff, event.id, "Who is blocking an exit?");
    expect(incidents.events.find((e) => e.type === "tool" && e.status === "denied")).toBeTruthy();
    expect(incidents.text).toContain("don't have access");

    const stats = await ask(staff, event.id, "How many spaces are free?");
    expect(stats.text).toContain("spaces are taken");

    const outsider = await createActor(playwright, { displayName: "Nosy Outsider" });
    const refused = await outsider.api.post(`/api/admin/events/${event.id}/copilot`, {
      headers: bearer(outsider.token),
      data: { messages: [{ role: "user", text: "stats" }] },
    });
    expect(refused.status()).toBe(403);
    await outsider.api.dispose();
  });

  test("needs a signed-in user and a well-formed question", async ({ playwright }) => {
    const event = await createEvent(organizer, { rowSlotCounts: [2] });
    const anonymous = await playwright.request.newContext({ baseURL: E2E_URLS.backend });
    expect((await anonymous.post(`/api/admin/events/${event.id}/copilot`, { data: { messages: [{ role: "user", text: "hi" }] } })).status()).toBe(401);
    await anonymous.dispose();

    const post = (data: unknown) => organizer.api.post(`/api/admin/events/${event.id}/copilot`, { headers: bearer(organizer.token), data });
    expect((await post({})).status()).toBe(400);
    expect((await post({ messages: [] })).status()).toBe(400);
    expect((await post({ messages: [{ role: "assistant", text: "hello" }] })).status(), "last message must be a question").toBe(400);
    expect((await post({ messages: [{ role: "user", text: "x".repeat(1_001) }] })).status()).toBe(400);
  });

  test("the briefing summarises the event from its real numbers, offline here, and respects permissions", async ({ playwright }) => {
    const event = await createEvent(organizer, { rowSlotCounts: [5] });
    await admitCar(organizer, event.id, "LEA-4729");
    const url = `/api/admin/events/${event.id}/briefing`;

    const response = await organizer.api.get(url, { headers: bearer(organizer.token) });
    expect(response.status(), await response.text()).toBe(200);
    const { briefing } = (await response.json()).data;
    expect(briefing.source).toBe("FALLBACK");
    expect(briefing.headline).toContain("1 of 5 spaces are taken");
    expect(briefing.points.length).toBeLessThanOrEqual(4);

    const refreshed = await organizer.api.get(`${url}?refresh=1`, { headers: bearer(organizer.token) });
    expect(refreshed.status()).toBe(200);

    const outsider = await createActor(playwright, { displayName: "Nosy Outsider" });
    expect((await outsider.api.get(url, { headers: bearer(outsider.token) })).status()).toBe(403);
    const anonymous = await playwright.request.newContext({ baseURL: E2E_URLS.backend });
    expect((await anonymous.get(url)).status()).toBe(401);
    await anonymous.dispose();
    await outsider.api.dispose();
  });
});
