import { test, expect } from "@playwright/test";
import { bearer, buildTestUser, registerUser, signIn } from "../../support/users";
import { readOtp } from "../../support/otp";
import { e2eAdminCredentials } from "../../support/env";

test.describe("Backend health", () => {
  test("health endpoint responds", async ({ request }) => {
    const response = await request.get("/health");
    expect(response.ok()).toBeTruthy();
    expect(await response.json()).toHaveProperty("msg");
  });
});

test.describe("User authentication API", () => {
  test("two refreshes racing with the same cookie both succeed, so a second tab or retry never signs the user out", async ({ request, playwright, baseURL }) => {
    const user = await registerUser(request);
    const login = await request.post("/api/auth/signin", { data: { identifier: user.phoneNumber, password: user.password } });
    expect(login.status(), await login.text()).toBe(200);
    const oldRefreshCookie = (await request.storageState()).cookies.find((cookie) => cookie.name === "refreshToken")!.value;

    // The first call rotates the token; the second still carries the old one, as a request already in flight would.
    const first = await request.post("/api/auth/refresh");
    expect(first.status(), await first.text()).toBe(200);
    const second = await playwright.request.newContext({ baseURL, extraHTTPHeaders: { Cookie: `refreshToken=${oldRefreshCookie}` } });
    const raced = await second.post("/api/auth/refresh");
    expect(raced.status(), await raced.text()).toBe(200);
    expect((await raced.json()).accessToken).toEqual(expect.any(String));
    // The racing call must not hand out a second refresh cookie: it would replace the newer one the browser holds.
    expect(raced.headers()["set-cookie"] ?? "").not.toContain("refreshToken");
    await second.dispose();

    // The browser that won keeps working with its newer cookie.
    expect((await request.post("/api/auth/refresh")).status()).toBe(200);
  });

  test("a refresh token that was replaced long ago, or never existed, is refused", async ({ playwright, baseURL }) => {
    const stranger = await playwright.request.newContext({ baseURL, extraHTTPHeaders: { Cookie: "refreshToken=not-a-real-token" } });
    expect((await stranger.post("/api/auth/refresh")).status()).toBe(401);
    await stranger.dispose();
  });

  test("signup via OTP, sign in, read profile, refresh and log out", async ({ request }) => {
    const user = await registerUser(request);
    const accessToken = await signIn(request, user);

    const me = await request.get("/api/auth/me", { headers: bearer(accessToken) });
    expect(me.status()).toBe(200);
    const meBody = await me.json();
    const profile = meBody.user ?? meBody;
    expect(profile.phoneNumber).toBe(user.phoneNumber);
    expect(profile.displayName).toBe(user.displayName);
    expect(profile).not.toHaveProperty("passwordHash");

    // The signin response set an HttpOnly refresh cookie on this request context.
    const refresh = await request.post("/api/auth/refresh");
    expect(refresh.status(), await refresh.text()).toBe(200);
    const { accessToken: rotatedToken } = await refresh.json();
    expect(rotatedToken).toBeTruthy();

    const sessions = await request.get("/api/auth/sessions", { headers: bearer(rotatedToken) });
    expect(sessions.status()).toBe(200);

    const logout = await request.post("/api/auth/logout");
    expect(logout.status()).toBe(200);

    const refreshAfterLogout = await request.post("/api/auth/refresh");
    expect(refreshAfterLogout.status()).toBe(401);
  });

  test("rejects a wrong OTP", async ({ request }) => {
    const user = buildTestUser();
    await request.post("/api/auth/send-otp", { data: { phoneNumber: user.phoneNumber } });
    const realOtp = await readOtp(user.phoneNumber);
    const wrongOtp = realOtp === "000000" ? "111111" : "000000";

    const verify = await request.post("/api/auth/verify-otp", { data: { phoneNumber: user.phoneNumber, otp: wrongOtp } });
    expect(verify.status()).toBe(400);
    expect((await verify.json()).error).toBe("Invalid OTP");
  });

  test("signup signs the new user straight in", async ({ request }) => {
    const user = buildTestUser();
    await request.post("/api/auth/send-otp", { data: { phoneNumber: user.phoneNumber } });
    await request.post("/api/auth/verify-otp", { data: { phoneNumber: user.phoneNumber, otp: await readOtp(user.phoneNumber) } });

    const signup = await request.post("/api/auth/signup", { data: user });
    expect(signup.status(), await signup.text()).toBe(201);
    const body = await signup.json();
    expect(body.accessToken).toBeTruthy();
    expect(body.user).not.toHaveProperty("passwordHash");

    const me = await request.get("/api/auth/me", { headers: bearer(body.accessToken) });
    expect((await me.json()).user.phoneNumber).toBe(user.phoneNumber);
  });

  test("refuses a weak password at signup and says what is missing", async ({ request }) => {
    const user = buildTestUser({ password: "abc123" });
    expect((await request.post("/api/auth/send-otp", { data: { phoneNumber: user.phoneNumber } })).status()).toBe(200);
    const otp = await readOtp(user.phoneNumber);
    expect((await request.post("/api/auth/verify-otp", { data: { phoneNumber: user.phoneNumber, otp } })).status()).toBe(200);

    const weak = await request.post("/api/auth/signup", { data: user });
    expect(weak.status()).toBe(400);
    const body = (await weak.json()) as { details?: { password?: string[] } };
    expect(body.details?.password).toEqual(expect.arrayContaining([expect.stringContaining("at least 8")]));

    const strong = await request.post("/api/auth/signup", { data: { ...user, password: "Strong-Pass-26" } });
    expect(strong.status(), await strong.text()).toBe(201);
  });

  test("refuses signup when the phone was never verified", async ({ request }) => {
    const signup = await request.post("/api/auth/signup", { data: buildTestUser() });
    expect(signup.status()).toBe(400);
    expect((await signup.json()).error).toBe("Phone number is not verified");
  });

  test("an admin token is not accepted on driver routes", async ({ request }) => {
    const login = await request.post("/api/admin-auth/login", { data: e2eAdminCredentials() });
    const adminToken: string = (await login.json()).data.token;
    const response = await request.get("/api/assets", { headers: bearer(adminToken) });
    expect(response.status()).toBe(401);
  });

  test("refuses a second OTP for an already registered phone", async ({ request }) => {
    const user = await registerUser(request);
    const response = await request.post("/api/auth/send-otp", { data: { phoneNumber: user.phoneNumber } });
    expect(response.status()).toBe(400);
    expect((await response.json()).error).toBe("Phone number already registered");
  });

  test("rejects wrong credentials with 401", async ({ request }) => {
    const user = await registerUser(request);
    const response = await request.post("/api/auth/signin", {
      data: { identifier: user.phoneNumber, password: "definitely-wrong" },
    });
    expect(response.status()).toBe(401);
  });

  test("requires an identifier to sign in", async ({ request }) => {
    const response = await request.post("/api/auth/signin", { data: { identifier: "  ", password: "whatever123" } });
    expect(response.status()).toBe(400);
    expect((await response.json()).error).toBe("Validation failed");
  });

  test("rejects a phone number that is not a Pakistani mobile", async ({ request }) => {
    const response = await request.post("/api/auth/send-otp", { data: { phoneNumber: "+924212345678" } });
    expect(response.status()).toBe(400);
    expect((await response.json()).error).toBe("Validation failed");
  });

  test("signs in with the local 03xx spelling, the username, or @username", async ({ request }) => {
    const user = await registerUser(request);
    const localSpelling = `0${user.phoneNumber.slice(3, 6)} ${user.phoneNumber.slice(6)}`;
    const byPhone = await request.post("/api/auth/signin", { data: { identifier: localSpelling, password: user.password } });
    expect(byPhone.status(), await byPhone.text()).toBe(200);
    const { userName } = (await byPhone.json()).user;

    for (const identifier of [userName, `@${userName}`, userName.toUpperCase()]) {
      const response = await request.post("/api/auth/signin", { data: { identifier, password: user.password } });
      expect(response.status(), `${identifier}: ${await response.text()}`).toBe(200);
    }
  });

  test("stores numbers typed without +92 in international form", async ({ request }) => {
    const user = buildTestUser();
    const send = await request.post("/api/auth/send-otp", { data: { phoneNumber: `0${user.phoneNumber.slice(3)}` } });
    expect(send.status(), await send.text()).toBe(200);
    expect((await send.json()).phoneNumber).toBe(user.phoneNumber);
    expect(await readOtp(user.phoneNumber)).toMatch(/^\d{6}$/);
  });

  test("refuses a second code within the resend cooldown", async ({ request }) => {
    const user = buildTestUser();
    expect((await request.post("/api/auth/send-otp", { data: { phoneNumber: user.phoneNumber } })).status()).toBe(200);
    const again = await request.post("/api/auth/send-otp", { data: { phoneNumber: user.phoneNumber } });
    expect(again.status()).toBe(429);
  });

  test("burns the code after five wrong guesses", async ({ request }) => {
    const user = buildTestUser();
    await request.post("/api/auth/send-otp", { data: { phoneNumber: user.phoneNumber } });
    const realOtp = await readOtp(user.phoneNumber);
    const wrongOtp = realOtp === "000000" ? "111111" : "000000";
    for (let attempt = 0; attempt < 5; attempt++) {
      await request.post("/api/auth/verify-otp", { data: { phoneNumber: user.phoneNumber, otp: wrongOtp } });
    }
    const verify = await request.post("/api/auth/verify-otp", { data: { phoneNumber: user.phoneNumber, otp: realOtp } });
    expect(verify.status()).toBe(400);
    expect((await verify.json()).error).toBe("OTP expired or not requested");
  });

  test("resets a forgotten password with an SMS code and signs out every session", async ({ request }) => {
    const user = await registerUser(request);
    await signIn(request, user);

    const forgot = await request.post("/api/auth/forgot-password", { data: { phoneNumber: user.phoneNumber } });
    expect(forgot.status(), await forgot.text()).toBe(200);
    const otp = await readOtp(user.phoneNumber, "reset");

    const newPassword = "N3w-Passw0rd!";
    const reset = await request.post("/api/auth/reset-password", { data: { phoneNumber: user.phoneNumber, otp, newPassword } });
    expect(reset.status(), await reset.text()).toBe(200);

    // The refresh cookie from before the reset belongs to a revoked session.
    expect((await request.post("/api/auth/refresh")).status()).toBe(401);

    const oldPassword = await request.post("/api/auth/signin", { data: { identifier: user.phoneNumber, password: user.password } });
    expect(oldPassword.status()).toBe(401);
    await signIn(request, { ...user, password: newPassword });
  });

  test("answers forgot-password the same way for an unknown number and sends nothing", async ({ request }) => {
    const stranger = buildTestUser();
    const forgot = await request.post("/api/auth/forgot-password", { data: { phoneNumber: stranger.phoneNumber } });
    expect(forgot.status()).toBe(200);
    await expect(readOtp(stranger.phoneNumber, "reset")).rejects.toThrow(/No reset OTP/);
  });

  test("a sign-up code cannot reset a password", async ({ request }) => {
    const user = await registerUser(request);
    const stranger = buildTestUser();
    await request.post("/api/auth/send-otp", { data: { phoneNumber: stranger.phoneNumber } });
    const signupOtp = await readOtp(stranger.phoneNumber);
    const reset = await request.post("/api/auth/reset-password", {
      data: { phoneNumber: user.phoneNumber, otp: signupOtp, newPassword: "N3w-Passw0rd!" },
    });
    expect(reset.status()).toBe(400);
  });

  test("protected routes require a token", async ({ request }) => {
    expect((await request.get("/api/auth/me")).status()).toBe(401);
    expect((await request.get("/api/assets")).status()).toBe(401);
    expect((await request.get("/api/stickers")).status()).toBe(401);
  });
});
