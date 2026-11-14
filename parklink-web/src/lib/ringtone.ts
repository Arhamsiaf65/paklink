/**
 * Ring tones generated in the browser (Web Audio), so nothing is downloaded and they work offline.
 * `incoming` is the two-note ring someone being called hears (with vibration on phones);
 * `outgoing` is the quieter ring-back tone the caller hears while waiting.
 */
export type RingPattern = "incoming" | "outgoing";

interface Beep {
  /** Seconds after the start of the cycle. */
  at: number;
  seconds: number;
  frequencies: number[];
}

const PATTERNS: Record<RingPattern, { cycleSeconds: number; volume: number; beeps: Beep[]; vibration?: number[] }> = {
  incoming: {
    cycleSeconds: 3,
    volume: 0.18,
    beeps: [
      { at: 0, seconds: 0.4, frequencies: [440, 480] },
      { at: 0.6, seconds: 0.4, frequencies: [440, 480] },
    ],
    vibration: [400, 200, 400],
  },
  outgoing: {
    cycleSeconds: 4,
    volume: 0.07,
    beeps: [{ at: 0, seconds: 1, frequencies: [425] }],
  },
};

/** Browsers refuse (and log an error for) vibration before the user has touched the page. */
const canVibrate = () => "vibrate" in navigator && (navigator.userActivation?.hasBeenActive ?? false);

/** Short fade in and out so each beep does not click. */
const FADE_SECONDS = 0.02;

function playCycle(context: AudioContext, pattern: RingPattern) {
  const { beeps, volume, vibration } = PATTERNS[pattern];
  const cycleStart = context.currentTime;

  for (const beep of beeps) {
    const start = cycleStart + beep.at;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + FADE_SECONDS);
    gain.gain.setValueAtTime(volume, start + beep.seconds - FADE_SECONDS);
    gain.gain.linearRampToValueAtTime(0, start + beep.seconds);
    gain.connect(context.destination);

    for (const frequency of beep.frequencies) {
      const oscillator = context.createOscillator();
      oscillator.frequency.value = frequency;
      oscillator.connect(gain);
      oscillator.start(start);
      oscillator.stop(start + beep.seconds);
    }
  }

  if (vibration && canVibrate()) navigator.vibrate(vibration);
}

/**
 * Starts ringing and returns the function that stops it. Browsers only allow sound after the
 * page has been interacted with; until then the ring is silent and the call screen is the cue.
 */
export function startRingtone(pattern: RingPattern): () => void {
  if (typeof window === "undefined" || !("AudioContext" in window)) return () => undefined;

  const context = new AudioContext();
  context.resume().catch((error) => console.warn("The browser blocked the ringtone until the page is interacted with", error));

  playCycle(context, pattern);
  const timer = window.setInterval(() => playCycle(context, pattern), PATTERNS[pattern].cycleSeconds * 1000);

  return () => {
    window.clearInterval(timer);
    if (canVibrate()) navigator.vibrate(0);
    context.close().catch((error) => console.warn("Could not release the ringtone audio", error));
  };
}
