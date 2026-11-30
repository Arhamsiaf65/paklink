import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { test, expect, type Browser } from "@playwright/test";
import { Director } from "./director";
import { CHAPTERS, type NarrationId } from "./narration";
import { signIn, bearer, type TestUser } from "../support/users";
import { readOtp, waitForSms } from "../support/otp";
import { e2eAdminCredentials, E2E_URLS, requireE2eEnv } from "../support/env";

const HOUR = 60 * 60 * 1000;

/** `datetime-local` inputs take local wall-clock time without a zone. */
const toLocalInput = (date: Date) => {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

/** The real PakLink mark (same paths as parklink-web's BrandMark) in the dark-theme logo colours. */
const BRAND_MARK_SVG = `<svg viewBox="0 0 64 64" width="120" height="120" aria-hidden="true">
  <defs><linearGradient id="m" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#2BB5A3"/><stop offset="1" stop-color="#0A8379"/></linearGradient></defs>
  <path d="M17 50V22a11 11 0 0 1 11-11h10a14 14 0 0 1 0 28H27" fill="none" stroke="url(#m)" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M9 52c13 9 34 7 46-9" fill="none" stroke="#8FE3D8" stroke-width="4.5" stroke-linecap="round"/>
</svg>`;

const titleCard = (heading: string, subheading: string) => `<!doctype html>
<html><head><style>
  html, body { margin: 0; height: 100%; }
  body { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 18px;
    background: radial-gradient(circle at 30% 20%, #16294A, #0D1B30 70%); color: #EAF2F7;
    font-family: "Space Grotesk", Inter, "Segoe UI", system-ui, sans-serif; }
  .mark { display: flex; align-items: center; gap: 22px; font-size: 96px; font-weight: 800; letter-spacing: -.02em; line-height: 1; color: #EAF2F7; }
  .mark .link { color: #3FD0BF; }
  p { margin: 0; font-size: 28px; color: #A9BAC9; }
</style></head>
<body><div class="mark">${BRAND_MARK_SVG}<span>Pak<span class="link">Link</span></span></div>
<h1 style="margin:0;font-size:34px;font-weight:600">${heading}</h1><p>${subheading}</p></body></html>`;

/**
 * A Punjab-style number plate (green "PUNJAB" band over the registration). The OCR service
 * reads it as "4729" with ~99% confidence; it keeps only digits, so the band does not interfere.
 */
async function renderPlatePhoto(browser: Browser, registration: string): Promise<Buffer> {
  const page = await browser.newPage({ viewport: { width: 860, height: 300 } });
  await page.setContent(`
    <body style="margin:0;background:#fff;display:flex;align-items:center;justify-content:center;height:300px">
      <div style="width:760px;border:10px solid #111;border-radius:18px;background:#fff;overflow:hidden;font-family:Arial,sans-serif">
        <div style="background:#0B6E3A;color:#fff;font:bold 30px Arial;letter-spacing:14px;text-align:center;padding:6px 0">PUNJAB</div>
        <div style="font:bold 128px Arial;letter-spacing:10px;color:#111;text-align:center;padding:4px 0 10px;white-space:nowrap">${registration}</div>
      </div>
    </body>`);
  const image = await page.screenshot();
  await page.close();
  return image;
}

/** The gatekeeper's phone camera, framing the plate on the back of a white car. */
const cameraCard = (photo: Buffer) => `<!doctype html>
<html><head><style>
  html, body { margin: 0; height: 100%; }
  body { display: flex; align-items: center; justify-content: center;
    background: radial-gradient(circle at 30% 20%, #16294A, #0D1B30 70%); font-family: Inter, "Segoe UI", sans-serif; }
  .phone { width: 380px; height: 660px; border-radius: 46px; background: #000; padding: 14px; box-shadow: 0 30px 80px rgba(0,0,0,.5); }
  .screen { position: relative; height: 100%; border-radius: 34px; overflow: hidden;
    background: linear-gradient(#9fb4c7 0%, #c9d3dc 30%, #5b5f63 30.5%, #6c7176 100%); }
  .car { position: absolute; left: -40px; right: -40px; top: 150px; height: 360px; border-radius: 60px 60px 24px 24px;
    background: linear-gradient(#f4f5f6, #d9dcdf 70%, #b9bec3); box-shadow: inset 0 -30px 40px rgba(0,0,0,.12); }
  .window { position: absolute; left: 70px; right: 70px; top: 20px; height: 90px; border-radius: 30px 30px 8px 8px;
    background: linear-gradient(#2b3440, #4a5664); }
  .light { position: absolute; top: 135px; width: 70px; height: 34px; border-radius: 10px; background: linear-gradient(#ff5a4f, #b3221a); }
  .light.left { left: 60px; } .light.right { right: 60px; }
  .plate { position: absolute; left: 50%; top: 200px; width: 230px; transform: translateX(-50%) rotate(-1.5deg);
    box-shadow: 0 6px 14px rgba(0,0,0,.35); border-radius: 6px; }
  .frame { position: absolute; left: 60px; right: 60px; top: 330px; height: 110px; border: 3px solid #3FD0BF; border-radius: 14px; }
  .hint { position: absolute; top: 30px; width: 100%; text-align: center; color: #fff; font-size: 15px; font-weight: 600;
    text-shadow: 0 1px 3px rgba(0,0,0,.6); }
  .shutter { position: absolute; bottom: 28px; left: 50%; width: 64px; height: 64px; margin-left: -32px;
    border-radius: 50%; border: 5px solid #fff; background: rgba(255,255,255,.3); }
</style></head>
<body><div class="phone"><div class="screen">
  <div class="hint">Align the number plate in the frame</div>
  <div class="car"><div class="window"></div><div class="light left"></div><div class="light right"></div>
    <img class="plate" src="data:image/png;base64,${photo.toString("base64")}" alt="Number plate LEA 4729"></div>
  <div class="frame"></div><div class="shutter"></div>
</div></div></body></html>`;

const loadNarration = <T>(demoDir: string, file: string): Record<NarrationId, T> =>
  JSON.parse(fs.readFileSync(path.join(demoDir, "narration", file), "utf8"));

interface OcrEvaluation {
  source: { title: string; author: string; license: string; url: string } | null;
  summary: { platesLabelled: number; platesRead: number; lettersRead: number; falsePlates: number; framesSampled: number };
  perPlate: { plate: string; from: number; read: boolean; lettersRead: boolean }[];
}

const escapeHtml = (text: string) => text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** The annotated real footage beside the score measured on it, with the footage credit. */
function realFootageCard({ source, summary, perPlate }: OcrEvaluation): string {
  const start = Math.max(Math.min(...perPlate.map((plate) => plate.from)) - 0.5, 0);
  const rows = perPlate
    .slice(0, 8)
    .map(
      (plate) =>
        `<li class="${plate.read ? "ok" : "miss"}"><span>${plate.read ? "✓" : "✗"}</span>${escapeHtml(plate.plate)}<em>${plate.read ? (plate.lettersRead ? "read" : "number read") : "missed"}</em></li>`,
    )
    .join("");
  const credit = source ? `Footage: “${escapeHtml(source.title)}” by ${escapeHtml(source.author)} · ${escapeHtml(source.license)}` : "";
  return `<!doctype html>
<html><head><meta charset="utf-8"><style>
  html, body { margin: 0; height: 100%; }
  body { display: grid; grid-template-columns: 1fr 330px; gap: 28px; padding: 70px 44px 120px; box-sizing: border-box;
    background: radial-gradient(circle at 30% 20%, #16294A, #0D1B30 70%); color: #EAF2F7; font-family: Inter, "Segoe UI", sans-serif; }
  video { width: 100%; max-height: 100%; border-radius: 18px; background: #000; box-shadow: 0 20px 60px rgba(0,0,0,.5); align-self: center; }
  aside { align-self: center; background: #16294A; border: 1px solid rgba(255,255,255,.1); border-radius: 20px; padding: 22px; }
  .score { font: 700 64px/1 "Space Grotesk", Inter, sans-serif; color: #3FD0BF; }
  .label { color: #A9BAC9; margin: 6px 0 16px; }
  .facts { display: flex; gap: 18px; font-size: 14px; color: #A9BAC9; margin-bottom: 14px; }
  .facts b { display: block; color: #EAF2F7; font-size: 22px; }
  ul { list-style: none; margin: 0; padding: 0; font-size: 15px; }
  li { display: flex; align-items: center; gap: 10px; padding: 6px 0; border-top: 1px solid rgba(255,255,255,.08); font-weight: 600; }
  li span { width: 20px; } li.ok span { color: #3DB872; } li.miss span { color: #E5555B; }
  li em { margin-left: auto; font-style: normal; font-weight: 400; color: #A9BAC9; font-size: 13px; }
  .credit { grid-column: 1 / -1; font-size: 13px; color: #A9BAC9; margin-top: -12px; }
</style></head>
<body>
  <video src="annotated.webm#t=${start.toFixed(1)}" autoplay muted playsinline loop></video>
  <aside>
    <div class="score">${summary.platesRead} / ${summary.platesLabelled}</div>
    <div class="label">plates read correctly</div>
    <div class="facts"><div><b>${summary.lettersRead}</b>letters too</div><div><b>${summary.falsePlates}</b>false plates</div><div><b>${summary.framesSampled}</b>frames</div></div>
    <ul>${rows}</ul>
  </aside>
  <div class="credit">${credit}</div>
</body></html>`;
}

test("PakLink product walkthrough", async ({ browser, playwright }) => {
  test.setTimeout(20 * 60_000);
  const demoDir = requireE2eEnv("E2E_DEMO_DIR");
  const director = new Director(browser, demoDir, loadNarration<number>(demoDir, "durations.json"), loadNarration<string>(demoDir, "texts.json"));
  // Set by the recorder when real footage was evaluated (scripts/lib/ocr-eval.mjs).
  const ocrEvalDir = process.env.E2E_OCR_EVAL_DIR;

  // The demo database is recreated for every recording, so these can be fixed and realistic.
  const driver: TestUser = { displayName: "Ali Raza", phoneNumber: "+923214567890", password: "AliRaza-2026!" };
  const plate = "LEA-4729";
  const eventName = "Lahore Auto Expo";
  // A walk-in car as the camera reads it (the OCR service writes "LEB 5810"): not Ali's car, not registered ahead, so the
  // gate asks for the driver's number and a code.
  const readPlate = "LEB 5810";
  // A second driver registers by scanning the event QR; the sample clip shows this plate arriving at the gate.
  const registered = { plate: "QA 2026", phoneNumber: "+923335550123" };

  // The dev servers compile each page on its first visit, which would show up on camera as a
  // long spinner. Request every page once, off camera, so they are ready before filming.
  const warmUp = await playwright.request.newContext();
  const placeholder = "00000000-0000-0000-0000-000000000000";
  const webPages = ["/", "/pricing", "/sign-up", "/sign-in", "/checkout?plan=SIMPLE&quantity=1", "/dashboard", "/dashboard/assets", "/dashboard/stickers", "/dashboard/orders", "/dashboard/events", `/dashboard/events/${placeholder}`, `/dashboard/events/${placeholder}/vehicles`, `/dashboard/events/${placeholder}/gate`, `/dashboard/events/${placeholder}/parking`, `/dashboard/events/${placeholder}/incidents`, `/dashboard/events/${placeholder}/staff`, `/scan/${placeholder}`, `/contact/s/${placeholder}`, `/contact/o/${placeholder}`, `/event/${placeholder}`];
  const adminPages = ["/login", "/", "/orders", "/events", "/users"];
  await Promise.all([
    ...webPages.map((page) => warmUp.get(`${E2E_URLS.web}${page}`, { timeout: 180_000 })),
    ...adminPages.map((page) => warmUp.get(`${E2E_URLS.admin}${page}`, { timeout: 180_000 })),
  ]);
  // The first plate reading makes the OCR service load its models (up to a minute); do that off camera too.
  const ocrUrl = process.env.E2E_OCR_URL;
  if (ocrUrl) {
    const warmPlate = await renderPlatePhoto(browser, "QA 2026");
    await warmUp.post(`${ocrUrl}/plates`, { multipart: { file: { name: "warm.png", mimeType: "image/png", buffer: warmPlate } }, timeout: 180_000 });
  }
  await warmUp.dispose();

  // ── Title ───────────────────────────────────────────────────────────────
  const title = await director.camera("title");
  await title.setContent(titleCard("Every car reachable. Every event calm.", "Anonymous car contact · Event parking · AI for organizers"));
  await director.cut(title);
  await director.chapter(CHAPTERS.intro);
  await director.say("intro1");
  await director.say("intro2");

  // ── Public site ─────────────────────────────────────────────────────────
  const web = await director.camera("driver", E2E_URLS.web);
  await web.goto("/");
  await web.waitForLoadState("networkidle");
  await director.cut(web);
  await director.chapter(CHAPTERS.site);
  await director.say("landing1", () => director.scroll(web, 1_800, 5_000));
  await director.say("landing2", async () => {
    await web.goto("/pricing");
    await director.scroll(web, 350, 1_500);
  });

  // ── Sign-up with OTP ────────────────────────────────────────────────────
  await director.chapter(CHAPTERS.signup);
  await director.say("signup1", async () => {
    await web.goto("/sign-up");
    await director.type(web.getByPlaceholder("John Doe"), driver.displayName);
    await director.type(web.getByPlaceholder("03001234567"), `0${driver.phoneNumber.slice(3)}`);
    await director.type(web.getByPlaceholder("Create a password"), driver.password);
    await director.click(web.getByRole("button", { name: /continue/i }));
  });
  await director.say("signup2", async () => {
    await expect(web.getByRole("heading", { name: "Verify Phone" })).toBeVisible();
    await director.type(web.getByPlaceholder("••••••"), await readOtp(driver.phoneNumber));
    await director.click(web.getByRole("button", { name: /verify & sign up/i }));
    await expect(web.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
  });
  await director.say("dash1", async () => {
    await director.pointAt(web.getByRole("region", { name: "Your protection right now" }));
    await web.waitForTimeout(700);
    await director.pointAt(web.getByRole("link", { name: /add your first vehicle/i }));
  });

  // ── Vehicles ────────────────────────────────────────────────────────────
  await director.chapter(CHAPTERS.assets);
  await director.say("asset1", async () => {
    // The "Add vehicle" link opens the form straight away.
    await director.click(web.getByRole("link", { name: "Add vehicle" }));
    await expect(web.getByRole("dialog", { name: "Add new vehicle" })).toBeVisible();
    await director.type(web.getByLabel("Nickname"), "Family Car");
    await director.type(web.getByLabel("Registration number"), plate);
    await director.type(web.getByLabel("Make"), "Honda");
    await director.type(web.getByLabel("Model"), "Civic");
    await director.type(web.getByLabel("Color"), "White");
    await director.click(web.getByRole("button", { name: "Save Vehicle" }));
    await expect(web.getByRole("heading", { name: "Family Car" })).toBeVisible();
  });
  await director.say("asset2", async () => {
    await director.pointAt(web.getByText("Allow Anonymous Messages").first());
    await web.waitForTimeout(800);
    await director.pointAt(web.getByText("Allow Anonymous Calls").first());
  });

  // ── Ordering a sticker (cash on delivery) ───────────────────────────────
  await director.chapter(CHAPTERS.order);
  await director.say("order1", async () => {
    await web.goto("/pricing");
    await director.click(web.getByRole("button", { name: /buy simple/i }));
    await expect(web.getByRole("heading", { name: "Checkout" })).toBeVisible();
    await director.type(web.getByPlaceholder("House #, Street, City, ZIP Code..."), "House 12, Street 4, Gulberg III, Lahore");
    await director.click(web.getByText("Cash on Delivery (COD)"));
    await director.click(web.getByRole("button", { name: "Continue to Payment" }));
    await expect(web.getByRole("heading", { name: "Order Placed Successfully!" })).toBeVisible();
  });
  await director.say("order2", () => web.goto("/dashboard/orders").then(() => undefined));

  // ── Platform admin confirms the cash order ──────────────────────────────
  const admin = await director.camera("admin", E2E_URLS.admin);
  await admin.goto("/login");
  await director.cut(admin);
  await director.chapter(CHAPTERS.admin);
  await director.say("admin1", async () => {
    const { email, password } = e2eAdminCredentials();
    await director.type(admin.getByPlaceholder("admin@paklink.com"), email);
    await director.type(admin.getByPlaceholder("••••••••"), password);
    await director.click(admin.getByRole("button", { name: /sign in/i }));
    await expect(admin.getByText("Hello, Sana")).toBeVisible();
  });
  await director.say("adminDash", async () => {
    await director.pointAt(admin.getByText("Revenue received", { exact: true }));
    await admin.waitForTimeout(600);
    await director.pointAt(admin.getByRole("region", { name: "Pending approval" }));
    await admin.waitForTimeout(600);
    await director.scroll(admin, 450, 1_800);
  });
  await director.say("admin2", async () => {
    await director.click(admin.getByRole("navigation", { name: "Admin sections" }).getByRole("link", { name: "Sticker Orders" }));
    const pending = admin.getByRole("row").filter({ hasText: driver.displayName }).filter({ hasText: "Pending" });
    await director.click(pending.getByRole("button", { name: /confirm cash/i }));
    await director.click(admin.locator(".ant-popconfirm-buttons").getByRole("button", { name: "Confirm" }));
    await expect(pending).toHaveCount(0);
  });

  // ── Activating and attaching the sticker ────────────────────────────────
  await web.goto("/dashboard/stickers");
  await director.cut(web);
  await director.chapter(CHAPTERS.stickers);
  await director.say("sticker1", async () => {
    await director.click(web.getByRole("button", { name: "Sticker actions" }));
    await director.click(web.getByRole("menuitem", { name: "Activate Sticker" }));
    await expect(web.getByText("Active", { exact: true })).toBeVisible();
  });
  await director.say("sticker2", async () => {
    await director.click(web.getByRole("button", { name: "Sticker actions" }));
    await director.click(web.getByRole("menuitem", { name: "Attach Asset" }));
    await director.click(web.getByRole("combobox", { name: "Vehicle" }));
    await director.click(web.getByTitle(`${plate} (VEHICLE)`));
    await director.click(web.getByRole("button", { name: "Attach", exact: true }));
    await expect(web.getByText("Attached Asset")).toBeVisible();
  });
  const stickerCode = (await web.getByText(/^PLK-[A-Z2-9]{4}-[A-Z2-9]{4}$/).first().textContent())!.trim();

  // ── A stranger scans the sticker ────────────────────────────────────────
  const stranger = await director.camera("stranger", E2E_URLS.web);
  await stranger.goto(`/scan/${stickerCode}`);
  await director.cut(stranger);
  await director.chapter(CHAPTERS.scan);
  await director.say("scan1", () => director.pointAt(stranger.getByRole("button", { name: /vehicle blocking/i })));
  await director.say("scan2", async () => {
    await director.click(stranger.getByRole("button", { name: /vehicle blocking/i }));
    await director.click(stranger.getByRole("button", { name: "Next step" }));
    await director.type(stranger.getByPlaceholder(/type a message to the owner/i), "Hi! Your car is blocking my gate.");
    await director.click(stranger.getByRole("button", { name: /anonymous message/i }));
    await expect(stranger).toHaveURL(/\/contact\/s\//);
  });
  await director.say("scan3");

  // ── The owner replies from the SMS link ─────────────────────────────────
  const [ownerLink] = await waitForSms(driver.phoneNumber, /\/contact\/o\/[a-f0-9]{64}/);
  await web.goto(ownerLink);
  await director.cut(web);
  await director.chapter(CHAPTERS.owner);
  await director.say("owner1", () => expect(web.getByText("Your car is blocking my gate")).toBeVisible());
  await director.say("owner2", async () => {
    const reply = web.getByPlaceholder("Type a message...");
    await expect(reply).toBeEnabled();
    await director.type(reply, "So sorry! Coming to move it in two minutes.");
    await director.click(web.getByRole("button", { name: "Send message" }));
  });
  await director.cut(stranger);
  await director.say("owner3", () => expect(stranger.getByText("Coming to move it in two minutes")).toBeVisible());

  await web.goto("/dashboard");
  await director.cut(web);
  await director.say("dash2", async () => {
    await director.pointAt(web.getByText("Anonymous message", { exact: false }).first());
    await web.waitForTimeout(600);
    await director.pointAt(web.getByRole("link", { name: "Reply" }).first());
  });

  // ── Event parking ───────────────────────────────────────────────────────
  await web.goto("/dashboard/events");
  await director.cut(web);
  await director.chapter(CHAPTERS.events);
  await director.say("event1", async () => {
    await director.click(web.getByRole("button", { name: "Register Event" }).first());
    await director.type(web.getByLabel("Event Name"), eventName);
    // Started a few minutes ago, so approval makes it live straight away.
    await web.getByLabel("Start Date/Time").fill(toLocalInput(new Date(Date.now() - 5 * 60_000)));
    await web.getByLabel("End Date/Time").fill(toLocalInput(new Date(Date.now() + 4 * HOUR)));
    await director.type(web.getByLabel("Description (Optional)"), "Visitor parking at Expo Centre, Johar Town");
    // The parking is drawn in the form: one lot of three rows is already there; add a second area for the VIPs.
    await director.pointAt(web.getByText("Parking layout", { exact: true }));
    await director.click(web.getByRole("button", { name: /add a parking area/i }));
    await director.click(web.getByText("Cash", { exact: true }));
  });
  await director.say("event2", async () => {
    await director.click(web.getByRole("button", { name: "Register Event" }).last());
    await expect(web.getByRole("heading", { name: eventName })).toBeVisible();
    await director.pointAt(web.getByText(/^Rs [\d,]+ · COD/));
  });

  await admin.reload();
  await director.cut(admin);
  await director.say("event3", async () => {
    await director.click(admin.getByRole("navigation", { name: "Admin sections" }).getByRole("link", { name: "Events" }));
    const pending = admin.getByRole("row").filter({ hasText: eventName }).filter({ hasText: "Manual verification" });
    await director.click(pending.getByRole("button", { name: /approve/i }));
    await director.click(admin.locator(".ant-popconfirm-buttons").getByRole("button", { name: "Approve" }));
    await expect(pending).toHaveCount(0);
  });

  await web.reload();
  await director.cut(web);
  await director.say("event4", async () => {
    await director.click(web.getByRole("link", { name: `Manage ${eventName}` }));
    await expect(web.getByRole("heading", { name: eventName })).toBeVisible();
    await expect(web.getByText("Active", { exact: true })).toBeVisible();
    await director.pointAt(web.getByText("Parked now", { exact: true }));
    await web.waitForTimeout(500);
    await director.pointAt(web.getByText("Requires attention"));
  });
  const eventUrl = web.url();

  // The event's public QR code points at /event/<publicToken>.
  const organizerApi = await playwright.request.newContext({ baseURL: E2E_URLS.backend });
  const organizerToken = await signIn(organizerApi, driver);
  const events = await (await organizerApi.get("/api/admin/events", { headers: bearer(organizerToken) })).json();
  const publicToken: string = events.data.events.find((e: { name: string }) => e.name === eventName).publicToken;
  await organizerApi.dispose();

  // A driver registers their own car by scanning the event's QR code.
  const stranger2 = await director.camera("registrant", E2E_URLS.web);
  await stranger2.goto(`/event/${publicToken}`);
  await director.cut(stranger2);
  await director.say("reg1", async () => {
    await director.click(stranger2.getByRole("button", { name: /i'm parking here/i }));
    await director.type(stranger2.getByPlaceholder("e.g. LEA 4729"), registered.plate);
    await director.type(stranger2.getByPlaceholder("03001234567"), registered.phoneNumber);
    await director.click(stranger2.getByRole("button", { name: /send me a code/i }));
  });
  await director.say("reg2", async () => {
    await expect(stranger2.getByRole("heading", { name: "Enter the code" })).toBeVisible();
    const code = await readOtp(registered.phoneNumber, "event-entry");
    await stranger2.getByRole("textbox", { name: "OTP Input 1" }).click();
    await stranger2.keyboard.type(code, { delay: 140 });
    await expect(stranger2.getByRole("heading", { name: "You are registered" })).toBeVisible();
  });
  await director.cut(web);

  // No pre-registration: the parking drawn for the event is what the gate hands out.
  await director.say("event5", async () => {
    await director.click(web.getByRole("navigation", { name: "Event sections" }).getByRole("link", { name: "Parking" }));
    await expect(web.getByText("of 46 taken", { exact: false })).toBeVisible();
    await director.pointAt(web.getByRole("button", { name: "A-1-01, free" }));
  });
  // At the gate a live camera follows the plate; the clip is a recording, so no webcam is needed.
  await web.goto(`${eventUrl}/gate`);
  await director.cut(web);
  await director.chapter(CHAPTERS.gate);
  await director.say("live1", async () => {
    await director.click(web.getByRole("button", { name: "Sample clip" }));
    await expect(web.getByRole("button", { name: /admit and assign a space/i })).toBeVisible({ timeout: 120_000 });
  });
  await director.say("live2", async () => {
    await director.click(web.getByRole("button", { name: /admit and assign a space/i }));
    await expect(web.getByText("A-1-01", { exact: true }).first()).toBeVisible();
    await web.waitForTimeout(1_200);
    await director.click(web.getByRole("button", { name: "Turn camera off" }));
    await director.click(web.getByRole("button", { name: "Next car" }));
  });

  // The gatekeeper photographs the arriving car's number plate.
  const platePhoto = await renderPlatePhoto(browser, readPlate);
  await title.setContent(cameraCard(platePhoto));
  await director.cut(title);
  await director.say("event6");

  await director.cut(web);
  await director.say("ocr1", async () => {
    const chooser = web.waitForEvent("filechooser");
    await director.click(web.getByRole("button", { name: "Read plate from a photo" }));
    await (await chooser).setFiles({ name: "plate.png", mimeType: "image/png", buffer: platePhoto });
    await expect(web.getByText("New car. Enter the driver's number", { exact: false })).toBeVisible({ timeout: 120_000 });
    await expect(web.getByText(readPlate).first()).toBeVisible();
  });
  await director.say("ocr2", async () => {
    await director.type(web.getByPlaceholder("03001234567"), driver.phoneNumber);
    await director.click(web.getByRole("button", { name: "Send code" }));
    await expect(web.getByText("Ask the driver to read it out", { exact: false })).toBeVisible();
    // The driver reads the code from their phone to security, who types it in.
    const code = await readOtp(driver.phoneNumber, "event-entry");
    await web.getByRole("textbox", { name: "OTP Input 1" }).click();
    await web.keyboard.type(code, { delay: 120 });
    await expect(web.getByText("A-1-02", { exact: true }).first()).toBeVisible();
  });

  // ── Plate recognition on real street footage (only when a clip was evaluated) ─────────
  if (ocrEvalDir) {
    const evaluation: OcrEvaluation = JSON.parse(fs.readFileSync(path.join(ocrEvalDir, "report.json"), "utf8"));
    const stage = path.join(ocrEvalDir, "stage.html");
    fs.writeFileSync(stage, realFootageCard(evaluation));
    await title.goto(pathToFileURL(stage).href);
    await director.cut(title);
    await director.chapter(CHAPTERS.realFootage);
    await director.say("real1");
    await director.say("real2");
    await director.say("real3");
  }
  await director.chapter(CHAPTERS.events);

  await stranger.goto(`/event/${publicToken}`);
  await director.cut(stranger);
  await director.say("event7", async () => {
    await director.click(stranger.getByRole("button", { name: /report a problem with a car/i }));
    await director.type(stranger.getByPlaceholder("e.g. LEA 4729 or A-3-07"), "A-1-01");
    await director.click(stranger.getByRole("button", { name: "Continue" }));
    await director.type(
      stranger.getByPlaceholder(/blocking the exit/i),
      "The car is blocking the exit lane and its headlights are on.",
    );
  });
  await director.say("event8", async () => {
    await director.click(stranger.getByRole("button", { name: /notify driver/i }));
    await expect(stranger.getByText("Driver Notified!")).toBeVisible();
    // The page opens the anonymous chat by itself a moment later; the reporter adds a line.
    await expect(stranger).toHaveURL(/\/contact\/s\//, { timeout: 15_000 });
    await director.type(stranger.getByPlaceholder("Type a message..."), "Please hurry, the exit lane is blocked!");
    await director.click(stranger.getByRole("button", { name: "Send message" }));
  });

  await web.goto(`${eventUrl}/incidents`);
  await director.cut(web);
  await director.say("event9", () => director.pointAt(web.getByRole("cell").filter({ hasText: registered.plate }).first()));
  await director.say("event10", async () => {
    await director.click(web.getByRole("button", { name: "Resolve" }));
    await director.type(web.getByPlaceholder(/driver was contacted/i), "Driver moved the car and switched the lights off.");
    await director.click(web.getByRole("button", { name: "Mark as Resolved" }));
    await expect(web.getByText("Resolved", { exact: true }).first()).toBeVisible();
  });
  await director.say("event11", async () => {
    await web.goto(eventUrl);
    await expect(web.getByText(`${readPlate} Entered`)).toBeVisible();
    await director.scroll(web, 700, 2_500);
  });
  // The driver who registered by QR is alerted by SMS and opens the private chat.
  const [ownerChat] = await waitForSms(registered.phoneNumber, /\/contact\/o\/[a-f0-9]{64}/);
  const owner = await director.camera("owner", E2E_URLS.web);
  await owner.goto(ownerChat);
  await director.cut(owner);
  await director.say("reply1", () => expect(owner.getByText("Please hurry, the exit lane is blocked!")).toBeVisible());
  await director.say("reply2", async () => {
    await director.click(owner.getByRole("button", { name: "Suggest replies" }));
    const chips = owner.getByLabel("Suggested replies").locator(".ant-tag");
    await expect(chips.first()).toBeVisible({ timeout: 45_000 });
    await owner.waitForTimeout(1_800);
    await director.click(chips.first());
  });

  // The organizer's AI: a briefing on the overview, and the Copilot.
  await web.goto(eventUrl);
  await director.cut(web);
  await director.say("ai1", async () => {
    const briefing = web.getByRole("region", { name: "AI briefing" });
    await expect(briefing).toBeVisible();
    // The briefing was first written while the lot was still empty; ask for a fresh one that matches the numbers below.
    await director.click(briefing.getByRole("button", { name: "Refresh the briefing" }));
    await expect(briefing.locator("p").first()).not.toBeEmpty({ timeout: 45_000 });
    await web.waitForTimeout(5_500);
  });
  await director.say("ai2", async () => {
    await director.clickDirect(web.getByRole("button", { name: "Ask PakLink Copilot" }));
    await director.click(web.getByRole("button", { name: "Summarise the last hour" }));
    await expect(web.getByRole("button", { name: "Send" })).toBeVisible({ timeout: 60_000 });
  });
  await director.say("ai3", async () => {
    await director.type(web.getByLabel("Ask the Copilot"), "When was the gate busiest?");
    await director.clickDirect(web.getByRole("button", { name: "Send" }));
    await expect(web.getByRole("button", { name: "Send" })).toBeVisible({ timeout: 60_000 });
    await web.waitForTimeout(1_500);
    await web.keyboard.press("Escape");
  });
  await director.say("event12", async () => {
    await director.scroll(web, -700, 800);
    await director.click(web.getByRole("navigation", { name: "Event sections" }).getByRole("link", { name: "Staff" }));
  });

  // ── Platform overview ───────────────────────────────────────────────────
  await admin.goto("/");
  await director.cut(admin);
  await director.chapter(CHAPTERS.platform);
  await director.say("admin3", async () => {
    await expect(admin.getByText("Orders placed", { exact: true })).toBeVisible();
    await director.pointAt(admin.getByText("Orders placed", { exact: true }));
    await admin.waitForTimeout(600);
    await director.scroll(admin, 500, 2_000);
  });

  // ── Outro ───────────────────────────────────────────────────────────────
  await title.setContent(titleCard("PakLink", "Reachable cars. Calm events."));
  await director.cut(title);
  await director.chapter(CHAPTERS.outro);
  await director.say("outro");

  await director.wrap();
});
