import { test, expect, type APIRequestContext } from "@playwright/test";
import { createActor, type Actor } from "../../support/users";
import { stickerOnNewVehicle } from "../../support/stickers";
import { waitForSms } from "../../support/otp";

const OWNER_LINK = /\/contact\/o\/([a-f0-9]{64})/;
const assist = (request: APIRequestContext, token: string, task: string) => request.post(`/api/contact-session/session/${token}/assist`, { data: { task } });

test.describe("Smart replies for the sticker owner", () => {
  let owner: Actor;

  test.beforeEach(async ({ playwright }) => {
    owner = await createActor(playwright, { displayName: "Reply Owner" });
  });
  test.afterEach(async () => {
    await owner.api.dispose();
  });

  async function openChat(request: APIRequestContext, playwright: Parameters<typeof stickerOnNewVehicle>[0]) {
    const { sticker } = await stickerOnNewVehicle(playwright, owner);
    const initiated = await request.post("/api/contact-session/initiate", { data: { identifier: sticker.code, customMessage: "Aap ki gari mera gate block kar rahi hai" } });
    expect(initiated.status(), await initiated.text()).toBe(200);
    const scannerToken: string = (await initiated.json()).scannerToken;
    const [, ownerToken] = await waitForSms(owner.user.phoneNumber, OWNER_LINK);
    return { scannerToken, ownerToken: ownerToken as string };
  }

  test("offers three replies and no translation while the AI is offline, only to the owner", async ({ request, playwright }) => {
    const { scannerToken, ownerToken } = await openChat(request, playwright);

    const suggested = await assist(request, ownerToken, "suggest");
    expect(suggested.status(), await suggested.text()).toBe(200);
    const body = await suggested.json();
    expect(body.source).toBe("FALLBACK");
    expect(body.replies).toHaveLength(3);

    const translated = await assist(request, ownerToken, "translate");
    expect(translated.status()).toBe(200);
    expect(await translated.json()).toEqual({ source: "FALLBACK" });

    // The stranger's own token is not the owner's credential.
    expect((await assist(request, scannerToken, "suggest")).status()).toBe(404);
    expect((await assist(request, "0".repeat(64), "suggest")).status()).toBe(404);
    expect((await assist(request, ownerToken, "write-my-essay")).status()).toBe(400);
  });

  test("each chat can only ask a handful of times a minute", async ({ request, playwright }) => {
    const { ownerToken } = await openChat(request, playwright);
    const statuses: number[] = [];
    for (let attempt = 0; attempt < 8; attempt += 1) statuses.push((await assist(request, ownerToken, "suggest")).status());
    expect(statuses.slice(0, 6).every((status) => status === 200)).toBe(true);
    expect(statuses.slice(6)).toEqual([429, 429]);
  });
});
