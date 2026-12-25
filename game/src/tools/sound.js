// Quiet, close sounds made with WebAudio. Only the voices of the patients are recordings. Nothing plays before the first click or key.
// All loudness lives in LEVEL: `master` for everything, the rest per sound. Filtering takes most of the energy out of noise,
// `fill` gives it back, so equal numbers here sound about equally loud.
import { asset } from '../core/asset.js';
import { clamp } from '../core/space.js';
import { createChooser, cryFiles, LOUDNESS } from './cries.js';

const LEVEL = { master: 0.55, slide: 0.02, press: 0.03, pop: 0.75, crackle: 0.26, tick: 0.2, swab: 0.045, cream: 0.035, steam: 0.018, suction: 0.035, syringe: 0.03, laser: 0.4, led: 0.01 };
const fill = (type, freq, q) => Math.sqrt(24000 / Math.max(200, type === 'lowpass' ? freq : type === 'highpass' ? 24000 - freq : freq / q));

export function createSound() {
  let ctx = null, out, noise, volume = 1, voice = null, crying = { level: 0, until: 0 }; const loops = {}, cries = new Map(), choose = createChooser();
  // Fetched while the game loads, decoded at the first click, so the first cry is never late.
  const recordings = cryFiles.map((f) => fetch(asset(f)).then((r) => { if (!r.ok) throw new Error(`${r.status} ${f}`); return r.arrayBuffer(); }).then((bytes) => [f, bytes]).catch((e) => { console.warn('A voice is missing', e); return null; }));
  const start = () => {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); return; }
    const Audio = globalThis.AudioContext ?? globalThis.webkitAudioContext; if (!Audio) return;
    try { ctx = new Audio(); } catch { return; } // a computer without sound still plays the game
    out = ctx.createGain(); out.gain.value = LEVEL.master * volume;
    // A very small room: one short, dull echo keeps the sounds from feeling glued to the ear.
    const delay = ctx.createDelay(0.1), dull = ctx.createBiquadFilter(), back = ctx.createGain(); delay.delayTime.value = 0.023; dull.type = 'lowpass'; dull.frequency.value = 2400; back.gain.value = 0.16;
    out.connect(ctx.destination); out.connect(delay).connect(dull).connect(back).connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    for (const r of recordings) r.then((x) => x && ctx?.decodeAudioData(x[1]).then((buffer) => cries.set(x[0], buffer)).catch((e) => console.warn('A voice cannot be played', x[0], e)));
  };
  // A looping noise whose loudness and colour follow the hand.
  const loop = (name, { type = 'bandpass', freq, q = 0.8 }) => {
    if (loops[name]) return loops[name]; const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); src.buffer = noise; src.loop = true; src.loopStart = Math.random(); f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = 0;
    src.connect(f).connect(g).connect(out); src.start(); return (loops[name] = { f, g, src, boost: fill(type, freq, q) });
  };
  const drive = (name, shape, amount, freq) => { if (!ctx) return; if (!loops[name] && amount < 0.005) return; const l = loop(name, shape), t = ctx.currentTime; l.g.gain.setTargetAtTime(clamp(amount) * LEVEL[name] * l.boost, t, 0.03); if (freq) l.f.frequency.setTargetAtTime(freq, t, 0.04); };
  const burst = ({ at = 0, freq, q = 1, type = 'bandpass', level, attack = 0.002, decay }) => {
    const t = ctx.currentTime + at, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); src.buffer = noise; f.type = type; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level * fill(type, freq, q) * 0.5, t + attack); g.gain.exponentialRampToValueAtTime(1e-4, t + attack + decay); src.connect(f).connect(g).connect(out); src.start(t, Math.random()); src.stop(t + attack + decay + 0.02);
  };
  const tone = ({ at = 0, from, to, level, attack = 0.002, decay, type = 'sine' }) => {
    const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + attack + decay);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + attack); g.gain.exponentialRampToValueAtTime(1e-4, t + attack + decay); o.connect(g).connect(out); o.start(t); o.stop(t + attack + decay + 0.02);
  };
  const shot = (fn) => (...a) => { if (ctx?.state === 'running') fn(...a); };
  return {
    start,
    setVolume(v) { volume = clamp(v); if (out) out.gain.setTargetAtTime(LEVEL.master * volume, ctx.currentTime, 0.02); },
    // Continuous sounds, amount 0..1
    slide: (a) => drive('slide', { freq: 1700, q: 0.5 }, a, 1100 + 1500 * a),
    press: (a) => drive('press', { type: 'lowpass', freq: 260 }, a, 180 + 320 * a),
    swab: (a) => drive('swab', { freq: 3200, q: 0.4 }, a, 2400 + 1600 * a),
    cream: (a) => drive('cream', { type: 'lowpass', freq: 900 }, a, 500 + 900 * a),
    steam: (a) => drive('steam', { type: 'highpass', freq: 4800 }, a),
    suction: (a) => drive('suction', { freq: 900, q: 1.4 }, a, 700 + 900 * a),
    syringe: (a) => drive('syringe', { freq: 520, q: 2.5 }, a),
    led: (a) => drive('led', { freq: 240, q: 9 }, a),
    // The patient cries out: a real recording, a touch higher or lower every time.
    ouch: shot((who, level) => {
      if (level < crying.level && ctx.currentTime < crying.until) return; // still crying out louder than this
      const buffer = cries.get(choose(who, level)); if (!buffer) return; crying = { level, until: ctx.currentTime + buffer.duration };
      voice?.gain.setTargetAtTime(0, ctx.currentTime, 0.02); // one mouth, one sound: a louder cry cuts off the one before
      const src = ctx.createBufferSource(); voice = ctx.createGain(); voice.gain.value = LOUDNESS[level - 1]; src.buffer = buffer; src.playbackRate.value = 0.97 + 0.06 * Math.random(); src.connect(voice).connect(out); src.start();
    }),
    // Single sounds
    pop: shot((wet = 0.5, big = 0.5) => {
      const L = LEVEL.pop * (0.6 + 0.4 * big), f = 420 + 380 * (1 - big) + 90 * Math.random();
      tone({ from: f * 0.55, to: f * 2.1, level: L * 0.5, attack: 0.004, decay: 0.045 }); burst({ freq: 2600 - 900 * big, q: 1.2, level: L * 0.5, decay: 0.018 });
      for (let i = 0; i < 3; i++) burst({ at: 0.018 + 0.02 * i + 0.012 * Math.random(), freq: 1100 + 1400 * Math.random(), q: 5, level: L * 0.22 * wet, decay: 0.022 });
    }),
    crackle: shot((hard = 0.5) => { const n = 2 + Math.round(3 * hard); for (let i = 0; i < n; i++) burst({ at: i * 0.013 + 0.012 * Math.random(), freq: 2400 + 3600 * Math.random(), q: 3, level: LEVEL.crackle * (0.35 + 0.65 * Math.random()), attack: 0.0006, decay: 0.006 }); }),
    snap: shot(() => { burst({ freq: 3400, q: 1.5, level: LEVEL.crackle * 1.4, attack: 0.0006, decay: 0.014 }); tone({ from: 300, to: 140, level: LEVEL.crackle * 0.5, decay: 0.05 }); }),
    touch: shot((metal) => { if (metal) { tone({ from: 5200, to: 5000, level: LEVEL.tick * 0.12, decay: 0.05 }); } burst({ type: 'lowpass', freq: 420, level: LEVEL.tick * 0.7, decay: 0.03 }); }),
    prick: shot(() => { burst({ freq: 1900, q: 3, level: LEVEL.tick * 0.7, decay: 0.012 }); }),
    unseal: shot((a) => { tone({ from: 260, to: 820, level: LEVEL.pop * 0.5 * a, decay: 0.05 }); burst({ freq: 1300, q: 1, level: LEVEL.pop * 0.4 * a, decay: 0.05 }); }),
    zap: shot((energy) => { burst({ freq: 5200, q: 1.2, level: LEVEL.laser * (0.5 + 0.5 * energy), attack: 0.0005, decay: 0.012 }); tone({ from: 1900, to: 700, level: LEVEL.laser * 0.35, decay: 0.03, type: 'triangle' }); burst({ at: 0.02, type: 'highpass', freq: 6000, level: LEVEL.laser * 0.1 * energy, decay: 0.18 }); }),
    dispose() { ctx?.close().catch(() => {}); ctx = null; },
  };
}
