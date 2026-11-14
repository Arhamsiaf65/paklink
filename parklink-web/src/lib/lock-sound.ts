/** A short two-note chirp when the camera locks onto a plate, made with the Web Audio API (no audio file to ship). */
let audioContext: AudioContext | null = null;

const NOTE_SECONDS = 0.09;
const NOTES_HZ = [880, 1320] as const;
const VOLUME = 0.12;

export function playLockSound(): void {
  try {
    audioContext ??= new AudioContext();
    const context = audioContext;
    void context.resume();
    NOTES_HZ.forEach((frequency, index) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const start = context.currentTime + index * NOTE_SECONDS;
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(VOLUME, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + NOTE_SECONDS);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(start);
      oscillator.stop(start + NOTE_SECONDS);
    });
  } catch (error) {
    // Sound is a nicety: a browser that blocks audio must not break scanning.
    console.warn("[plate-scanner] could not play the lock sound", error);
  }
}
