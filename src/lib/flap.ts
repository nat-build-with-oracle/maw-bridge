// The sound of a few flaps falling, made here so that nothing has to be loaded.
// Off until somebody wants it; a browser lets it sound only after a press.
const KEY = "bridge-sound";
let context: AudioContext | null = null;

export const soundOn = (): boolean => { try { return localStorage.getItem(KEY) === "on"; } catch { return false; } };

export function setSound(on: boolean): void {
  try { localStorage.setItem(KEY, on ? "on" : "off"); } catch { /* until the page goes */ }
  if (on) wakeSound();
}

/** Call it on a press: after a reload the browser waits for one. */
export function wakeSound(): void {
  context ??= typeof AudioContext === "function" ? new AudioContext() : null;
  if (context?.state === "suspended") void context.resume().catch(() => undefined);
}

export function flap(): void {
  if (!context || context.state !== "running") return;
  const { sampleRate, currentTime, destination } = context;
  const tick = context.createBuffer(1, Math.round(sampleRate * 0.03), sampleRate), data = tick.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3;
  for (let i = 0; i < 11; i++) {
    const source = context.createBufferSource(), tone = context.createBiquadFilter(), gain = context.createGain();
    source.buffer = tick;
    tone.type = "bandpass";
    tone.frequency.value = 1300 + Math.random() * 900;
    gain.gain.value = 0.16 * (1 - i / 14);
    source.connect(tone).connect(gain).connect(destination);
    source.start(currentTime + i * 0.042 + Math.random() * 0.012);
  }
}
