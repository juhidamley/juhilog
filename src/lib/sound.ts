let ac: AudioContext | undefined, on = true;
export const setSound = (v: boolean) => { on = v; };

/** A little music box. Notes are MIDI numbers. */
export function note(midi: number, seconds = 0.5, volume = 0.05, wait = 0) {
  if (!on) return;
  try {
    ac ??= new AudioContext();
    if (ac.state !== "running") void ac.resume();
    const t = ac.currentTime + wait, out = ac.createGain(), f = 440 * 2 ** ((midi - 69) / 12);
    out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(volume, t + 0.006); out.gain.exponentialRampToValueAtTime(0.0004, t + seconds); out.connect(ac.destination);
    for (const [k, a] of [[1, 1], [3, 0.2]]) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f * k; g.gain.value = a; o.connect(g).connect(out); o.start(t); o.stop(t + seconds + 0.05); }
  } catch { /* no sound, no problem */ }
}
export const blip = () => note(84, 0.12, 0.03);
export const yay = () => [72, 76, 79, 84].forEach((n, i) => note(n, 0.7, 0.05, i * 0.09));
