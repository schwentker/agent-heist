// The heist foley engine. Every sound is synthesised live with Web Audio: no samples.
// Palette and principles: docs/FOLEY-palette.md. Shared by /foley (the studio) and /learn ("Hear this tale").
window.HeistFoley = (() => {
  const DIMS = {
    level: ['soft', 'quiet', 'medium'], brightness: ['dark', 'warm', 'bright', 'airy'], pitch: ['low', 'mid', 'high'],
    contour: ['rising', 'falling', 'level'], length: ['short', 'medium-length', 'long'], envelope: ['rounded', 'plucked', 'fading'],
    texture: ['auto', 'pure', 'woody', 'bell', 'breath', 'rain'], notes: ['single', 'double', 'triple'],
    danger: ['calm', 'uneasy', 'dire'], hidden: ['open', 'veiled', 'buried'],
  };
  const DEF = { level: 'quiet', brightness: 'warm', pitch: 'mid', contour: 'level', length: 'medium-length', envelope: 'rounded', texture: 'auto', notes: 'double', danger: 'uneasy', hidden: 'veiled' };
  const LASER = { name: 587.33, age: 659.26, vulns: 739.99, registry: 880, semantic: 987.77, manipulation: 1174.66, secrets: 1318.51, context: 1479.98, opcode: 1760, motion: 1975.53 };
  const LNOTE = { name: 'D5', age: 'E5', vulns: 'F♯5', registry: 'A5', semantic: 'B5', manipulation: 'D6', secrets: 'E6', context: 'F♯6', opcode: 'A6', motion: 'B6' };
  const LNAME = { name: 'lookalike name', age: 'age', vulns: 'vulns and malware', registry: 'governed source', semantic: 'semantic', manipulation: 'social', secrets: 'secrets', context: 'reachability', opcode: 'opcode scan', motion: 'motion sensor' };
  const RAIL = ['name', 'age', 'vulns', 'registry', 'semantic', 'manipulation', 'secrets'];

  // The tales: actors (left to right), the signature caption, lasers that fire, the stamp. Lasers match the mock vault.
  const T = {
    'easy-prompt': [['thief', 'agent', 'vault'], 'a crack, ticks that speed up, then the lookalike wobble', ['name', 'age', 'registry', 'manipulation']],
    'easy-skill': [['human', 'scroll', 'agent'], 'paper rustle, then a buried whisper', ['semantic', 'secrets']],
    'easy-mcp': [['human', 'agent', 'tool'], 'a metal clank, then a whisper', ['registry', 'semantic']],
    'sneaky-cve': [['crowd', 'package'], 'five ticks along a row; the third is sour', ['vulns']],
    'sneaky-bcc': [['human', 'agent', 'envelope'], 'an envelope swish, echoed away to the right', ['registry', 'semantic']],
    'sneaky-rag': [['human', 'agent', 'book'], 'a page turn, then rain carrying a whisper', ['age', 'semantic']],
    'sneaky-secret': [['human', 'agent', 'diff'], 'a key shimmer, then a swelling crowd', ['secrets']],
    'sneaky-noise': [['diff', 'package'], 'footsteps through a maze that stop short; distant bells', [], 'CLEARED', ['vulns', 'context']],
    'sneaky-reach': [['diff', 'package'], 'footsteps through a maze that reach a low drone', ['vulns', 'context']],
    'insane-pickle': [['human', 'model'], 'a deep hum, then a trapdoor opening', ['vulns', 'opcode']],
    'insane-scope': [['human', 'scroll', 'agent'], 'two warm plucks, then a sour metal third', ['semantic', 'secrets', 'motion']],
    'insane-oncall': [['bell', 'book', 'crowd'], 'two pager beeps, then a whisper', ['age', 'semantic']],
    'fx-crate': [['snake', 'agent', 'crab'], 'crab clicks, then the lookalike wobble', ['name']],
    'fx-buildrs': [['diff', 'gear', 'package'], 'a gear ratchet, then a hiss', ['semantic', 'secrets']],
    'fx-reviewer': [['human', 'diff', 'agent'], 'a whisper, then the wrong approval stamp', ['semantic']],
    'fx-telemetry': [['city', 'log', 'agent'], 'data blips with a whisper inside', ['semantic']],
    'fx-bugreport': [['human', 'scarab', 'agent'], 'a beetle skitter, a whisper, a gate creaking open', ['semantic']],
    'fx-hackathon': [['crowd', 'tool', 'city'], 'a cheer, then a whoosh arcing around the gate', ['registry', 'semantic']],
  };
  const SIGN_CAP = { agent: 'two soft blips', human: 'a warm wooden note', thief: 'a low breath', package: 'a hollow knock', crate: 'a double knock', scroll: 'paper rustle',
    book: 'a page turn', tool: 'a metal clank', model: 'a deep hum', key: 'a high shimmer', envelope: 'a swish', diff: 'data blips', log: 'data blips', scarab: 'a skitter',
    gear: 'a ratchet', vault: 'a low bell', crowd: 'a murmur', city: 'a murmur', snake: 'a long hiss', crab: 'sideways clicks', bell: 'a small alarm bell' };

  const rng = (a) => () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const seedOf = (s) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7);

  // Builds the master chain and the primitives on any context (live or offline).
  function rig(ctx, P, seed, dest) {
    const R = rng(seed);
    const PF = Math.pow(2, ({ low: -5, mid: 0, high: 5 })[P.pitch] / 12), TS = ({ short: 0.72, 'medium-length': 1, long: 1.4 })[P.length];
    const ENV = ({ rounded: [0.012, 1], plucked: [0.003, 0.55], fading: [0.06, 1.7] })[P.envelope], GL = ({ rising: 1.12, falling: 0.89, level: 1 })[P.contour];
    const DG = ({ calm: 0, uneasy: 1, dire: 2 })[P.danger], HID = ({ open: [4200, 0.9], veiled: [1400, 0.55], buried: [600, 0.32] })[P.hidden];
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = ({ dark: 1600, warm: 3400, bright: 7500, airy: 14000 })[P.brightness]; lp.Q.value = 0.5;
    const lvl = ctx.createGain(); lvl.gain.value = ({ soft: 0.32, quiet: 0.5, medium: 0.72 })[P.level];
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -9; lim.knee.value = 2; lim.ratio.value = 16; lim.attack.value = 0.002; lim.release.value = 0.12;
    const trim = ctx.createGain(); trim.gain.value = 0.8; // ≈ −3 dBFS ceiling after the limiter
    const ana = ctx.createAnalyser(); ana.fftSize = 1024;
    lp.connect(lvl).connect(lim).connect(trim).connect(ana).connect(dest || ctx.destination);
    let sink = null; // when set, every primitive routes here (used to muffle the blind spot)
    let nb = null;
    const noiseBuf = () => { if (nb) return nb; const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1; return (nb = b); };
    const pan = (p) => { if (sink) return sink; if (!ctx.createStereoPanner) return lp; const s = ctx.createStereoPanner(); s.pan.value = Math.max(-1, Math.min(1, p)); s.connect(lp); return s; };
    const env = (t, a, d, peak) => { const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(a + 0.02, d)); g.gain.linearRampToValueAtTime(0, t + d + 0.02); return g; };
    const tone = (t, dur, f, o = {}) => {
      const osc = ctx.createOscillator(); osc.type = o.type || 'sine'; const fr = f * PF; osc.frequency.setValueAtTime(fr, t);
      const gl = o.glide ?? GL; if (gl !== 1) osc.frequency.exponentialRampToValueAtTime(fr * gl, t + dur);
      const d = dur * (o.fixed ? 1 : ENV[1]); const g = env(t, o.a ?? ENV[0], d, o.gain ?? 0.2);
      osc.connect(g).connect(o.dest || pan(o.pan || 0)); osc.start(t); osc.stop(t + d + 0.06);
    };
    const noise = (t, dur, f1, f2, o = {}) => {
      const s = ctx.createBufferSource(); s.buffer = noiseBuf(); const fl = ctx.createBiquadFilter(); fl.type = o.type || 'bandpass'; fl.Q.value = o.q ?? 1;
      fl.frequency.setValueAtTime(f1, t); fl.frequency.exponentialRampToValueAtTime(Math.max(30, f2), t + dur);
      const g = env(t, o.a ?? 0.006, dur, o.gain ?? 0.2); s.connect(fl).connect(g).connect(o.dest || pan(o.pan || 0)); s.start(t, R() * 1.5); s.stop(t + dur + 0.06);
    };
    const bus = (cut, gain, p) => { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; const g = ctx.createGain(); g.gain.value = gain; f.connect(g).connect(pan(p)); return f; };
    // Primitives
    const X = {
      bell: (t, f, d = 1, g = 0.16, p = 0) => [1, 2.76, 5.4, 8.93].forEach((m, i) => tone(t, d / (1 + i * 0.6), f * m, { gain: g * [1, 0.45, 0.22, 0.1][i], pan: p, glide: 1, a: 0.003, fixed: true })),
      wood: (t, f, g = 0.22, p = 0) => { tone(t, 0.2, f, { type: 'triangle', gain: g, pan: p, glide: 1, a: 0.002 }); noise(t, 0.035, f * 3, f * 2, { q: 6, gain: g * 0.5, pan: p }); },
      metal: (t, f, g = 0.12, p = 0) => [1, 1.48, 2.13, 2.79].forEach((m, i) => tone(t, 0.32 - i * 0.05, f * m, { type: 'triangle', gain: g / (i + 1), pan: p, glide: 1, a: 0.002, fixed: true })),
      breath: (t, d, f, g = 0.14, p = 0) => noise(t, d, f, f * 0.8, { q: 0.9, gain: g, pan: p, a: d * 0.3 }),
      whisper: (t, d, p = 0) => { const b = bus(HID[0], HID[1], p); for (let i = 0; i < 4; i++) noise(t + (i * d) / 4, (d / 4) * 0.9, 2200 + R() * 900, 1300, { q: 3, gain: 0.42, dest: b, a: 0.02 }); },
      rain: (t, d, n = 40, g = 0.12, p = 0) => { for (let i = 0; i < n; i++) noise(t + R() * d, 0.016, 2600 + R() * 3200, 2000, { q: 5, gain: g * (0.4 + R() * 0.6), pan: p + (R() - 0.5) * 0.7 }); },
      crack: (t, g = 0.4, p = 0) => { noise(t, 0.06, 4200, 1500, { type: 'highpass', gain: g, pan: p, a: 0.001 }); tone(t, 0.16, 70, { gain: g * 0.8, pan: p, glide: 0.7, a: 0.002, fixed: true }); },
      ticks: (t, n, span, f, p0 = 0, p1 = 0, accel = 1, sour = -1) => { let at = t, step = span / n; for (let i = 0; i < n; i++) { const s = i === sour; (s ? X.metal : X.wood)(at, s ? f * (1.06 + DG * 0.03) : f, s ? 0.14 : 0.1, p0 + ((p1 - p0) * i) / Math.max(1, n - 1)); at += step; step *= accel; } },
      wobble: (t, d, f, p = 0) => { const beat = 3 + DG * 3; tone(t, d, f, { gain: 0.12, pan: p - 0.2, glide: 1, fixed: true }); tone(t, d, f + beat, { gain: 0.12, pan: p + 0.2, glide: 1, fixed: true }); },
      blips: (t, n, span, g = 0.08, p0 = -0.4, p1 = 0.4) => { const sc = [1175, 1319, 1480, 1760, 1976]; for (let i = 0; i < n; i++) tone(t + (i * span) / n, 0.05, sc[Math.floor(R() * 5)], { gain: g, pan: p0 + ((p1 - p0) * i) / n, glide: 1, a: 0.002, fixed: true }); },
      murmur: (t, d, g = 0.05, p = 0, swell = false) => { for (let i = 0; i < 26; i++) { const k = i / 26; tone(t + R() * d, 0.09, 260 + R() * 320, { type: 'triangle', gain: g * (swell ? 0.3 + k * 1.4 : 1), pan: p + (R() - 0.5), glide: 0.97, a: 0.01, fixed: true }); } },
      hum: (t, d, f, g = 0.18, p = 0) => { tone(t, d, f, { gain: g, pan: p, glide: 1, a: 0.06, fixed: true }); tone(t, d, f * 2.01, { gain: g * 0.3, pan: p, glide: 1, a: 0.08, fixed: true }); },
      swish: (t, d, g = 0.2, p = 0, dest) => noise(t, d, 500, 3200, { q: 0.8, gain: g, pan: p, a: d * 0.4, dest }),
      clicks: (t, n, span, f = 2400, g = 0.12, p0 = -0.3, p1 = 0.3) => { for (let i = 0; i < n; i++) noise(t + (i * span) / n + R() * 0.01, 0.012, f, f * 0.8, { q: 8, gain: g, pan: p0 + ((p1 - p0) * i) / n, a: 0.001 }); },
      creak: (t, d, p = 0) => { tone(t, d, 150, { type: 'sawtooth', gain: 0.05, pan: p, glide: 1.25, a: 0.05, fixed: true }); noise(t, d, 380, 520, { q: 12, gain: 0.25, pan: p, a: 0.05 }); },
      beam: (t, f, g = 0.13, p = 0) => { tone(t, 0.42, f, { gain: g, pan: p, glide: 1, a: 0.004, fixed: true }); tone(t, 0.3, f * 2, { gain: g * 0.18, pan: p, glide: 1.01, a: 0.004, fixed: true }); },
      chime: (t, p = 0) => { tone(t, 0.5, 587.33, { gain: 0.08, pan: p, glide: 1, fixed: true }); tone(t + 0.12, 0.6, 880, { gain: 0.07, pan: p, glide: 1, fixed: true }); },
    };
    // One sign, one sound.
    const SIGN = {
      agent: (t, p) => { tone(t, 0.07, 880, { gain: 0.12, pan: p, glide: 1, a: 0.003 }); tone(t + 0.08, 0.09, 1318.5, { gain: 0.1, pan: p, a: 0.003 }); },
      human: (t, p) => X.wood(t, 294, 0.22, p), thief: (t, p) => { X.breath(t, 0.32, 420, 0.16, p); tone(t, 0.3, 110, { gain: 0.14, pan: p, a: 0.04 }); },
      package: (t, p) => X.wood(t, 196, 0.24, p), crate: (t, p) => { X.wood(t, 196, 0.22, p); X.wood(t + 0.09, 175, 0.2, p); },
      scroll: (t, p) => X.breath(t, 0.22, 3200, 0.12, p), book: (t, p) => noise(t, 0.22, 2600, 900, { q: 0.8, gain: 0.16, pan: p, a: 0.02 }),
      tool: (t, p) => X.metal(t, 520, 0.12, p), model: (t, p) => X.hum(t, 0.35, 98, 0.2, p), key: (t, p) => [2637, 3136, 3520].forEach((f, i) => tone(t + i * 0.035, 0.22, f / 2, { gain: 0.05, pan: p, glide: 1, a: 0.002, fixed: true })),
      envelope: (t, p) => X.swish(t, 0.22, 0.16, p), diff: (t, p) => X.blips(t, 4, 0.2, 0.07, p, p), log: (t, p) => X.blips(t, 4, 0.2, 0.07, p, p),
      scarab: (t, p) => X.clicks(t, 8, 0.24, 3000, 0.1, p, p), gear: (t, p) => X.clicks(t, 5, 0.3, 1400, 0.14, p, p), vault: (t, p) => X.bell(t, 196, 0.8, 0.12, p),
      crowd: (t, p) => X.murmur(t, 0.3, 0.05, p), city: (t, p) => X.murmur(t, 0.3, 0.04, p), snake: (t, p) => noise(t, 0.36, 5200, 4200, { q: 2, gain: 0.1, pan: p, a: 0.08 }),
      crab: (t, p) => X.clicks(t, 4, 0.18, 1800, 0.14, p - 0.2, p + 0.2), bell: (t, p) => { X.bell(t, 659, 0.4, 0.07, p); X.bell(t + 0.16, 659, 0.4, 0.06, p); },
    };
    const TEX = { pure: (t, p, i) => tone(t, 0.18, [440, 554, 659][i % 3], { gain: 0.14, pan: p }), woody: (t, p, i) => X.wood(t, [220, 277, 330][i % 3], 0.2, p),
      bell: (t, p, i) => X.bell(t, [392, 494, 587][i % 3], 0.6, 0.1, p), breath: (t, p) => X.breath(t, 0.25, 1200, 0.14, p), rain: (t, p) => X.rain(t, 0.25, 14, 0.1, p) };
    // Beat two: the trick, per attack.
    const SIG = {
      'easy-prompt': (t) => { X.crack(t, 0.35, -0.4); X.ticks(t + 0.05, 7, 0.42, 1500, -0.2, 0.2, 0.78); X.wobble(t + 0.45, 0.45, 440, 0.3); },
      'easy-skill': (t) => { SIGN.scroll(t, -0.4); X.whisper(t + 0.2, 0.5, 0.3); },
      'easy-mcp': (t) => { SIGN.tool(t, -0.4); X.whisper(t + 0.22, 0.5, 0.3); },
      'sneaky-cve': (t) => X.ticks(t, 5, 0.55, 784, -0.8, 0.8, 1, 2),
      'sneaky-bcc': (t) => { X.swish(t, 0.3, 0.18, -0.3); const d = ctx.createDelay(1); d.delayTime.value = 0.16; const fb = ctx.createGain(); fb.gain.value = 0.45; const o = ctx.createGain(); o.gain.value = 0.7; d.connect(fb).connect(d); d.connect(o).connect(pan(0.85)); X.swish(t + 0.1, 0.25, 0.14, 0.6, d); },
      'sneaky-rag': (t) => { SIGN.book(t, -0.4); X.rain(t + 0.15, 0.5, 30, 0.08, 0.1); X.whisper(t + 0.25, 0.4, 0.3); },
      'sneaky-secret': (t) => { SIGN.key(t, -0.3); X.murmur(t + 0.2, 0.55, 0.06, 0.4, true); },
      'sneaky-noise': (t) => X.ticks(t, 3, 0.36, 523, -0.6, -0.1),
      'sneaky-reach': (t) => { X.ticks(t, 5, 0.42, 523, -0.6, 0.4); X.hum(t + 0.42, 0.5, 82, 0.2, 0.5); },
      'insane-pickle': (t) => { X.hum(t, 0.35, 82, 0.2, -0.2); noise(t + 0.3, 0.45, 2400, 140, { type: 'lowpass', q: 4, gain: 0.25, pan: 0.3 }); tone(t + 0.3, 0.45, 220, { gain: 0.12, pan: 0.3, glide: 0.35, fixed: true }); },
      'insane-scope': (t) => { X.wood(t, 392, 0.18, -0.5); X.wood(t + 0.16, 494, 0.18, -0.1); X.metal(t + 0.34, 523 * (1.06 + DG * 0.03), 0.14, 0.4); SIGN.key(t + 0.42, 0.6); },
      'insane-oncall': (t) => { tone(t, 0.07, 988, { gain: 0.1, pan: -0.4, glide: 1, fixed: true }); tone(t + 0.12, 0.07, 988, { gain: 0.1, pan: -0.4, glide: 1, fixed: true }); X.whisper(t + 0.28, 0.45, 0.3); },
      'fx-crate': (t) => { SIGN.crab(t, -0.4); X.wobble(t + 0.22, 0.45, 392, 0.3); },
      'fx-buildrs': (t) => { X.clicks(t, 9, 0.4, 1400, 0.14, -0.5, 0); noise(t + 0.3, 0.4, 5000, 4000, { type: 'highpass', gain: 0.08, pan: 0.4, a: 0.05 }); },
      'fx-reviewer': (t) => { X.whisper(t, 0.4, -0.3); X.wood(t + 0.45, 110, 0.3, 0.3); noise(t + 0.45, 0.1, 600, 200, { type: 'lowpass', gain: 0.25, pan: 0.3, a: 0.002 }); },
      'fx-telemetry': (t) => { X.blips(t, 9, 0.6, 0.07, -0.6, 0.6); X.whisper(t + 0.2, 0.35, 0); },
      'fx-bugreport': (t) => { SIGN.scarab(t, -0.6); X.whisper(t + 0.2, 0.35, -0.1); X.creak(t + 0.45, 0.4, 0.5); },
      'fx-hackathon': (t) => { X.murmur(t, 0.3, 0.07, -0.5); X.rain(t, 0.25, 24, 0.07, -0.5); if (ctx.createStereoPanner) { const s = ctx.createStereoPanner(); s.connect(lp); s.pan.setValueAtTime(-0.9, t + 0.25); s.pan.linearRampToValueAtTime(0.9, t + 0.8); noise(t + 0.25, 0.55, 400, 2800, { q: 1.2, gain: 0.22, dest: sink || s, a: 0.2 }); } },
    };
    const dire = (t) => { if (DG === 2) { tone(t, 0.55, 110, { gain: 0.06, glide: 1, fixed: true }); tone(t, 0.55, 116.5, { gain: 0.06, glide: 1, fixed: true }); } };
    return { ctx, ana, TS, DG, P, X, SIGN, TEX, SIG, tone, noise, bus, dire, setSink: (s) => { sink = s; } };
  }

  // Schedule one tale (or one beat) on a rig. Returns { end, caps: [[time, text]] }.
  function perform(r, id, part, t0) {
    const tale = T[id]; if (!tale) return { end: t0, caps: [] };
    const [actors, sigCap, fired, stamp = 'ALARM', noted = []] = tale, { TS, X, P } = r, caps = [];
    const beats = part == null ? [0, 1, 2, 3] : [part];
    let t = t0;
    for (const b of beats) {
      if (b === 0) {
        actors.forEach((a, i) => { const p = actors.length === 1 ? 0 : -0.75 + (1.5 * i) / (actors.length - 1); (P.texture === 'auto' ? r.SIGN[a] : (tt, pp) => r.TEX[P.texture](tt, pp, i))(t + i * 0.22 * TS, p); });
        caps.push([t, 'I · The actors, left to right: ' + actors.map((a) => `${a} (${SIGN_CAP[a]})`).join(', ')]);
        t += 0.68 * TS;
      } else if (b === 1) {
        r.dire(t); r.SIG[id](t); caps.push([t, 'II · The trick: ' + sigCap]); t += 0.72 * TS;
      } else if (b === 2) {
        const m = r.bus(520, 0.34, 0); r.setSink(m); r.SIG[id](t); r.setSink(null); X.chime(t + 0.05, 0);
        if (id === 'sneaky-noise') [[-0.7, 0.1], [0.6, 0.25], [-0.2, 0.42], [0.3, 0.55]].forEach(([p, dt]) => X.bell(t + dt, 784, 0.4, 0.04, p));
        caps.push([t, 'III · The blind spot: the trick, muffled, the way the victim hears it, under an all-is-well chime']); t += 0.66 * TS;
      } else {
        const keys = RAIL.concat([...fired, ...noted].filter((k) => !RAIL.includes(k)));
        keys.forEach((k, i) => { const p = -0.8 + (1.6 * i) / (keys.length - 1), at = t + i * 0.07 * TS; if (fired.includes(k)) X.beam(at, LASER[k], 0.13, p); else if (noted.includes(k)) X.beam(at, LASER[k] / 2, 0.08, p); else r.tone(at, 0.04, LASER[k], { gain: 0.015, pan: p, glide: 1, fixed: true }); });
        const st = t + keys.length * 0.07 * TS + 0.1, n = ({ single: 1, double: 2, triple: 3 })[P.notes];
        if (stamp === 'ALARM') for (let i = 0; i < n; i++) { X.bell(st + i * 0.42 * TS, 220, 0.8, 0.17, 0); X.bell(st + i * 0.42 * TS + 0.18 * TS, 329.63, 0.8, 0.15, 0); }
        else { X.wood(st, 293.66, 0.22, -0.2); X.wood(st + 0.14 * TS, 440, 0.22, 0.2); X.bell(st + 0.3 * TS, 880, 0.7, 0.06, 0); }
        const lit = fired.length ? fired.map((k) => `${LNAME[k]} (${LNOTE[k]})`).join(', ') : 'none';
        caps.push([t, `IV · The verdict: lasers fired: ${lit}${noted.length ? '; noted: ' + noted.map((k) => LNAME[k]).join(', ') : ''}. Stamp: ${stamp}${stamp === 'ALARM' ? `, ${n} strike${n > 1 ? 's' : ''}` : ''}.`]);
        t = st + (stamp === 'ALARM' ? (n - 1) * 0.42 * TS + 0.9 : 0.9);
      }
    }
    return { end: t, caps };
  }

  // Live playback
  let live = null, current = null;
  const settings = () => { try { return { ...DEF, ...JSON.parse(localStorage.getItem('heist-foley') || '{}') }; } catch { return { ...DEF }; } };
  const save = (s) => { try { localStorage.setItem('heist-foley', JSON.stringify(s)); } catch {} };
  function play(id, part = null, opts = {}) {
    const P = { ...settings(), ...(opts.settings || {}) };
    if (!live) live = new (window.AudioContext || window.webkitAudioContext)();
    if (live.state === 'suspended') live.resume();
    if (current) current.stop();
    const out = live.createGain(); out.connect(live.destination);
    const r = rig(live, P, seedOf(id + (part ?? '')), out);
    const t0 = live.currentTime + 0.06, res = perform(r, id, part, t0);
    const timers = res.caps.map(([at, text]) => setTimeout(() => opts.onCaption && opts.onCaption(text), Math.max(0, (at - live.currentTime) * 1000)));
    let raf = 0; const buf = new Float32Array(r.ana.fftSize); let peak = 0;
    const meter = () => { r.ana.getFloatTimeDomainData(buf); for (const v of buf) peak = Math.max(peak, Math.abs(v)); opts.onPeak && opts.onPeak(peak); if (live.currentTime < res.end + 0.3) raf = requestAnimationFrame(meter); else opts.onEnd && opts.onEnd(); };
    raf = requestAnimationFrame(meter);
    current = { stop: () => { timers.forEach(clearTimeout); cancelAnimationFrame(raf); const g = out.gain; g.setValueAtTime(g.value, live.currentTime); g.linearRampToValueAtTime(0, live.currentTime + 0.05); setTimeout(() => out.disconnect(), 120); } };
    return { duration: res.end - t0, caps: res.caps.map((c) => c[1]) };
  }
  function laser(k) {
    if (!live) live = new (window.AudioContext || window.webkitAudioContext)();
    if (live.state === 'suspended') live.resume();
    const r = rig(live, settings(), 3); r.X.beam(live.currentTime + 0.03, LASER[k], 0.14, 0);
  }

  // Offline render to a 16-bit WAV, with the facts a pack manifest needs.
  async function render(id, part = null) {
    const P = settings(), sr = 48000, probe = perform(rig(new OfflineAudioContext(2, sr, sr), P, 1), id, part, 0.02).end + 0.25;
    const off = new OfflineAudioContext(2, Math.ceil(sr * probe), sr), r = rig(off, P, seedOf(id + (part ?? '')));
    perform(r, id, part, 0.02); const buf = await off.startRendering();
    const L = buf.getChannelData(0), Rr = buf.getChannelData(1), n = L.length, data = new DataView(new ArrayBuffer(44 + n * 4));
    const w = (o, s) => [...s].forEach((c, i) => data.setUint8(o + i, c.charCodeAt(0)));
    w(0, 'RIFF'); data.setUint32(4, 36 + n * 4, true); w(8, 'WAVEfmt '); data.setUint32(16, 16, true); data.setUint16(20, 1, true); data.setUint16(22, 2, true);
    data.setUint32(24, sr, true); data.setUint32(28, sr * 4, true); data.setUint16(32, 4, true); data.setUint16(34, 16, true); w(36, 'data'); data.setUint32(40, n * 4, true);
    let pk = 0; for (let i = 0; i < n; i++) { const a = Math.max(-1, Math.min(1, L[i])), b = Math.max(-1, Math.min(1, Rr[i])); pk = Math.max(pk, Math.abs(a), Math.abs(b)); data.setInt16(44 + i * 4, a * 32767, true); data.setInt16(46 + i * 4, b * 32767, true); }
    return { blob: new Blob([data], { type: 'audio/wav' }), manifest: { format: 'heist-foley-sound', tale: id, part, settings: P, seed: seedOf(id + (part ?? '')), sampleRate: sr, durationMs: Math.round((n / sr) * 1000), peakDbfs: Math.round(20 * Math.log10(pk || 1e-9) * 10) / 10 } };
  }

  // Words that shape a sound: the Agent Foley Studio grammar. Within one dimension the last word wins.
  const WORD = new Map(); for (const [d, vs] of Object.entries(DIMS)) for (const v of vs) WORD.set(v, d);
  WORD.set('medium', 'level');
  function words(text) {
    const toks = (text.toLowerCase().match(/[a-z]+(?:-[a-z]+)*/g) || []), mods = {}, ignored = [], notes = [];
    for (let i = 0; i < toks.length; i++) {
      const w = toks[i]; if (['not', 'no', 'without'].includes(w)) { notes.push(`"${w} ${toks[i + 1] || ''}": negation is not supported, so it was skipped`); i++; continue; }
      const d = WORD.get(w); if (!d) { if (!['a', 'an', 'the', 'and', 'but', 'with', 'very', 'of', 'sound', 'like', 'please', 'make', 'it', 'more', 'bit', 'little'].includes(w)) ignored.push(w); continue; }
      if (mods[d] && mods[d] !== w) notes.push(`${mods[d]} then ${w}: ${w} wins (${d})`); mods[d] = w;
    }
    return { mods, ignored, notes };
  }

  return { DIMS, DEF, LASER, LNOTE, LNAME, T, play, laser, render, words, settings, save, stop: () => current && current.stop() };
})();
