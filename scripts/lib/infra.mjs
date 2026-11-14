import net from "node:net";
import { ROOT_DIR, BACKEND_DIR } from "./paths.mjs";
import { log, run } from "./process.mjs";

const COMPOSE_CONTAINER_PREFIX = "parklink-";

export async function assertDockerRunning() {
  try {
    await run("docker", ["info", "--format", "{{.ServerVersion}}"], { quiet: true });
  } catch {
    throw new Error("Docker is not running. Start Docker Desktop and try again.");
  }
}

async function containerPublishingPort(port) {
  const output = await run("docker", ["ps", "--filter", `publish=${port}`, "--format", "{{.Names}}"], {
    quiet: true,
  });
  return output
    .split(/\r?\n/)
    .map((name) => name.trim())
    .filter(Boolean);
}

function isPortAcceptingConnections(port) {
  return new Promise((resolve) => {
    const socket = net.connect({ host: "127.0.0.1", port: Number(port) });
    socket.setTimeout(1000);
    socket.once("connect", () => {
      socket.destroy();
      resolve(true);
    });
    socket.once("timeout", () => {
      socket.destroy();
      resolve(false);
    });
    socket.once("error", () => resolve(false));
  });
}

/**
 * A port can be taken by another project's container or by a native service (e.g. a
 * Windows PostgreSQL install). Docker may still bind it on IPv6, so the clash only shows
 * up later as a confusing auth error — detect it up front and name the culprit.
 */
async function assertPortFree(port) {
  const containers = await containerPublishingPort(port);
  if (containers.some((name) => name.startsWith(COMPOSE_CONTAINER_PREFIX))) return;

  if (containers.length > 0) {
    throw new Error(
      `Port ${port} is held by container(s): ${containers.join(", ")}. ` +
        `Stop them first (docker stop ${containers.join(" ")}) or change the port in be/.env.`,
    );
  }
  if (await isPortAcceptingConnections(port)) {
    throw new Error(
      `Port ${port} is already used by a non-Docker process (often a locally installed service). ` +
        `Stop that service or change the port in be/.env (DATABASE_URL / REDIS_URL).`,
    );
  }
}

/**
 * The test servers must bind these ports themselves. A previous run on Windows can take a few
 * seconds to release them, and Playwright then only says "webServer exited early", so wait
 * briefly and otherwise name the real problem.
 */
export async function waitForPortsFree(ports, { timeoutMs = 20_000 } = {}) {
  const deadline = Date.now() + timeoutMs;
  let busy = ports;
  while (Date.now() < deadline) {
    busy = [];
    for (const port of ports) if (await isPortAcceptingConnections(port)) busy.push(port);
    if (busy.length === 0) return;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`Port(s) ${busy.join(", ")} are still in use. Stop "npm run dev" or any other server on them and try again.`);
}

const composeArgs = (withOcr) => (withOcr ? ["compose", "--profile", "ocr"] : ["compose"]);

// Postgres answers an SSLRequest with a single byte ("S" or "N"); Redis answers any command,
// even unauthenticated, with a reply line. A bare TCP connect is not enough: see below.
const POSTGRES_SSL_REQUEST = Buffer.from([0, 0, 0, 8, 0x04, 0xd2, 0x16, 0x2f]);
const REDIS_PING = Buffer.from("PING\r\n");

function answersProtocolProbe(port, probe) {
  return new Promise((resolve) => {
    const socket = net.connect({ host: "127.0.0.1", port: Number(port) });
    const finish = (reachable) => {
      socket.destroy();
      resolve(reachable);
    };
    socket.setTimeout(3000);
    socket.once("connect", () => socket.write(probe));
    socket.once("data", () => finish(true));
    socket.once("timeout", () => finish(false));
    socket.once("close", () => finish(false));
    socket.once("error", () => finish(false));
  });
}

async function unreachableServices(infraEnv) {
  const checks = [
    ["postgres", infraEnv.POSTGRES_PORT, POSTGRES_SSL_REQUEST],
    ["redis", infraEnv.REDIS_PORT, REDIS_PING],
  ];
  const results = await Promise.all(
    checks.map(async ([service, port, probe]) => ((await answersProtocolProbe(port, probe)) ? null : service)),
  );
  return results.filter(Boolean);
}

/**
 * Docker's healthchecks run inside the containers, so they stay green when Docker Desktop's
 * host port forwarding goes stale (typically after the PC sleeps): the port still accepts TCP
 * but closes every connection, which Prisma reports as a misleading P1001. Probe from the
 * host, restart our containers once if needed, and otherwise fail with the real cause.
 */
async function assertReachableFromHost(infraEnv) {
  const unreachable = await unreachableServices(infraEnv);
  if (unreachable.length === 0) return;

  log(`Docker reports ${unreachable.join(", ")} healthy but the host cannot reach it; restarting...`);
  await run("docker", ["compose", "restart", ...unreachable], { cwd: ROOT_DIR, env: infraEnv, quiet: true });
  await run("docker", ["compose", "up", "-d", "--wait", ...unreachable], { cwd: ROOT_DIR, env: infraEnv, quiet: true });

  const stillUnreachable = await unreachableServices(infraEnv);
  if (stillUnreachable.length > 0) {
    throw new Error(
      `${stillUnreachable.join(", ")} is running but unreachable from the host. ` +
        `Restart Docker Desktop and try again.`,
    );
  }
}

export async function composeUp(infraEnv, { withOcr = false } = {}) {
  await assertDockerRunning();
  await assertPortFree(infraEnv.POSTGRES_PORT);
  await assertPortFree(infraEnv.REDIS_PORT);
  if (withOcr) await assertPortFree(infraEnv.OCR_PORT);

  log(`Starting Docker services (postgres, redis${withOcr ? ", ocr" : ""})...`);
  // --build picks up OCR code changes; unchanged layers (the ~2 GB of dependencies) come from cache.
  const buildFlag = withOcr ? ["--build"] : [];
  await run("docker", [...composeArgs(withOcr), "up", "-d", "--wait", ...buildFlag], { cwd: ROOT_DIR, env: infraEnv });
  await assertReachableFromHost(infraEnv);
  log("Docker services are healthy.");
}

export async function composeDown(infraEnv, { removeVolumes = false } = {}) {
  const args = ["compose", "--profile", "ocr", "down"];
  if (removeVolumes) args.push("--volumes");
  await run("docker", args, { cwd: ROOT_DIR, env: infraEnv });
}

/**
 * The project has no migration history, so the schema is applied with `prisma db push`.
 * Prisma refuses changes that would drop data — that is intentional; resolve those by hand.
 * Prisma creates the database if it does not exist yet.
 */
export async function prepareDatabase(databaseUrl) {
  const env = { DATABASE_URL: databaseUrl };
  log("Generating Prisma client...");
  await run("npx", ["prisma", "generate"], { cwd: BACKEND_DIR, env, quiet: true });

  log("Syncing database schema...");
  await run("npx", ["prisma", "db", "push"], { cwd: BACKEND_DIR, env, quiet: true });
}

export async function seedAdmin(databaseUrl, { email, password, displayName }) {
  if (!email || !password) {
    log("ADMIN_SEED_EMAIL / ADMIN_SEED_PASSWORD not set in be/.env; skipping admin seed.");
    return;
  }
  await run("npx", ["tsx", "seed-admin.ts"], {
    cwd: BACKEND_DIR,
    env: {
      DATABASE_URL: databaseUrl,
      ADMIN_SEED_EMAIL: email,
      ADMIN_SEED_PASSWORD: password,
      ...(displayName && { ADMIN_SEED_DISPLAY_NAME: displayName }),
    },
    quiet: true,
  });
  log(`Admin user ready: ${email}`);
}

const POSTGRES_CONTAINER = "parklink-postgres";
const DISPOSABLE_DATABASE = /_demo$/;

/**
 * Drops a disposable database so the next schema sync recreates it empty. Only databases
 * named "*_demo" (created and owned by the demo recorder) can be dropped this way.
 */
export async function dropDisposableDatabase(infraEnv, databaseUrl) {
  const name = new URL(databaseUrl).pathname.replace(/^\//, "");
  if (!DISPOSABLE_DATABASE.test(name)) {
    throw new Error(`Refusing to drop "${name}": only *_demo databases are disposable.`);
  }
  log(`Recreating the disposable database ${name}...`);
  await run(
    "docker",
    ["exec", POSTGRES_CONTAINER, "dropdb", "--if-exists", "--force", "-U", infraEnv.POSTGRES_USER, name],
    { quiet: true },
  );
}

/** Fills a *_demo database with the believable Pakistani world from be/seed-demo-world.ts. */
export async function seedDemoWorld(databaseUrl) {
  log("Seeding the demo world...");
  await run("npx", ["tsx", "seed-demo-world.ts"], { cwd: BACKEND_DIR, env: { DATABASE_URL: databaseUrl }, quiet: true });
}
