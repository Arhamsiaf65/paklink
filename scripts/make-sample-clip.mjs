#!/usr/bin/env node
/**
 * Renders the clip behind the gate's "Play sample clip" button: two cars drive up to a gate camera one
 * after the other, each stopping long enough for the plate to be read. The plates match the QA seed
 * (QA 2026 is a pre-registered VIP; LEA 4729 is a new car), so the demo needs no webcam and no printed plate.
 * It is synthetic and says so on the page: real footage is scored separately with `npm run ocr:eval`.
 *
 *   node scripts/make-sample-clip.mjs
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { chromium } from "@playwright/test";
import { ROOT_DIR, WEB_DIR } from "./lib/paths.mjs";
import { run } from "./lib/process.mjs";

const WIDTH = 1280;
const HEIGHT = 720;
const FPS = 10;
const OUTPUT = path.join(WEB_DIR, "public", "demo", "gate-sample.webm");

const CARS = [
  { plate: "QA 2026", body: "#f4f4f2" },
  { plate: "LEA 4729", body: "#2f5d8a" },
];
// Seconds: drive in, stand still so the plate can be read, drive out.
const DRIVE_IN = 2;
const STAND = 3;
const DRIVE_OUT = 2;
const PAUSE_BETWEEN = 0.5;

const scene = ({ plate, body }) => `
  <body style="margin:0;width:${WIDTH}px;height:${HEIGHT}px;overflow:hidden;background:linear-gradient(#cfd8e0 0 40%,#5d6166 40%);font-family:Arial,sans-serif">
    <div style="position:absolute;left:0;right:0;top:300px;height:14px;background:#8b9096"></div>
    <div id="car" style="position:absolute;top:210px;left:0;width:760px;height:380px;transform:translateX(-900px)">
      <div style="position:absolute;left:60px;top:0;width:640px;height:200px;border-radius:90px 90px 20px 20px;background:${body};box-shadow:inset 0 -20px 0 rgba(0,0,0,.12)"></div>
      <div style="position:absolute;left:0;top:120px;width:760px;height:230px;border-radius:40px;background:${body};box-shadow:inset 0 -24px 0 rgba(0,0,0,.14)"></div>
      <div style="position:absolute;left:70px;top:300px;width:130px;height:130px;border-radius:50%;background:#1b1c1e;border:14px solid #3b3e42"></div>
      <div style="position:absolute;left:560px;top:300px;width:130px;height:130px;border-radius:50%;background:#1b1c1e;border:14px solid #3b3e42"></div>
      <div style="position:absolute;left:200px;top:215px;background:#fff;border:7px solid #111;border-radius:12px;padding:6px 26px;font:bold 78px Arial,sans-serif;letter-spacing:6px;color:#111;white-space:nowrap">${plate}</div>
    </div>
  </body>`;

const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

async function main() {
  const frames = fs.mkdtempSync(path.join(os.tmpdir(), "paklink-clip-"));
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT } });
  let index = 0;
  const snap = async (x) => {
    await page.evaluate((offset) => ((document.getElementById("car")).style.transform = `translateX(${offset}px)`), x);
    await page.screenshot({ path: path.join(frames, `frame-${String(index++).padStart(4, "0")}.jpg`), type: "jpeg", quality: 85 });
  };
  const STOP_X = 260;

  for (const car of CARS) {
    await page.setContent(scene(car));
    for (let i = 0; i < DRIVE_IN * FPS; i += 1) await snap(-900 + (STOP_X + 900) * ease((i + 1) / (DRIVE_IN * FPS)));
    for (let i = 0; i < STAND * FPS; i += 1) await snap(STOP_X);
    for (let i = 0; i < DRIVE_OUT * FPS; i += 1) await snap(STOP_X + (WIDTH - STOP_X + 100) * ease((i + 1) / (DRIVE_OUT * FPS)));
    for (let i = 0; i < PAUSE_BETWEEN * FPS; i += 1) await snap(WIDTH + 100);
  }
  await browser.close();

  fs.mkdirSync(path.dirname(OUTPUT), { recursive: true });
  await run("ffmpeg", ["-y", "-v", "error", "-framerate", String(FPS), "-i", path.join(frames, "frame-%04d.jpg"), "-c:v", "libvpx-vp9", "-b:v", "0", "-crf", "36", "-an", OUTPUT], { cwd: ROOT_DIR });
  fs.rmSync(frames, { recursive: true, force: true });
  console.log(`Wrote ${path.relative(ROOT_DIR, OUTPUT)} (${(fs.statSync(OUTPUT).size / 1024).toFixed(0)} KB)`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
