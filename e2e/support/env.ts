export const E2E_PORTS = Object.freeze({
  backend: Number(process.env.BACKEND_PORT ?? 3000),
  web: Number(process.env.WEB_PORT ?? 3001),
  admin: Number(process.env.ADMIN_PORT ?? 3002),
});

export const E2E_URLS = Object.freeze({
  backend: `http://localhost:${E2E_PORTS.backend}`,
  api: `http://localhost:${E2E_PORTS.backend}/api`,
  web: `http://localhost:${E2E_PORTS.web}`,
  admin: `http://localhost:${E2E_PORTS.admin}`,
});

/** These are provided by scripts/e2e.mjs; running Playwright directly without them is a setup error. */
export function requireE2eEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is not set. Run the suite with "npm run test:e2e" from the repo root.`);
  }
  return value;
}

export const e2eAdminCredentials = () => ({
  email: requireE2eEnv("E2E_ADMIN_EMAIL"),
  password: requireE2eEnv("E2E_ADMIN_PASSWORD"),
});
