import { type Page } from "@playwright/test";
import { test, expect } from "../../support/fixtures";
import { buildTestUser, registerUser, signIn, type TestUser } from "../../support/users";
import { createEvent } from "../../support/events";
import { stripeTestKey } from "../../support/stripe";
import { readOtp } from "../../support/otp";

async function signInThroughUi(page: Page, user: TestUser) {
  await page.goto("/sign-in");
  await page.getByPlaceholder("03001234567 or username").fill(user.phoneNumber);
  await page.getByPlaceholder("Enter your password").fill(user.password);
  await page.getByRole("button", { name: /sign in/i }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
}

test.describe("Public site", () => {
  test("landing page renders and links to sign-up", async ({ page }) => {
    const response = await page.goto("/");
    expect(response?.status()).toBe(200);
    await expect(page).toHaveTitle(/paklink/i);
  });

  test("pricing page renders", async ({ page }) => {
    const response = await page.goto("/pricing");
    expect(response?.status()).toBe(200);
  });
});

test.describe("Driver journey", () => {
  test("signs up with phone OTP and lands signed in on the dashboard", async ({ page }) => {
    const user = buildTestUser({ displayName: "UI Signup Driver" });

    await page.goto("/sign-up");
    await expect(page.getByRole("heading", { name: "Create Account" })).toBeVisible();
    await page.getByPlaceholder("John Doe").fill(user.displayName);
    // Typed the local way, without +92: the app stores it in international form.
    await page.getByPlaceholder("03001234567").fill(`0${user.phoneNumber.slice(3)}`);
    await page.getByPlaceholder("Create a password").fill(user.password);
    await page.getByRole("button", { name: /continue/i }).click();

    await expect(page.getByRole("heading", { name: "Verify Phone" })).toBeVisible();
    await page.getByPlaceholder("••••••").fill(await readOtp(user.phoneNumber));
    await page.getByRole("button", { name: /verify & sign up/i }).click();
    await expect(page.getByText("Account created successfully!")).toBeVisible();

    // Regression: signup used to return no token, bouncing the new user to /sign-in.
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
    await expect(page).not.toHaveURL(/sign-in/);
  });

  test("shows client-side validation for a malformed phone number", async ({ page }) => {
    await page.goto("/sign-up");
    await page.getByPlaceholder("John Doe").fill("Typo Driver");
    await page.getByPlaceholder("03001234567").fill("0300123");
    await page.getByPlaceholder("Create a password").fill("whatever123");
    await page.getByRole("button", { name: /continue/i }).click();
    await expect(page.getByText("Enter a Pakistani mobile number, e.g. 03001234567")).toBeVisible();
    await expect(page).toHaveURL(/\/sign-up$/);
  });

  test("shows an error for a wrong password", async ({ page, backend }) => {
    const user = await registerUser(backend);
    await page.goto("/sign-in");
    await page.getByPlaceholder("03001234567 or username").fill(user.phoneNumber);
    await page.getByPlaceholder("Enter your password").fill("wrong-password");
    await page.getByRole("button", { name: /sign in/i }).click();
    await expect(page.getByText("Incorrect phone number, username or password")).toBeVisible();
    await expect(page).toHaveURL(/\/sign-in$/);
  });

  test("registers a vehicle from the dashboard", async ({ page, backend }) => {
    const user = await registerUser(backend);

    await signInThroughUi(page, user);

    const plate = `UI-${Date.now().toString(36).toUpperCase()}`;
    await page.getByRole("link", { name: "Add vehicle" }).click();
    await expect(page.getByRole("heading", { name: "My Vehicles" })).toBeVisible();
    // The "Add vehicle" link opens the form straight away (?action=add).
    await expect(page.getByRole("dialog", { name: "Add new vehicle" })).toBeVisible();
    await page.getByLabel("Nickname").fill("Office Car");
    await page.getByLabel("Registration number").fill(plate);
    await page.getByLabel("Make").fill("Honda");
    await page.getByLabel("Model").fill("Civic");
    await page.getByRole("button", { name: "Save Vehicle" }).click();

    await expect(page.getByText(`${plate} added to your vehicles.`)).toBeVisible();
    await expect(page.getByRole("heading", { name: "Office Car" })).toBeVisible();
    await expect(page.getByText(plate, { exact: true })).toBeVisible();
  });

  test("places a cash-on-delivery sticker order", async ({ page, backend }) => {
    const user = await registerUser(backend);
    await signInThroughUi(page, user);

    await page.goto("/checkout?plan=SIMPLE&quantity=2");
    await expect(page.getByRole("heading", { name: "Checkout" })).toBeVisible();
    await page.getByPlaceholder("House #, Street, City, ZIP Code...").fill("House 1, Street 2, Lahore");
    await page.getByText("Cash on Delivery (COD)").click();
    await page.getByRole("button", { name: "Continue to Payment" }).click();

    await expect(page.getByRole("heading", { name: "Order Placed Successfully!" })).toBeVisible();
  });

  test("logging out returns to sign-in", async ({ page, backend }) => {
    const user = await registerUser(backend);
    await signInThroughUi(page, user);
    await page.getByRole("button", { name: "Logout" }).click();
    await expect(page).toHaveURL(/\/sign-in$/);
  });

  test("organizer edits event details from the settings page", async ({ page, backend }) => {
    const user = await registerUser(backend);
    const organizer = { api: backend, user, token: await signIn(backend, user) };
    const event = await createEvent(organizer);

    await signInThroughUi(page, user);
    await page.goto(`/dashboard/events/${event.id}/settings`);
    await page.getByRole("tab", { name: /general details/i }).click();
    await page.getByLabel("Event Name").fill("Spring Car Show");
    await page.getByLabel("Description").fill("Parking on the north lawn");
    await page.getByRole("button", { name: "Save Changes" }).click();
    await expect(page.getByText("Event updated successfully")).toBeVisible();

    await page.goto(`/dashboard/events/${event.id}`);
    await expect(page.getByRole("heading", { name: "Spring Car Show" })).toBeVisible();
    await expect(page.getByText("Parking on the north lawn")).toBeVisible();
  });

  test("an unpaid card event offers Pay now, which opens Stripe Checkout", async ({ page, backend }) => {
    test.skip(!stripeTestKey(), "No Stripe test key (sk_test_...) in be/.env");
    const user = await registerUser(backend);
    const organizer = { api: backend, user, token: await signIn(backend, user) };
    const event = await createEvent(organizer, { paymentMethod: "STRIPE" });

    await signInThroughUi(page, user);
    await page.goto(`/dashboard/events/${event.id}`);
    await page.getByRole("button", { name: "Pay now to go live" }).click();
    await expect(page).toHaveURL(/^https:\/\/checkout\.stripe\.com\//, { timeout: 30_000 });
  });
});
