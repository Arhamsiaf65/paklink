import { test, expect } from "../../support/fixtures";
import { createActor } from "../../support/users";
import { stickerOnNewVehicle } from "../../support/stickers";
import { waitForSms } from "../../support/otp";
import { E2E_URLS } from "../../support/env";

test.describe("Anonymous chat", () => {
  test("a stranger scans a sticker and chats with the owner, who replies from the SMS link", async ({ page, browser, playwright, backend }) => {
    const owner = await createActor(playwright, { displayName: "Chat Owner" });
    const { sticker } = await stickerOnNewVehicle(playwright, owner);

    // The stranger scans the QR code: no account, no app.
    await page.goto(`/scan/${sticker.code}`);
    await page.getByRole("button", { name: /vehicle blocking/i }).click();
    await page.getByRole("button", { name: "Next step" }).click();
    await page.getByPlaceholder(/type a message to the owner/i).fill("Your car is blocking my gate");
    await page.getByRole("button", { name: /anonymous message/i }).click();
    await expect(page).toHaveURL(/\/contact\/s\/[a-f0-9]{64}$/);
    await expect(page.getByText("Your car is blocking my gate")).toBeVisible();

    // The owner opens the private link from the SMS in their own browser.
    const [, ownerToken] = await waitForSms(owner.user.phoneNumber, /\/contact\/o\/([a-f0-9]{64})/);
    const ownerContext = await browser.newContext({ baseURL: E2E_URLS.web });
    const ownerPage = await ownerContext.newPage();
    await ownerPage.goto(`/contact/o/${ownerToken}`);
    await expect(ownerPage.getByText("Your car is blocking my gate")).toBeVisible();

    const reply = ownerPage.getByPlaceholder("Type a message...");
    await expect(reply).toBeEnabled();
    await reply.fill("Sorry! Moving it now.");
    await ownerPage.getByRole("button", { name: "Send message" }).click();

    // The stranger sees the reply live...
    await expect(page.getByText("Sorry! Moving it now.")).toBeVisible();

    // ...and the stored history keeps who wrote what (regression: every message used to be saved as the scanner's).
    const session = await backend.get(`/api/contact-session/session/${ownerToken}`);
    const messages: { content: string; senderRole: string }[] = (await session.json()).messages;
    expect(messages.map(({ content, senderRole }) => ({ content, senderRole }))).toEqual([
      { content: "Your car is blocking my gate", senderRole: "SCANNER" },
      { content: "Sorry! Moving it now.", senderRole: "OWNER" },
    ]);

    await ownerContext.close();
    await owner.api.dispose();
  });
});
