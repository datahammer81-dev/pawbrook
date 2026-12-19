/** Short one-shot tones. Nothing loops, and nothing plays until a gesture. */

let ctx = null;

function context() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!ctx) ctx = new AC();
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

const PRESETS = {
  tap: [520, 0.05, 0.03],
  happy: [640, 0.08, 0.035],
  chime: [740, 0.09, 0.04],
  sad: [210, 0.12, 0.03],
  coin: [880, 0.07, 0.03],
  splash: [360, 0.08, 0.03],
  purr: [140, 0.16, 0.028],
  munch: [240, 0.06, 0.03],
  brush: [480, 0.04, 0.022],
  towel: [300, 0.05, 0.022],
};

function blip(a, freq, when, dur, gain) {
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = "sine";
  o.frequency.setValueAtTime(freq, when);
  g.gain.setValueAtTime(gain, when);
  g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
  o.connect(g);
  g.connect(a.destination);
  o.start(when);
  o.stop(when + dur + 0.02);
}

export function play(name, enabled) {
  if (!enabled) return;
  const preset = PRESETS[name];
  if (!preset) return;
  try {
    const a = context();
    if (!a) return;
    const t = a.currentTime;
    blip(a, preset[0], t, preset[1], preset[2]);
    if (name === "chime" || name === "coin" || name === "happy") {
      blip(a, preset[0] * 1.25, t + 0.07, preset[1], preset[2] * 0.8);
    } else if (name === "purr") {
      blip(a, preset[0] * 1.5, t + 0.05, 0.12, preset[2] * 0.7);
    } else if (name === "munch") {
      blip(a, preset[0] * 0.8, t + 0.05, 0.05, preset[2] * 0.8);
    }
  } catch {
    /* audio is optional */
  }
}

export function unlock() {
  try {
    context();
  } catch {
    /* ignore */
  }
}
