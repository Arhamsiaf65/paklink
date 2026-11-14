#!/usr/bin/env node
/**
 * Measures plate recognition on real footage.
 *
 * Usage: npm run ocr:eval -- <video> [--labels <file>] [--fps 2]
 *   <video>   a real clip of traffic (mp4/webm/mov)
 *   --labels  the team's hand-checked list of plates and when they are on screen;
 *             defaults to "<video name>.labels.json" next to the video
 *
 * Writes demo-output/ocr-eval/<clip>/: annotated.webm (plates boxed), detections.json,
 * report.json and report.md (plates read, letters read, false plates).
 */
import fs from "node:fs";
import path from "node:path";
import { loadBackendEnv, deriveInfraEnv } from "./lib/env.mjs";
import { composeUp } from "./lib/infra.mjs";
import { evaluateClip } from "./lib/ocr-eval.mjs";
import { fail } from "./lib/process.mjs";

const option = (name) => {
  const index = process.argv.indexOf(`--${name}`);
  return index > 0 ? process.argv[index + 1] : undefined;
};

async function main() {
  const video = process.argv.slice(2).find((arg, i, all) => !arg.startsWith("--") && !all[i - 1]?.startsWith("--"));
  if (!video || !fs.existsSync(video)) {
    throw new Error("Usage: npm run ocr:eval -- <video> [--labels <file>] [--fps 2]");
  }
  const labelsFile = option("labels") ?? path.join(path.dirname(video), `${path.basename(video, path.extname(video))}.labels.json`);

  await composeUp(deriveInfraEnv(loadBackendEnv()), { withOcr: true });
  await evaluateClip({ video: path.resolve(video), labelsFile, fps: Number(option("fps") ?? 2) });
}

main().catch((error) => {
  fail(error.message);
  process.exit(1);
});
