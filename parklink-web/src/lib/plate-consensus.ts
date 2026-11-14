import type { PlateState } from "@/services/event-vehicle.service";
import type { EventVehicle } from "@/types/event-vehicle";

/** Pixel box [x1, y1, x2, y2] in the frame that was sent to the plate reader. */
export type PlateBox = readonly [number, number, number, number];

/** A plate the reader found in one frame. */
export interface PlateRead {
  text: string;
  letters: string;
  digits: string;
  confidence: number;
  box: PlateBox;
}

/** What the event knows about the best plate of a frame (decided by the server). */
export interface FrameMatch {
  state: PlateState;
  vehicle: EventVehicle | null;
}

/** What a reader hands back for one frame: the plates it found, and (gate only) what the event knows about the best one. */
export interface FrameReading {
  plates: PlateRead[];
  match: FrameMatch | null;
}

/** Everything one reader round trip told us about one frame. */
export interface FrameRead {
  plates: PlateRead[];
  frameWidth: number;
  frameHeight: number;
  /** Only present for the frame's most confident plate; the server matches nothing else. */
  match: FrameMatch | null;
}

/** A plate the last few frames agree on. The box is in fractions (0..1) of the frame, so it scales to any display size. */
export interface PlateConsensus {
  key: string;
  text: string;
  letters: string;
  digits: string;
  confidence: number;
  box: { left: number; top: number; width: number; height: number };
  votes: number;
  match: FrameMatch | null;
}

/** Frames kept for voting. At ~2 reads per second this is the last two seconds. */
export const VOTING_WINDOW = 4;
/** A plate is trusted once this many frames in the window read the same thing. */
export const MIN_VOTES = 2;

const plateKey = (plate: PlateRead) => `${plate.letters}${plate.digits}`;

const average = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;

interface Tally {
  key: string;
  appearances: { plate: PlateRead; frame: FrameRead }[];
}

const tallyPlates = (frames: FrameRead[]): Tally[] => {
  const tallies = new Map<string, Tally>();
  for (const frame of frames) {
    for (const plate of frame.plates) {
      const key = plateKey(plate);
      const tally = tallies.get(key) ?? { key, appearances: [] };
      tally.appearances.push({ plate, frame });
      tallies.set(key, tally);
    }
  }
  return [...tallies.values()];
};

/**
 * The plate most of the recent frames agree on, or null when nothing is trusted yet. A single noisy
 * read therefore never shows, and the box and text do not flicker between near-identical readings.
 * The box is the average of the agreeing frames, so it moves smoothly instead of jumping.
 */
export function consensusOf(frames: FrameRead[]): PlateConsensus | null {
  const window = frames.slice(-VOTING_WINDOW);
  const averageConfidence = (tally: Tally) => average(tally.appearances.map(({ plate }) => plate.confidence));

  const [winner] = tallyPlates(window)
    .filter((tally) => tally.appearances.length >= MIN_VOTES)
    .sort((a, b) => b.appearances.length - a.appearances.length || averageConfidence(b) - averageConfidence(a));
  if (!winner) return null;

  const { appearances } = winner;
  const latest = appearances[appearances.length - 1];
  if (!latest) return null;
  const fractions = appearances.map(({ plate, frame }) => ({
    left: plate.box[0] / frame.frameWidth,
    top: plate.box[1] / frame.frameHeight,
    right: plate.box[2] / frame.frameWidth,
    bottom: plate.box[3] / frame.frameHeight,
  }));
  const left = average(fractions.map((box) => box.left));
  const top = average(fractions.map((box) => box.top));

  // The server only matches a frame's best plate, so take the newest frame where this plate was that one.
  const withMatch = [...appearances].reverse().find(({ frame }) => frame.match && frame.plates[0] && plateKey(frame.plates[0]) === winner.key);

  return {
    key: winner.key,
    text: latest.plate.text,
    letters: latest.plate.letters,
    digits: latest.plate.digits,
    confidence: averageConfidence(winner),
    box: {
      left,
      top,
      width: average(fractions.map((box) => box.right)) - left,
      height: average(fractions.map((box) => box.bottom)) - top,
    },
    votes: appearances.length,
    match: withMatch?.frame.match ?? null,
  };
}

/** How the gatekeeper should treat a locked plate. */
export type GateVerdict = "checking" | "new" | "vip-expected" | "inside" | "ambiguous";

const VERDICT_BY_STATE: Record<PlateState, GateVerdict> = {
  new: "new",
  "vip-expected": "vip-expected",
  parked: "inside",
  ambiguous: "ambiguous",
};

export function verdictOf(consensus: PlateConsensus): GateVerdict {
  return consensus.match ? VERDICT_BY_STATE[consensus.match.state] : "checking";
}
