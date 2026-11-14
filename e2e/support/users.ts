import { expect, type APIRequestContext, type PlaywrightWorkerArgs } from "@playwright/test";
import { readOtp } from "./otp";
import { E2E_URLS } from "./env";

export interface TestUser {
  displayName: string;
  phoneNumber: string;
  password: string;
}

/** Unique Pakistani mobile (+923 and 9 digits) per call so tests never collide on the unique phone constraint. */
export function buildTestUser(overrides: Partial<TestUser> = {}): TestUser {
  const suffix = `${Date.now()}${Math.floor(Math.random() * 1_000)}`.slice(-9);
  return {
    displayName: "E2E Driver",
    phoneNumber: `+923${suffix}`,
    password: "E2e-Passw0rd!",
    ...overrides,
  };
}

/** Full OTP signup through the public API, exactly as the web app performs it. */
export async function registerUser(request: APIRequestContext, user: TestUser = buildTestUser()): Promise<TestUser> {
  const sendOtp = await request.post("/api/auth/send-otp", { data: { phoneNumber: user.phoneNumber } });
  expect(sendOtp.status(), await sendOtp.text()).toBe(200);

  const otp = await readOtp(user.phoneNumber);
  const verify = await request.post("/api/auth/verify-otp", { data: { phoneNumber: user.phoneNumber, otp } });
  expect(verify.status(), await verify.text()).toBe(200);

  const signup = await request.post("/api/auth/signup", { data: user });
  expect(signup.status(), await signup.text()).toBe(201);

  return user;
}

export async function signIn(request: APIRequestContext, user: TestUser): Promise<string> {
  const response = await request.post("/api/auth/signin", {
    data: { identifier: user.phoneNumber, password: user.password },
  });
  expect(response.status(), await response.text()).toBe(200);
  const body = await response.json();
  return body.accessToken as string;
}

export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

export interface Actor {
  api: APIRequestContext;
  user: TestUser;
  token: string;
}

/**
 * A signed-in user with their own request context. The backend prefers the access-token
 * cookie over the Authorization header, so two users must never share one context.
 */
export async function createActor(playwright: PlaywrightWorkerArgs["playwright"], overrides: Partial<TestUser> = {}): Promise<Actor> {
  const api = await playwright.request.newContext({ baseURL: E2E_URLS.backend });
  const user = await registerUser(api, buildTestUser(overrides));
  const token = await signIn(api, user);
  return { api, user, token };
}
