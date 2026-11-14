import { test, expect } from "@playwright/test";
import { createActor } from "../../support/users";
import { stickerOnNewVehicle } from "../../support/stickers";
import { HOUR, admitCar, approveAsAdmin, createEvent } from "../../support/events";

/**
 * Vehicle Vision: the camera confirms a sticker belongs to the car in front of you, and fills in the plate
 * when reporting a car at an event. Both play the recorded sample clip (cars "QA 2026", then "LEA 4729")
 * through the real OCR service, so they only run with it: npm run test:e2e:ocr
 */
test.describe("Vehicle Vision", () => {
  test.skip(!process.env.E2E_OCR_ENABLED, "OCR service not started (run: npm run test:e2e:ocr)");
  test.setTimeout(240_000); // the first OCR call loads the PaddleOCR models

  test("Verified Scan: the camera tells a matching plate from a different one, and the owner can still be contacted", async ({ page, playwright }) => {
    const owner = await createActor(playwright, { displayName: "Sticker Owner" });
    const { sticker } = await stickerOnNewVehicle(playwright, owner);
    // Registrations are unique, so the page is shown a registration the sample clip contains.
    await page.route(`**/api/scan/${sticker.code}`, async (route) => {
      const response = await route.fetch();
      await route.fulfill({ response, json: { ...(await response.json()), registrationNumber: "LEA-4729" } });
    });

    await page.goto(`/scan/${sticker.code}`);
    await page.getByRole("button", { name: /check it's this car/i }).click();
    const dialog = page.getByRole("dialog", { name: /check it's this car/i });
    await dialog.getByRole("button", { name: "Sample clip" }).click();

    // First car in the clip is QA 2026: not this sticker's car. The second is LEA 4729: a match.
    await expect(dialog.getByText(/registered to a different plate/i)).toBeVisible({ timeout: 120_000 });
    await expect(dialog.getByText("Sticker matches LEA-4729").first()).toBeVisible({ timeout: 120_000 });

    // Checking is optional and never blocks contacting the owner.
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: /next step/i })).toBeEnabled();
    await owner.api.dispose();
  });

  test("an event reporter points the camera at the car and the plate is filled in", async ({ page, playwright }) => {
    const organizer = await createActor(playwright, { displayName: "Event Organizer" });
    const event = await createEvent(organizer, { startsAt: new Date(Date.now() - HOUR), endsAt: new Date(Date.now() + HOUR) });
    await approveAsAdmin(playwright, event.id);
    await admitCar(organizer, event.id, "QA-2026");

    await page.goto(`/event/${event.publicToken}`);
    await page.getByRole("button", { name: /report a problem with a car/i }).click();
    await page.getByRole("button", { name: /read the plate with your camera/i }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Sample clip" }).click();

    // The camera locks onto the first car in the clip, fills the field and closes.
    await expect(page.getByPlaceholder("e.g. LEA 4729 or A-3-07")).toHaveValue("QA 2026", { timeout: 120_000 });
    await expect(page.getByRole("dialog")).toBeHidden();

    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByPlaceholder(/blocking the exit/i).fill("The car is blocking the exit lane.");
    await page.getByRole("button", { name: /notify driver/i }).click();
    await expect(page.getByText("Driver Notified!")).toBeVisible();
    await organizer.api.dispose();
  });
});
