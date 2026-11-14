import { type Page } from "@playwright/test";
import { test, expect } from "../../support/fixtures";
import { e2eAdminCredentials } from "../../support/env";
import { bearer, buildTestUser, createActor, registerUser } from "../../support/users";

async function signInAsAdmin(page: Page) {
  const { email, password } = e2eAdminCredentials();
  await page.goto("/login");
  await page.getByPlaceholder("admin@paklink.com").fill(email);
  await page.getByPlaceholder("••••••••").fill(password);
  await page.getByRole("button", { name: /sign in/i }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Overview" })).toBeVisible();
}

test.describe("Admin panel", () => {
  test("unauthenticated visitors are sent to the login page", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("heading", { name: "PakLink Core" })).toBeVisible();
  });

  test("rejects wrong credentials with a readable message", async ({ page }) => {
    await page.goto("/login");
    await page.getByPlaceholder("admin@paklink.com").fill(e2eAdminCredentials().email);
    await page.getByPlaceholder("••••••••").fill("wrong-password");
    await page.getByRole("button", { name: /sign in/i }).click();
    await expect(page.getByText("Invalid email or password")).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
  });

  test("admin signs in and finds a newly registered driver", async ({ page, backend }) => {
    const driver = await registerUser(backend, buildTestUser({ displayName: "Admin Visible Driver" }));

    await signInAsAdmin(page);

    await page.getByRole("navigation", { name: "Admin sections" }).getByRole("link", { name: "Users & Staff" }).click();
    // The first visit to a page makes the dev server compile it, which can take well over the default wait.
    await expect(page.getByRole("heading", { name: "Users & Staff" })).toBeVisible({ timeout: 60_000 });
    await page.getByPlaceholder("Search users...").fill(driver.phoneNumber);
    await expect(page.getByText(driver.phoneNumber)).toBeVisible();
  });

  test("every admin section loads", async ({ page }) => {
    await signInAsAdmin(page);

    for (const section of ["Sticker Orders", "Support Queries", "Users & Staff"]) {
      await page.getByRole("link", { name: section }).click();
      await expect(page.getByRole("heading", { name: section })).toBeVisible();
    }

    await page.getByRole("navigation", { name: "Admin sections" }).getByRole("link", { name: "Events" }).click();
    await expect(page.getByRole("heading", { name: "Events", exact: true })).toBeVisible();
  });

  test("approves a cash-payment event", async ({ page, playwright }) => {
    const organizer = await createActor(playwright, { displayName: "Approval Organizer" });
    const eventName = `Approval Fair ${Date.now()}`;
    const startsAt = new Date(Date.now() + 48 * 60 * 60 * 1000);
    const created = await organizer.api.post("/api/admin/events", {
      headers: bearer(organizer.token),
      data: {
        name: eventName,
        startsAt: startsAt.toISOString(),
        endsAt: new Date(startsAt.getTime() + 2 * 60 * 60 * 1000).toISOString(),
        areas: [{ name: "Main lot", rowSlotCounts: [5, 5], posX: 0, posY: 0 }],
        paymentMethod: "COD",
      },
    });
    expect(created.status(), await created.text()).toBe(201);
    await organizer.api.dispose();

    await signInAsAdmin(page);
    await page.getByRole("navigation", { name: "Admin sections" }).getByRole("link", { name: "Events" }).click();
    const row = page.getByRole("row").filter({ hasText: eventName });
    await expect(row).toContainText("Manual verification");
    await row.getByRole("button", { name: /approve/i }).click();
    await page.locator(".ant-popconfirm-buttons").getByRole("button", { name: "Approve" }).click();
    await expect(row).toContainText("Paid");
  });

  test("confirms a cash-on-delivery sticker order, which issues the stickers", async ({ page, playwright }) => {
    const customerName = `Cash Buyer ${Date.now()}`;
    const customer = await createActor(playwright, { displayName: customerName });
    const created = await customer.api.post("/api/orders", {
      headers: bearer(customer.token),
      data: { plan: "SIMPLE", quantity: 2, deliveryAddress: "House 9, Gulberg, Lahore", paymentMethod: "COD" },
    });
    expect(created.status(), await created.text()).toBe(201);

    await signInAsAdmin(page);
    await page.getByRole("navigation", { name: "Admin sections" }).getByRole("link", { name: "Orders" }).click();
    const row = page.getByRole("row").filter({ hasText: customerName });
    // Regression: the address column read a field the API never sends, so it always said "No Address".
    await expect(row).toContainText("House 9, Gulberg");
    await expect(row).toContainText("Pending");
    await row.getByRole("button", { name: /confirm cash/i }).click();
    await page.locator(".ant-popconfirm-buttons").getByRole("button", { name: "Confirm" }).click();
    await expect(row).toContainText("Paid");

    const stickers = await customer.api.get("/api/stickers", { headers: bearer(customer.token) });
    expect((await stickers.json()).stickers).toHaveLength(2);
    await customer.api.dispose();
  });

  test("the admin stays signed in across a page reload", async ({ page }) => {
    await signInAsAdmin(page);
    await page.getByRole("navigation", { name: "Admin sections" }).getByRole("link", { name: "Events" }).click();
    await expect(page.getByRole("heading", { name: "Events", exact: true })).toBeVisible();

    await page.reload();
    await expect(page.getByRole("heading", { name: "Events", exact: true })).toBeVisible();
    await expect(page).toHaveURL(/\/events$/);
  });

  test("the overview counts new orders and shows what is waiting for approval", async ({ page, playwright }) => {
    const customer = await createActor(playwright, { displayName: `Overview Buyer ${Date.now()}` });
    const created = await customer.api.post("/api/orders", {
      headers: bearer(customer.token),
      data: { plan: "PRO", quantity: 1, deliveryAddress: "House 4, DHA Phase 5, Lahore", paymentMethod: "COD" },
    });
    expect(created.status(), await created.text()).toBe(201);
    await customer.api.dispose();

    await signInAsAdmin(page);
    await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
    await expect(page.getByText("Orders placed", { exact: true })).toBeVisible();
    // A new cash order waits for the admin, so the approval card counts it ("69 cash orders") and links to the orders page.
    await expect(page.getByText("Awaiting your review")).toBeVisible();
    await expect(page.getByText(/cash orders?/).first()).toBeVisible();
    await expect(page.getByRole("link", { name: "Review" })).toHaveAttribute("href", "/orders");
  });

  test("logout returns to the login page", async ({ page }) => {
    await signInAsAdmin(page);
    await page.getByRole("button", { name: "Logout" }).click();
    await expect(page).toHaveURL(/\/login$/);
  });
});
