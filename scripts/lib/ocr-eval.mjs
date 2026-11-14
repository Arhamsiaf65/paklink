import fs from "node:fs";
import path from "node:path";
import { ROOT_DIR } from "./paths.mjs";
import { log, run } from "./process.mjs";

const OCR_CONTAINER = "parklink-ocr";
const CONTAINER_DIR = "/tmp/ocr-eval";
// A reading counts for a labelled plate if it appears within this many seconds of the
// plate's on-screen window (labels are written by eye, so their edges are approximate).
const TIME_SLACK_S = 0.5;
// A wrong reading seen in at least this many sampled frames is a false plate; fewer is noise.
const FALSE_PLATE_MIN_SAMPLES = 2;

export const OCR_EVAL_DIR = path.join(ROOT_DIR, "demo-output", "ocr-eval");

const digitsOf = (plate) => plate.replace(/\D/g, "");
const lettersOf = (plate) => plate.toUpperCase().replace(/[^A-Z]/g, "");

/**
 * Labels are written by the team after watching the clip:
 * { source: { title, author, license, url }, plates: [{ plate: "LEA 1234", from: 2.0, to: 6.5 }] }
 */
export function readLabels(labelsFile) {
  if (!fs.existsSync(labelsFile)) {
    throw new Error(`No labels at ${labelsFile}. Write the plates visible in the clip and when (see README, "OCR on real footage").`);
  }
  const labels = JSON.parse(fs.readFileSync(labelsFile, "utf8"));
  if (!Array.isArray(labels.plates) || labels.plates.length === 0) {
    throw new Error(`${labelsFile} lists no plates.`);
  }
  return labels;
}

const readingMatchesLabel = (reading, label) =>
  reading.digits === digitsOf(label.plate) && (!reading.letters || reading.letters === lettersOf(label.plate));

/** Pure: compares every sampled reading with the labelled plates. */
export function scoreDetections(detections, labels) {
  const readings = detections.samples.flatMap((sample) => sample.plates.map((plate) => ({ ...plate, time: sample.time })));

  const perPlate = labels.plates.map((label) => {
    const inWindow = readings.filter(
      (reading) => reading.time >= label.from - TIME_SLACK_S && reading.time <= label.to + TIME_SLACK_S,
    );
    const correct = inWindow.filter((reading) => readingMatchesLabel(reading, label));
    const best = correct.reduce((top, reading) => (!top || reading.confidence > top.confidence ? reading : top), null);
    return {
      plate: label.plate,
      from: label.from,
      to: label.to,
      read: correct.length > 0,
      lettersRead: correct.some((reading) => reading.letters === lettersOf(label.plate)),
      firstReadAt: correct.length ? Math.min(...correct.map((reading) => reading.time)) : null,
      samplesRead: correct.length,
      bestConfidence: best?.confidence ?? null,
    };
  });

  const unmatched = readings.filter(
    (reading) =>
      !labels.plates.some(
        (label) =>
          readingMatchesLabel(reading, label) && reading.time >= label.from - TIME_SLACK_S && reading.time <= label.to + TIME_SLACK_S,
      ),
  );
  const unmatchedByText = new Map();
  for (const reading of unmatched) {
    unmatchedByText.set(reading.text, (unmatchedByText.get(reading.text) ?? 0) + 1);
  }
  const falsePlates = [...unmatchedByText].filter(([, count]) => count >= FALSE_PLATE_MIN_SAMPLES).map(([text, samples]) => ({ text, samples }));

  const read = perPlate.filter((plate) => plate.read);
  return {
    summary: {
      platesLabelled: perPlate.length,
      platesRead: read.length,
      lettersRead: perPlate.filter((plate) => plate.lettersRead).length,
      readRate: perPlate.length ? read.length / perPlate.length : 0,
      falsePlates: falsePlates.length,
      transientMisreads: unmatched.length - falsePlates.reduce((sum, plate) => sum + plate.samples, 0),
      averageConfidence: read.length ? read.reduce((sum, plate) => sum + plate.bestConfidence, 0) / read.length : 0,
      framesSampled: detections.samples.length,
      sampleFps: detections.sampleFps,
      processingSeconds: detections.seconds,
    },
    perPlate,
    falsePlates,
  };
}

function writeMarkdownReport(file, { source }, score, clipName) {
  const { summary } = score;
  const percent = (value) => `${Math.round(value * 100)}%`;
  const rows = score.perPlate.map(
    (plate) =>
      `| ${plate.plate} | ${plate.from}–${plate.to} s | ${plate.read ? "yes" : "**no**"} | ${plate.lettersRead ? "yes" : "no"} | ${plate.firstReadAt ?? "–"} | ${plate.bestConfidence ? percent(plate.bestConfidence) : "–"} |`,
  );
  fs.writeFileSync(
    file,
    [
      `# Plate recognition on real footage: ${clipName}`,
      "",
      source ? `Footage: "${source.title}" by ${source.author}, ${source.license} (${source.url})` : "",
      "",
      `- Plates read correctly: **${summary.platesRead} of ${summary.platesLabelled}** (${percent(summary.readRate)}); letters too: ${summary.lettersRead}`,
      `- False plates (a wrong reading seen in ${FALSE_PLATE_MIN_SAMPLES}+ frames): ${summary.falsePlates}; one-frame misreads: ${summary.transientMisreads}`,
      `- ${summary.framesSampled} frames sampled at ${summary.sampleFps} fps, processed in ${summary.processingSeconds} s`,
      "",
      "| Plate (labelled) | On screen | Read | Letters | First read at (s) | Best confidence |",
      "| --- | --- | --- | --- | --- | --- |",
      ...rows,
      "",
      score.falsePlates.length ? `False plates: ${score.falsePlates.map((plate) => `${plate.text} (${plate.samples} frames)`).join(", ")}` : "No false plates.",
      "",
    ].join("\n"),
  );
}

/**
 * Runs the OCR service over a real clip inside its container, scores it against the team's
 * labels and writes demo-output/ocr-eval/<clip>/{annotated.webm, detections.json, report.json, report.md}.
 * The OCR container must be running (npm run dev:ocr, or composeUp with OCR).
 */
export async function evaluateClip({ video, labelsFile, fps = 2 }) {
  const clipName = path.basename(video, path.extname(video));
  const outDir = path.join(OCR_EVAL_DIR, clipName);
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });
  const labels = readLabels(labelsFile);

  log(`Running plate recognition over ${path.basename(video)} at ${fps} fps...`);
  const containerVideo = `${CONTAINER_DIR}/input${path.extname(video)}`;
  await run("docker", ["exec", OCR_CONTAINER, "rm", "-rf", CONTAINER_DIR], { quiet: true });
  await run("docker", ["exec", OCR_CONTAINER, "mkdir", "-p", CONTAINER_DIR], { quiet: true });
  await run("docker", ["cp", video, `${OCR_CONTAINER}:${containerVideo}`], { quiet: true });
  await run("docker", ["exec", OCR_CONTAINER, "python", "evaluate_video.py", containerVideo, `${CONTAINER_DIR}/out`, "--fps", String(fps)], {
    quiet: true,
  });
  for (const file of ["annotated.mp4", "detections.json"]) {
    await run("docker", ["cp", `${OCR_CONTAINER}:${CONTAINER_DIR}/out/${file}`, path.join(outDir, file)], { quiet: true });
  }

  // Playwright's Chromium cannot play H.264/MPEG-4, so the clip shown in the demo is VP9.
  await run("ffmpeg", ["-y", "-v", "error", "-i", path.join(outDir, "annotated.mp4"), "-c:v", "libvpx-vp9", "-b:v", "0", "-crf", "33", "-an", path.join(outDir, "annotated.webm")], {
    quiet: true,
  });

  const detections = JSON.parse(fs.readFileSync(path.join(outDir, "detections.json"), "utf8"));
  const score = scoreDetections(detections, labels);
  const report = { clip: clipName, source: labels.source ?? null, ...score };
  fs.writeFileSync(path.join(outDir, "report.json"), JSON.stringify(report, null, 2));
  writeMarkdownReport(path.join(outDir, "report.md"), labels, score, clipName);
  log(`Read ${score.summary.platesRead} of ${score.summary.platesLabelled} labelled plates; ${score.summary.falsePlates} false plates. Report: ${path.join(outDir, "report.md")}`);
  return { outDir, report };
}
