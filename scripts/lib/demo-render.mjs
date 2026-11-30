import fs from "node:fs";
import path from "node:path";
import { log, run } from "./process.mjs";

const FPS = 30;

export async function probeDurationMs(file) {
  const output = await run("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file], {
    quiet: true,
  });
  return Math.round(Number.parseFloat(output.trim()) * 1000);
}

const seconds = (ms) => (ms / 1000).toFixed(3);

const srtTime = (ms) => {
  const pad = (n, width = 2) => String(Math.floor(n)).padStart(width, "0");
  return `${pad(ms / 3_600_000)}:${pad((ms / 60_000) % 60)}:${pad((ms / 1000) % 60)},${pad(ms % 1000, 3)}`;
};

/** Cuts each shot out of its page recording and re-encodes it so the pieces concatenate cleanly. */
async function renderShots(timeline, workDir) {
  const { width, height } = timeline.size;
  const segments = [];
  for (const [index, shot] of timeline.shots.entries()) {
    if (!shot.videoPath) throw new Error(`Shot ${index} (${shot.page}) has no recording`);
    const output = path.join(workDir, `shot-${String(index).padStart(3, "0")}.mp4`);
    await run("ffmpeg", [
      "-y", "-v", "error",
      "-i", shot.videoPath,
      "-ss", seconds(shot.startMs),
      "-t", seconds(shot.endMs - shot.startMs),
      "-vf", `fps=${FPS},scale=${width}:${height}:flags=lanczos,format=yuv420p`,
      "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-an",
      output,
    ], { quiet: true });
    segments.push({ file: output, durationMs: await probeDurationMs(output) });
  }
  return segments;
}

/** Places every cue on the final timeline, using the real length of each rendered shot. */
function placeCues(timeline, segments) {
  const shotStarts = [];
  segments.reduce((elapsed, segment, index) => {
    shotStarts[index] = elapsed;
    return elapsed + segment.durationMs;
  }, 0);
  return timeline.cues.map((cue) => ({ ...cue, atMs: Math.max(0, shotStarts[cue.shot] + cue.offsetMs) }));
}

function writeSrt(cues, file) {
  const entries = cues.map((cue, index) => {
    const next = cues[index + 1];
    const end = Math.min(cue.atMs + cue.durationMs + 300, next ? next.atMs - 50 : Number.POSITIVE_INFINITY);
    return `${index + 1}\n${srtTime(cue.atMs)} --> ${srtTime(end)}\n${cue.text}\n`;
  });
  fs.writeFileSync(file, entries.join("\n"));
}

const MUSIC_VOLUME = 0.35;
const MUSIC_FADE_IN_S = 2;
const MUSIC_FADE_OUT_S = 3;

/** Voice-over: every narration line delayed to its cue and mixed into one track. */
async function mixNarration(cues, narrationDir, workDir, totalMs) {
  log(`Mixing ${cues.length} narration lines...`);
  const narration = path.join(workDir, "narration.wav");
  const audioInputs = cues.flatMap((cue) => ["-i", path.join(narrationDir, `${cue.id}.wav`)]);
  // `all=1` delays every channel without the `a|b` syntax, whose pipe Windows shells would split on.
  const delays = cues.map((cue, i) => `[${i}:a]aresample=48000,adelay=delays=${cue.atMs}:all=1[a${i}]`);
  const mix = `${cues.map((_, i) => `[a${i}]`).join("")}amix=inputs=${cues.length}:normalize=0:duration=longest,apad[out]`;
  // The graph goes through a file: it is long and full of characters shells treat specially.
  const filterFile = path.join(workDir, "narration-mix.txt");
  fs.writeFileSync(filterFile, [...delays, mix].join(";\n"));
  await run("ffmpeg", ["-y", "-v", "error", ...audioInputs, "-/filter_complex", filterFile, "-map", "[out]", "-t", seconds(totalMs), "-ac", "2", narration], { quiet: true });
  return narration;
}

/** A music track under the whole video: looped or cut to length, quiet, faded in and out. */
async function prepareMusic(musicFile, workDir, totalMs) {
  if (!fs.existsSync(musicFile)) throw new Error(`The music file ${musicFile} does not exist.`);
  log(`Adding music from ${path.basename(musicFile)}...`);
  const track = path.join(workDir, "music.m4a");
  const fadeOutStart = Math.max(totalMs / 1000 - MUSIC_FADE_OUT_S, 0);
  await run("ffmpeg", [
    "-y", "-v", "error", "-stream_loop", "-1", "-i", musicFile,
    "-af", `volume=${MUSIC_VOLUME},afade=t=in:d=${MUSIC_FADE_IN_S},afade=t=out:st=${fadeOutStart.toFixed(2)}:d=${MUSIC_FADE_OUT_S}`,
    "-t", seconds(totalMs), "-ac", "2", "-ar", "48000", "-c:a", "aac", track,
  ], { quiet: true });
  return track;
}

/**
 * Builds the final video: cut shots -> concatenated picture -> optional voice-over or music ->
 * MP4 with a soft subtitle track, plus a standalone .srt (captions are also burned into the picture).
 */
export async function renderDemo({ demoDir, narrationDir, outputFile, musicFile = "" }) {
  const timeline = JSON.parse(fs.readFileSync(path.join(demoDir, "timeline.json"), "utf8"));
  const workDir = path.join(demoDir, "work");
  fs.rmSync(workDir, { recursive: true, force: true });
  fs.mkdirSync(workDir, { recursive: true });

  log(`Cutting ${timeline.shots.length} shots...`);
  const segments = await renderShots(timeline, workDir);

  const concatList = path.join(workDir, "concat.txt");
  fs.writeFileSync(concatList, segments.map((s) => `file '${s.file.replace(/\\/g, "/")}'`).join("\n"));
  const picture = path.join(workDir, "picture.mp4");
  await run("ffmpeg", ["-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", concatList, "-c", "copy", picture], { quiet: true });
  const totalMs = segments.reduce((sum, s) => sum + s.durationMs, 0);

  const cues = placeCues(timeline, segments);
  const srtFile = outputFile.replace(/\.mp4$/, ".srt");
  writeSrt(cues, srtFile);

  const soundtrack = narrationDir ? await mixNarration(cues, narrationDir, workDir, totalMs) : musicFile ? await prepareMusic(musicFile, workDir, totalMs) : null;

  log("Muxing the final video...");
  const inputs = ["-i", picture, ...(soundtrack ? ["-i", soundtrack] : []), "-i", srtFile];
  const subtitleInput = soundtrack ? 2 : 1;
  await run("ffmpeg", [
    "-y", "-v", "error",
    ...inputs,
    "-map", "0:v", ...(soundtrack ? ["-map", "1:a"] : []), "-map", `${subtitleInput}:s`,
    "-c:v", "copy", ...(soundtrack ? ["-c:a", "aac", "-b:a", "160k"] : []), "-c:s", "mov_text",
    "-metadata:s:s:0", "language=eng", "-metadata", "title=PakLink product video",
    "-movflags", "+faststart", ...(soundtrack ? ["-shortest"] : []),
    outputFile,
  ], { quiet: true });

  return { outputFile, srtFile, durationMs: totalMs };
}
