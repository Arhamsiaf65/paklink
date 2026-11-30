#!/usr/bin/env node
/**
 * Records the narrated PakLink product walkthrough:
 *   1. voices every line in e2e/demo/narration.ts,
 *   2. recreates the disposable "<db>_demo" database, fills it with a believable Pakistani
 *      world (be/seed-demo-world.ts) and runs e2e/demo/walkthrough.demo.ts on the full stack,
 *      including the PaddleOCR plate-recognition container for the gate scene,
 *   3. edits the recordings and the voice-over into demo-output/paklink-demo.mp4 (+ .srt).
 *
 * Real footage: put a traffic clip in demo-input/ocr/ with its hand-checked
 * "<clip>.labels.json" (see README) and the video gains a chapter showing plate recognition
 * on that clip, with the score measured on it. Without a clip that chapter is left out.
 *
 * By default the video has NO voice-over: scenes are captioned on screen with short product-video lines
 * (CAPTIONS in e2e/demo/narration.ts) and each scene is held long enough to read them. Pass --music=<file>
 * to put a track you have the rights to under it. A voice is opt-in with --voice-engine=edge or windows.
 *
 * Usage: npm run demo:video [-- --music=path/to/track.mp3] [-- --voice-engine=edge --voice=ur-PK-AsadNeural --rate=+0%]
 *   The default voice is Microsoft's Pakistani neural voice "Asad" through edge-tts, which needs
 *   internet and sends only the narration text to Microsoft's speech service. edge-tts is
 *   installed into demo-output/.tts-venv the first time. --voice-engine=windows uses the
 *   offline Windows voices instead (--voice=Mark / Zira / David).
 */
import fs from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { pathToFileURL } from "node:url";
import { ROOT_DIR } from "./lib/paths.mjs";
import { log, fail, run } from "./lib/process.mjs";
import { probeDurationMs, renderDemo } from "./lib/demo-render.mjs";
import { runPlaywrightOnStack } from "./lib/e2e-run.mjs";
import { evaluateClip } from "./lib/ocr-eval.mjs";
import { loadBackendEnv, deriveInfraEnv } from "./lib/env.mjs";
import { composeUp } from "./lib/infra.mjs";

const DEMO_DIR = path.join(ROOT_DIR, "demo-output");
const NARRATION_DIR = path.join(DEMO_DIR, "narration");
const OUTPUT_FILE = path.join(DEMO_DIR, "paklink-demo.mp4");
const FOOTAGE_DIR = path.join(ROOT_DIR, "demo-input", "ocr");
const VIDEO_EXTENSIONS = new Set([".mp4", ".webm", ".mov", ".mkv", ".ogv"]);
const REAL_FOOTAGE_LINES = ["real1", "real2", "real3"];
const TTS_VENV = path.join(DEMO_DIR, ".tts-venv");
const TTS_PYTHON = path.join(TTS_VENV, "Scripts", "python.exe");
const EDGE_TTS_VERSION = "7.3.1";

// The platform admin who appears on screen; the password is throwaway, like the E2E admin's.
const DEMO_ADMIN = { email: "sana.iqbal@paklink.pk", displayName: "Sana Iqbal" };

const option = (name, fallback) =>
  process.argv.find((arg) => arg.startsWith(`--${name}=`))?.split("=").slice(1).join("=") ?? fallback;

async function assertTooling() {
  if (process.platform !== "win32") {
    throw new Error("The demo recorder targets Windows (speech tooling and paths); run it on Windows.");
  }
  try {
    await run("ffmpeg", ["-version"], { quiet: true });
    await run("ffprobe", ["-version"], { quiet: true });
  } catch {
    throw new Error("ffmpeg/ffprobe not found on PATH. Install it (e.g. winget install Gyan.FFmpeg).");
  }
}

async function ensureEdgeTts() {
  if (fs.existsSync(TTS_PYTHON)) return;
  log("Installing edge-tts into demo-output/.tts-venv (first run only)...");
  await run("py", ["-3", "-m", "venv", TTS_VENV], { quiet: true });
  await run(TTS_PYTHON, ["-m", "pip", "install", "--quiet", "--disable-pip-version-check", `edge-tts==${EDGE_TTS_VERSION}`], {
    quiet: true,
  });
}

/** Neural voice: each line goes through a text file, so no shell ever sees the narration. */
async function voiceWithEdgeTts(lines, voice, rate) {
  await ensureEdgeTts();
  for (const { id } of lines) {
    const textFile = path.join(NARRATION_DIR, `${id}.txt`);
    const mp3 = path.join(NARRATION_DIR, `${id}.mp3`);
    await run(TTS_PYTHON, ["-m", "edge_tts", "--voice", voice, `--rate=${rate}`, "--file", textFile, "--write-media", mp3], {
      quiet: true,
    });
    // The renderer mixes WAV; resample once here so every line has the same format.
    await run("ffmpeg", ["-y", "-v", "error", "-i", mp3, "-ar", "48000", "-ac", "1", path.join(NARRATION_DIR, `${id}.wav`)], {
      quiet: true,
    });
  }
}

async function voiceWithWindows(lines, voice) {
  const linesFile = path.join(NARRATION_DIR, "lines.json");
  fs.writeFileSync(linesFile, JSON.stringify(lines));
  await run("powershell", [
    "-NoProfile", "-ExecutionPolicy", "Bypass",
    "-File", path.join(ROOT_DIR, "scripts", "lib", "tts-windows.ps1"),
    "-LinesJson", linesFile, "-OutDir", NARRATION_DIR, "-Voice", voice,
  ], { quiet: true });
}

/** The first clip in demo-input/ocr that has a labels file next to it. */
function findFootage() {
  if (!fs.existsSync(FOOTAGE_DIR)) return null;
  for (const file of fs.readdirSync(FOOTAGE_DIR).sort()) {
    if (!VIDEO_EXTENSIONS.has(path.extname(file).toLowerCase())) continue;
    const labelsFile = path.join(FOOTAGE_DIR, `${path.basename(file, path.extname(file))}.labels.json`);
    if (fs.existsSync(labelsFile)) return { video: path.join(FOOTAGE_DIR, file), labelsFile };
    log(`Skipping ${file}: no ${path.basename(labelsFile)} next to it.`);
  }
  return null;
}

const plural = (count, noun) => `${count} ${noun}${count === 1 ? "" : "s"}`;

/** The spoken score comes from the measurement, never from a script. */
function scoreLine({ summary }) {
  const falseReadings = summary.falsePlates === 0 ? "with no false readings" : `with ${plural(summary.falsePlates, "false reading")}`;
  const misses = summary.platesRead < summary.platesLabelled ? " That is why a person always confirms at the gate." : "";
  return `Against ${plural(summary.platesLabelled, "plate")} the team checked by eye, it read ${summary.platesRead} correctly, ${falseReadings}.${misses}`;
}

/** How long a caption stays up so it can be read comfortably: about three words a second, with a floor and a ceiling. */
const captionDurationMs = (text) => Math.min(Math.max(1800 + text.split(/\s+/).length * 330, 2800), 7500);

/** The silent version: captions only, held for their reading time. */
async function captionNarration(overrides, { includeRealFootage }) {
  const { CAPTIONS } = await import(pathToFileURL(path.join(ROOT_DIR, "e2e", "demo", "narration.ts")).href);
  const lines = Object.entries({ ...CAPTIONS, ...overrides }).filter(([id]) => includeRealFootage || !REAL_FOOTAGE_LINES.includes(id));
  fs.rmSync(NARRATION_DIR, { recursive: true, force: true });
  fs.mkdirSync(NARRATION_DIR, { recursive: true });
  log(`Captioning ${lines.length} scenes (no voice-over)...`);
  fs.writeFileSync(path.join(NARRATION_DIR, "durations.json"), JSON.stringify(Object.fromEntries(lines.map(([id, text]) => [id, captionDurationMs(text)])), null, 2));
  fs.writeFileSync(path.join(NARRATION_DIR, "texts.json"), JSON.stringify(Object.fromEntries(lines), null, 2));
}

async function voiceNarration(overrides, { includeRealFootage }) {
  const { NARRATION } = await import(pathToFileURL(path.join(ROOT_DIR, "e2e", "demo", "narration.ts")).href);
  const lines = Object.entries({ ...NARRATION, ...overrides })
    .filter(([id]) => includeRealFootage || !REAL_FOOTAGE_LINES.includes(id))
    .map(([id, text]) => ({ id, text }));

  fs.rmSync(NARRATION_DIR, { recursive: true, force: true });
  fs.mkdirSync(NARRATION_DIR, { recursive: true });
  for (const { id, text } of lines) fs.writeFileSync(path.join(NARRATION_DIR, `${id}.txt`), text);

  const engine = option("voice-engine", "edge");
  log(`Voicing ${lines.length} narration lines (${engine})...`);
  if (engine === "windows") {
    await voiceWithWindows(lines, option("voice", "Mark"));
  } else if (engine === "edge") {
    await voiceWithEdgeTts(lines, option("voice", "ur-PK-AsadNeural"), option("rate", "+0%"));
  } else {
    throw new Error(`Unknown --voice-engine "${engine}". Use "edge" or "windows".`);
  }

  const durations = {};
  for (const { id } of lines) durations[id] = await probeDurationMs(path.join(NARRATION_DIR, `${id}.wav`));
  fs.writeFileSync(path.join(NARRATION_DIR, "durations.json"), JSON.stringify(durations, null, 2));
  // The walkthrough captions exactly what was voiced.
  fs.writeFileSync(path.join(NARRATION_DIR, "texts.json"), JSON.stringify(Object.fromEntries(lines.map(({ id, text }) => [id, text])), null, 2));
}

async function main() {
  await assertTooling();
  fs.rmSync(path.join(DEMO_DIR, "raw"), { recursive: true, force: true });

  const footage = findFootage();
  let evaluation = null;
  if (footage) {
    await composeUp(deriveInfraEnv(loadBackendEnv()), { withOcr: true });
    evaluation = await evaluateClip({ ...footage, fps: Number(option("ocr-fps", "2")) });
  } else {
    log(`No real footage in ${FOOTAGE_DIR}; the real-footage chapter is left out.`);
  }
  const voiced = option("voice-engine", "none") !== "none";
  const narrate = voiced ? voiceNarration : captionNarration;
  await narrate(evaluation ? { real3: scoreLine(evaluation.report) } : {}, { includeRealFootage: Boolean(evaluation) });

  log("Recording the walkthrough (this takes a few minutes)...");
  await runPlaywrightOnStack({
    withOcr: true,
    playwrightArgs: ["--project=demo"],
    databaseSuffix: "demo",
    freshDemoWorld: true,
    admin: { ...DEMO_ADMIN, password: randomBytes(18).toString("base64url") },
    env: { E2E_DEMO_DIR: DEMO_DIR, E2E_OCR_EVAL_DIR: evaluation?.outDir ?? "", ...(option("ai", "live") === "live" ? {} : { E2E_DEMO_AI: "off" }) },
  });

  const { outputFile, srtFile, durationMs } = await renderDemo({
    demoDir: DEMO_DIR,
    narrationDir: voiced ? NARRATION_DIR : null,
    musicFile: option("music", ""),
    outputFile: OUTPUT_FILE,
  });
  log(`Done: ${outputFile} (${Math.round(durationMs / 1000)}s), captions: ${srtFile}`);
}

main().catch((error) => {
  fail(error.message);
  process.exit(1);
});
