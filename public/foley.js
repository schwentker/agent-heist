// The heist foley engine. Every sound is synthesised with Web Audio: no samples.
// Palette: docs/FOLEY-palette.md. Review applied: docs/CRITIQUE-foley-codex.md.
// One timeline: each sound is rendered offline, levelled, measured (4x oversampled true peak),
// attenuated to a -3 dBTP ceiling, then played as one buffer through one master. Captions follow the audio clock.
window.HeistFoley = (() => {
  const DIMS = {
    level: ['soft', 'quiet', 'medium'], brightness: ['dark', 'warm', 'bright', 'airy'], pitch: ['low', 'mid', 'high'],
    contour: ['rising', 'falling', 'level'], length: ['short', 'medium-length', 'long'], envelope: ['rounded', 'plucked', 'fading'],
    texture: ['auto', 'pure', 'woody', 'bell', 'breath', 'rain'], notes: ['single', 'double', 'triple'],
    danger: ['calm', 'uneasy', 'dire'], hidden: ['open', 'veiled', 'buried'],
  };
  const DEF = { level: 'quiet', brightness: 'warm', pitch: 'mid', contour: 'level', length: 'medium-length', envelope: 'rounded', texture: 'auto', notes: 'double', danger: 'uneasy', hidden: 'veiled' };
  // Diagnostic notes are locked: the pitch knob moves the story, never the lasers or the stamps.
  const LASER = { name: 587.33, age: 659.26, vulns: 739.99, registry: 880, semantic: 987.77, manipulation: 1174.66, secrets: 1318.51, context: 1479.98, opcode: 1760, motion: 1975.53 };
  const LNOTE = { name: 'D5', age: 'E5', vulns: 'F♯5', registry: 'A5', semantic: 'B5', manipulation: 'D6', secrets: 'E6', context: 'F♯6', opcode: 'A6', motion: 'B6' };
  const LNAME = { name: 'lookalike name', age: 'age', vulns: 'vulns and malware', registry: 'governed source', semantic: 'semantic', manipulation: 'social', secrets: 'secrets', context: 'reachability', opcode: 'opcode scan', motion: 'motion sensor' };
  // Octave pairs share a touch, so D5 and D6 differ by register, not by contact.
  const TOUCH = { name: 'knock', manipulation: 'knock', age: 'brush', secrets: 'brush', vulns: 'ring', context: 'ring', registry: 'pluck', opcode: 'pluck', semantic: 'breath', motion: 'breath' };
  const ORDER = Object.keys(LASER);

  // [actors, the trick in words, fired lasers, stamp, noted-but-not-alarming]
  const T = {
    'easy-prompt': [['thief', 'agent', 'vault'], 'five ticks that speed up, then the lookalike wobble', ['name', 'age', 'registry', 'manipulation']],
    'easy-skill': [['human', 'scroll', 'agent'], 'three folds of paper, a whisper tucked under the last', ['semantic', 'secrets']],
    'easy-mcp': [['human', 'agent', 'tool'], 'a metal clank, choked short, and a whisper in the gap', ['registry', 'semantic']],
    'sneaky-cve': [['crowd', 'package'], 'five even steps; the third catches and repeats', ['vulns']],
    'sneaky-bcc': [['human', 'agent', 'envelope'], 'an envelope stroke, copied once, quietly, a moment later', ['registry', 'semantic']],
    'sneaky-rag': [['human', 'agent', 'book'], 'one page sweeps and lands; a drop splits into three', ['age', 'semantic']],
    'sneaky-secret': [['human', 'agent', 'diff'], 'a key shimmer, then three voices repeat its rhythm', ['secrets']],
    'sneaky-noise': [['diff', 'package'], 'three steps, then empty space: the path never arrives', [], 'CLEARED', ['vulns', 'context']],
    'sneaky-reach': [['diff', 'package'], 'the same three steps, two more, and a latch engaging a drone', ['vulns', 'context']],
    'insane-pickle': [['human', 'model'], 'a powered hum, a trapdoor falls, a felt stop', ['vulns', 'opcode']],
    'insane-scope': [['human', 'scroll', 'agent'], 'two dry plucks, then the third scrapes metal', ['semantic', 'secrets', 'motion']],
    'insane-oncall': [['bell', 'book', 'crowd'], 'a pager, a missed pulse, then a whisper', ['age', 'semantic']],
    'fx-crate': [['snake', 'agent', 'crab'], 'two hollow knocks carrying the lookalike wobble', ['name']],
    'fx-buildrs': [['diff', 'gear', 'package'], 'a ratchet with a pawl, then pressure escaping', ['semantic', 'secrets']],
    'fx-reviewer': [['human', 'diff', 'agent'], 'a whisper, then the clearance stamp, cut off after one note', ['semantic']],
    'fx-telemetry': [['city', 'log', 'agent'], 'a steady clock of data; the fourth pulse is breath', ['semantic']],
    'fx-bugreport': [['human', 'scarab', 'agent'], 'beetle legs in two groups, a whisper between, a hinge forced in steps', ['semantic']],
    'fx-hackathon': [['crowd', 'tool', 'city'], 'a cheer that rises, then a whoosh past a gate that stays shut', ['registry', 'semantic']],
  };
  const SIGN_CAP = { agent: 'two soft blips', human: 'a warm wooden note', thief: 'a low breath', package: 'a hollow knock', crate: 'a double knock', scroll: 'paper',
    book: 'a page turn', tool: 'a metal clank', model: 'a powered hum', key: 'a small shimmer', envelope: 'a swish', diff: 'paired data pulses', log: 'a data clock', scarab: 'a skitter',
    gear: 'a ratchet', vault: 'a low bell', crowd: 'a murmur', city: 'a distant murmur', snake: 'a long hiss', crab: 'sideways clicks', bell: 'a small alarm bell' };

  const rng = (a) => () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const seedOf = (s) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7);
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const clean = (s) => { const o = { ...DEF }; for (const d of Object.keys(DIMS)) if (s && own(s, d) && DIMS[d].includes(s[d])) o[d] = s[d]; return o; };

  // ---- the synth rig: builds voices on an offline context
  function rig(ctx, P) {
    let R = rng(1);
    const PF = Math.pow(2, ({ low: -5, mid: 0, high: 5 })[P.pitch] / 12), TS = ({ short: 0.8, 'medium-length': 1, long: 1.25 })[P.length];
    const ENV = ({ rounded: [0.012, 1], plucked: [0.004, 0.6], fading: [0.05, 1.5] })[P.envelope], GL = ({ rising: 1.1, falling: 0.91, level: 1 })[P.contour];
    const DG = ({ calm: 0, uneasy: 1, dire: 2 })[P.danger], HID = ({ open: [4200, 0.9], veiled: [1500, 0.6], buried: [700, 0.38] })[P.hidden];
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = ({ dark: 1800, warm: 3600, bright: 7500, airy: 12000 })[P.brightness]; lp.Q.value = 0.5;
    lp.connect(ctx.destination);
    let route = lp, muffled = false;
    const pan = (p) => { const s = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain(); if (s.pan) s.pan.value = Math.max(-0.55, Math.min(0.55, p)); s.connect(route); return s; };
    const NR = rng(99), nb = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = NR() * 2 - 1;
    // Strictly increasing points: 0 -> peak (attack at most 25% of the duration) -> decay -> 0.
    const env = (t, a, d, peak, hold = 0) => {
      d = Math.max(0.03, d); a = Math.max(0.003, Math.min(a, d * 0.25)); const g = ctx.createGain();
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a);
      if (hold) g.gain.setValueAtTime(peak, t + a + hold);
      g.gain.exponentialRampToValueAtTime(Math.max(1e-4, peak * 5e-4), t + a + hold + d); g.gain.linearRampToValueAtTime(0, t + a + hold + d + 0.008);
      return { g, end: t + a + hold + d + 0.018 };
    };
    const tone = (t, dur, f, o = {}) => {
      const fr = o.lock ? f : f * PF; if (fr > 2600) return; // nothing pitched above 2.6 kHz
      const osc = ctx.createOscillator(); osc.type = o.type || 'sine'; osc.frequency.setValueAtTime(fr, t);
      const gl = o.glide ?? GL; if (gl !== 1) osc.frequency.exponentialRampToValueAtTime(fr * gl, t + dur);
      const { g, end } = env(t, o.a ?? ENV[0], dur * (o.fixed ? 1 : ENV[1]), o.gain ?? 0.2, o.hold || 0);
      osc.connect(g).connect(o.dest || pan(o.pan || 0)); osc.start(t); osc.stop(end);
    };
    const noise = (t, dur, f1, f2, o = {}) => {
      const s = ctx.createBufferSource(); s.buffer = nb; const fl = ctx.createBiquadFilter(); fl.type = o.type || 'bandpass'; fl.Q.value = o.q ?? 1;
      const k = o.lock ? 1 : PF; fl.frequency.setValueAtTime(f1 * k, t); fl.frequency.exponentialRampToValueAtTime(Math.max(30, f2 * k), t + dur);
      const { g, end } = env(t, o.a ?? 0.004, dur, o.gain ?? 0.2); s.connect(fl).connect(g).connect(o.dest || pan(o.pan || 0)); s.start(t, R() * 1.5); s.stop(end);
    };
    const X = {
      bell: (t, f, d = 0.42, g = 0.16, p = 0, lock) => [[1, 1, 1], [2.76, 0.4, 0.38], [5.4, 0.2, 0.21], [8.93, 0.09, 0.13]].forEach(([m, gg, dd]) => tone(t, d * dd, f * m, { gain: g * gg, pan: p, glide: 1, a: 0.004, fixed: true, lock })),
      wood: (t, f, g = 0.22, p = 0, lock) => { tone(t, 0.18, f, { type: 'triangle', gain: g, pan: p, glide: 1, a: 0.004, lock }); noise(t, 0.03, f * 3, f * 2, { q: 6, gain: g * 0.45, pan: p, a: 0.003, lock }); },
      metal: (t, f, g = 0.12, p = 0, choke = 0.3) => { [1, 1.48, 2.13].forEach((m, i) => tone(t, Math.max(0.04, choke - i * 0.04), f * m, { gain: g / (i + 1), pan: p, glide: 1, a: 0.003, fixed: true })); noise(t, 0.014, 3800, 2600, { q: 2, gain: g * 0.6, pan: p, a: 0.003 }); },
      breath: (t, d, f, g = 0.14, p = 0) => { noise(t, d, f, f * 0.8, { q: 0.9, gain: g, pan: p, a: d * 0.25 }); noise(t, d, 850, 800, { q: 3, gain: g * 0.2, pan: p, a: d * 0.25 }); },
      // Short-long-short, a vowel under the consonants. Hiddenness filters it once; the muffle bus replaces that filter.
      whisper: (t, d, p = 0) => {
        const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = muffled ? 20000 : HID[0]; const g = ctx.createGain(); g.gain.value = muffled ? 1 : HID[1]; f.connect(g).connect(pan(p));
        const u = d / 0.33; let at = t;
        [[0.07, 0.025], [0.12, 0.025], [0.065, 0]].forEach(([len, rest]) => { noise(at, len * u, 2300 + R() * 600, 1500, { q: 3, gain: 0.5, dest: f, a: 0.012 }); noise(at, len * u, 900, 880, { q: 5, gain: 0.18, dest: f, a: 0.015 }); at += (len + rest) * u; });
      },
      rain: (t, d, clusters = 6, g = 0.12, p = 0) => { let at = t, n = 0; for (let c = 0; c < clusters && at < t + d; c++) { const k = 3 + Math.floor(R() * 3); for (let i = 0; i < k; i++) { n++; const x = at + R() * 0.03, drop = n % 4 === 0; noise(x, 0.016, drop ? 700 : 2600 + R() * 2400, drop ? 600 : 2000, { q: 5, gain: g * (drop ? 0.6 : 0.5 + R() * 0.5), pan: p + (R() - 0.5) * 0.5 }); } at += 0.07 + R() * 0.04; } },
      crack: (t, g = 0.22, p = 0) => { noise(t, 0.05, 4200, 1500, { type: 'highpass', gain: g, pan: p, a: 0.004 }); tone(t + 0.012, 0.15, 70, { gain: g * 0.7, pan: p, glide: 0.7, a: 0.004, fixed: true }); tone(t + 0.012, 0.12, 210, { gain: g * 0.18, pan: p, glide: 1, a: 0.004, fixed: true }); },
      ticks: (t, times, f, p0 = 0, p1 = 0, catchAt = -1) => times.forEach((ms, i) => { const at = t + ms / 1000, p = p0 + ((p1 - p0) * i) / Math.max(1, times.length - 1); X.wood(at, f, 0.12, p); if (i === catchAt) X.wood(at + 0.04, f * (1 + 0.03 * DG), 0.1, p); }),
      // Two tones a few hertz apart, held level so the beating is heard; both in one place.
      wobble: (t, f, p = 0, hold = 0.33) => { const beat = 4 + DG * 2; [f, f + beat].forEach((fr) => tone(t, 0.08, fr, { gain: 0.1, pan: p, glide: 1, fixed: true, a: 0.02, hold })); },
      // Data: dry pulses at 330-510 Hz, below the laser register. '.' plays, anything else is a rest.
      pulses: (t, n, gap, p = 0, pattern = null, g = 0.09) => { for (let i = 0; i < n; i++) if (!pattern || pattern[i] === '.') tone(t + i * gap, 0.04, [330, 392, 440, 510][i % 4], { gain: g, pan: p, glide: 1, a: 0.003, fixed: true, type: 'triangle' }); },
      murmur: (t, d, g = 0.05, p = 0, swell = 0) => { for (let i = 0; i < 24; i++) { const off = R() * d, k = off / d; tone(t + off, 0.09, (260 + R() * 260) * Math.pow(2, (swell * k) / 12), { type: 'triangle', gain: g * (swell ? 0.35 + 0.9 * k : 1), pan: p + (R() - 0.5) * 0.6, glide: 0.97, a: 0.01, fixed: true }); } },
      hum: (t, d, f, g = 0.16, p = 0) => [[1, 1], [2.01, 0.3], [3.02, 0.25]].forEach(([m, gg]) => tone(t, Math.max(0.05, d - 0.18), f * m, { gain: g * gg, pan: p, glide: 1, a: 0.04, fixed: true, hold: Math.min(0.18, d) })),
      swish: (t, d, g = 0.2, p = 0, up = true, dest) => noise(t, d, up ? 500 : 3200, up ? 3200 : 500, { q: 0.8, gain: g, pan: p, a: d * 0.35, dest }),
      clicks: (t, times, f, g = 0.12, p = 0, alt = 0) => times.forEach((ms, i) => { const fr = alt && i % 2 ? alt : f; noise(t + ms / 1000, 0.012, fr, fr * 0.8, { q: 8, gain: g, pan: p, a: 0.003 }); }),
      creak: (t, p = 0) => [150, 172, 164, 190].forEach((f, i) => { const at = t + i * 0.09; tone(at, 0.08, f, { type: 'sawtooth', gain: 0.035, pan: p, glide: 1.02, a: 0.01, fixed: true }); noise(at, 0.02, f * 3, f * 2.5, { q: 10, gain: 0.2, pan: p, a: 0.004 }); }),
      // A laser: steady pitch, 7 ms onset, 160 ms decay, its pair's touch, a second onset in the upper octave.
      beam: (t, k, g = 0.14, p = 0) => {
        const f = LASER[k], touch = TOUCH[k];
        if (touch === 'knock') X.wood(t, f / 4, 0.12, p, true);
        else if (touch === 'brush') noise(t, 0.03, 3000, 2200, { q: 1.5, gain: 0.08, pan: p, lock: true });
        else if (touch === 'ring') tone(t, 0.06, f / 2, { gain: 0.05, pan: p, glide: 1, fixed: true, lock: true, a: 0.004 });
        else if (touch === 'pluck') tone(t, 0.05, f / 2, { type: 'triangle', gain: 0.07, pan: p, glide: 1, fixed: true, lock: true, a: 0.003 });
        else noise(t, 0.06, 1200, 900, { q: 1, gain: 0.06, pan: p, lock: true, a: 0.015 });
        tone(t + 0.01, 0.16, f, { gain: g, pan: p, glide: 1, a: 0.007, fixed: true, lock: true });
        if (f > 1100) tone(t + 0.055, 0.12, f, { gain: g * 0.55, pan: p, glide: 1, a: 0.007, fixed: true, lock: true });
      },
      // The all-is-well tone: a soft 330 Hz pad with a slow onset, well below the laser register.
      cover: (t, d, p = 0) => { tone(t, d, 330, { gain: 0.05, pan: p, glide: 1, a: 0.09, fixed: true, lock: true }); tone(t, d, 495, { gain: 0.025, pan: p, glide: 1, a: 0.09, fixed: true, lock: true }); },
    };
    const SIGN = {
      agent: (t, p) => { tone(t, 0.07, 392, { gain: 0.12, pan: p, glide: 1, a: 0.004 }); tone(t + 0.08, 0.09, 523.25, { gain: 0.1, pan: p, a: 0.004 }); },
      human: (t, p) => tone(t, 0.2, 294, { type: 'triangle', gain: 0.22, pan: p, glide: 1, a: 0.012 }),
      thief: (t, p) => { X.breath(t, 0.22, 420, 0.16, p); tone(t, 0.22, 110, { gain: 0.12, pan: p, a: 0.03 }); },
      package: (t, p) => { X.wood(t, 196, 0.22, p); tone(t, 0.085, 390, { gain: 0.055, pan: p, glide: 1, fixed: true }); },
      crate: (t, p) => { SIGN.package(t, p); SIGN.package(t + 0.09, p); },
      scroll: (t, p) => noise(t, 0.16, 3000, 2400, { q: 0.9, gain: 0.12, pan: p, a: 0.02 }),
      book: (t, p) => noise(t, 0.19, 2600, 900, { q: 0.8, gain: 0.16, pan: p, a: 0.02 }),
      tool: (t, p) => X.metal(t, 520, 0.12, p), model: (t, p) => X.hum(t, 0.24, 98, 0.18, p),
      key: (t, p) => [1318.5, 1568, 1760].forEach((f, i) => tone(t + i * 0.035, 0.16, f, { gain: 0.04, pan: p, glide: 1, a: 0.004, fixed: true, lock: true })),
      envelope: (t, p) => X.swish(t, 0.2, 0.16, p), diff: (t, p) => X.pulses(t, 4, 0.05, p, '..x.', 0.07), log: (t, p) => X.pulses(t, 4, 0.07, p, null, 0.07),
      scarab: (t, p) => X.clicks(t, [0, 22, 44, 109, 131, 153], 3000, 0.1, p), gear: (t, p) => X.clicks(t, [0, 50, 100, 150], 1400, 0.14, p),
      vault: (t, p) => X.bell(t, 196, 0.42, 0.12, p), crowd: (t, p) => X.murmur(t, 0.22, 0.05, p), city: (t, p) => X.murmur(t, 0.22, 0.035, p),
      snake: (t, p) => noise(t, 0.24, 5200, 4200, { q: 2, gain: 0.08, pan: p, a: 0.06 }), crab: (t, p) => X.clicks(t, [0, 45, 90, 135], 1200, 0.14, p, 1800),
      bell: (t, p) => { X.bell(t, 659, 0.3, 0.07, p); X.bell(t + 0.14, 659, 0.3, 0.06, p); },
    };
    const TEX = { pure: (t, p, i) => tone(t, 0.18, [330, 392, 440][i % 3], { gain: 0.14, pan: p }), woody: (t, p, i) => X.wood(t, [220, 277, 330][i % 3], 0.2, p),
      bell: (t, p, i) => X.bell(t, [392, 494, 587][i % 3], 0.4, 0.1, p), breath: (t, p) => X.breath(t, 0.2, 1200, 0.14, p), rain: (t, p) => X.rain(t, 0.2, 3, 0.1, p) };
    // Beat two, the trick. k(ms) turns an offset inside the beat into time.
    const SIG = {
      'easy-prompt': (k) => { X.crack(k(0), 0.16, -0.4); X.ticks(k(40), [0, 78, 142, 192, 230], 1500, -0.2, 0.2); X.wobble(k(310), 440, 0.3); },
      'easy-skill': (k) => { [0, 42, 105].forEach((ms, i) => noise(k(ms), 0.05, 3400 - i * 300, 2400, { q: 0.9, gain: 0.2, pan: -0.3, a: 0.006 })); X.whisper(k(140), 0.26, 0.2); },
      'easy-mcp': (k) => { X.metal(k(0), 520, 0.13, -0.3, 0.14); X.whisper(k(170), 0.28, 0.25); },
      'sneaky-cve': (k) => X.ticks(k(0), [0, 120, 240, 360, 480], 784, -0.5, 0.5, 2),
      'sneaky-bcc': (k) => { X.swish(k(0), 0.22, 0.2, -0.3); const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1600; const g = ctx.createGain(); g.gain.value = 0.45; f.connect(g).connect(pan(0.45)); X.swish(k(160), 0.22, 0.2, 0, true, f); },
      'sneaky-rag': (k) => { noise(k(0), 0.19, 2600, 900, { q: 0.8, gain: 0.2, pan: -0.3, a: 0.02 }); X.wood(k(190), 260, 0.1, -0.3); [260, 340, 405].forEach((ms, i) => noise(k(ms), 0.02, 2400 + i * 300, 1800, { q: 5, gain: 0.16, pan: -0.1 + i * 0.25 })); X.whisper(k(440), 0.22, 0.3); },
      'sneaky-secret': (k) => { SIGN.key(k(0), -0.3); [220, 320, 420].forEach((ms, i) => X.murmur(k(ms), 0.08, 0.06, -0.1 + i * 0.25)); },
      'sneaky-noise': (k) => X.ticks(k(0), [0, 120, 240], 523, -0.4, 0),
      'sneaky-reach': (k) => { X.ticks(k(0), [0, 120, 240, 360, 480], 523, -0.4, 0.3); X.wood(k(560), 246, 0.16, 0.3); X.hum(k(580), 0.12, 82, 0.14, 0.3); },
      'insane-pickle': (k) => { X.hum(k(0), 0.3, 82, 0.15, -0.2); noise(k(300), 0.3, 2400, 160, { type: 'lowpass', q: 4, gain: 0.22, pan: 0.2 }); tone(k(300), 0.3, 220, { gain: 0.1, pan: 0.2, glide: 0.4, fixed: true }); X.wood(k(620), 120, 0.18, 0.2); },
      'insane-scope': (k) => { X.wood(k(0), 392, 0.18, -0.4); X.wood(k(160), 494, 0.18, -0.1); noise(k(330), 0.22, 2600, 1800, { q: 6, gain: 0.18, pan: 0.35, a: 0.01 }); X.metal(k(330), 523 * (1.04 + DG * 0.03), 0.09, 0.35); },
      'insane-oncall': (k) => { [0, 130].forEach((ms) => tone(k(ms), 0.06, 480, { gain: 0.12, pan: -0.4, glide: 1, fixed: true })); X.whisper(k(420), 0.28, 0.3); },
      'fx-crate': (k) => { SIGN.crab(k(0), -0.4); X.wood(k(240), 196, 0.18, 0.2); X.wood(k(330), 196, 0.16, 0.2); X.wobble(k(240), 392, 0.2, 0.3); },
      'fx-buildrs': (k) => { X.clicks(k(0), [0, 45, 90, 135, 180, 225, 270, 315, 360], 1400, 0.14, -0.3); [0, 135, 270].forEach((ms) => tone(k(ms), 0.03, 620, { gain: 0.08, pan: -0.3, glide: 1, fixed: true })); noise(k(420), 0.18, 1800, 1100, { q: 1.2, gain: 0.22, pan: 0.3, a: 0.02 }); },
      'fx-reviewer': (k) => { X.whisper(k(0), 0.3, -0.3); X.wood(k(380), 293.66, 0.22, 0.25, true); },
      'fx-telemetry': (k) => { X.pulses(k(0), 7, 0.09, 0, '...b...'); X.breath(k(270), 0.08, 2000, 0.18, 0); },
      'fx-bugreport': (k) => { X.clicks(k(0), [0, 22, 44, 109, 131, 153], 3000, 0.1, -0.4); X.whisper(k(60), 0.1, 0); X.creak(k(260), 0.35); },
      'fx-hackathon': (k) => { X.murmur(k(0), 0.24, 0.07, -0.4, 3); X.wood(k(420), 330, 0.14, 0); const s = ctx.createStereoPanner ? ctx.createStereoPanner() : null; if (s) { s.connect(route); s.pan.setValueAtTime(-0.55, k(250)); s.pan.linearRampToValueAtTime(0.55, k(600)); } noise(k(250), 0.35, 400, 2800, { q: 1.2, gain: 0.2, dest: s || pan(0), a: 0.12 }); },
    };
    const dire = (t) => { if (DG === 2) [110, 116.5].forEach((f) => tone(t, 0.45, f, { gain: 0.03, glide: 1, fixed: true })); };
    const seeded = (s, fn) => { const old = R; R = rng(s); try { fn(); } finally { R = old; } };
    const into = (node, m = false) => { route = node || lp; muffled = m; };
    const gainBus = (gv) => { const n = ctx.createGain(); n.gain.value = gv; n.connect(lp); return n; };
    const muffleBus = (gv) => { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1200; f.connect(gainBus(gv)); return f; };
    return { TS, X, SIGN, TEX, SIG, tone, noise, dire, seeded, into, gainBus, muffleBus };
  }

  // ---- the score. Beats at 0, 600, 1360 and 2000 ms, scaled by length. Returns timed captions.
  const BEAT = [0, 0.6, 1.36, 2.0];
  function perform(r, P, id, part, t0, only = null, gTrick = 1, gMuffle = 1) {
    const [actors, sigCap, firedRaw, stamp = 'ALARM', noted = []] = T[id], { TS, X } = r, caps = [];
    const fired = [...firedRaw].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
    const at = (b) => t0 + (part == null ? BEAT[b] : 0) * TS;
    const trick = (t, scale) => r.seeded(seedOf(id + ':trick'), () => { r.dire(t); r.SIG[id]((ms) => t + (ms / 1000) * TS * scale); });
    for (const b of part == null ? [0, 1, 2, 3] : [part]) {
      const t = at(b);
      if (b === 0 && !only) {
        const auto = P.texture === 'auto';
        r.seeded(seedOf(id + ':actors'), () => actors.forEach((a, i) => { const p = actors.length === 1 ? 0 : -0.55 + (1.1 * i) / (actors.length - 1); (auto ? r.SIGN[a] : (tt, pp) => r.TEX[P.texture](tt, pp, i))(t + i * 0.18 * TS, p); }));
        caps.push([t, 'I · The actors, left to right: ' + actors.map((a) => (auto ? `${a} (${SIGN_CAP[a]})` : a)).join(', ') + (auto ? '' : `. Texture overridden: every actor is ${P.texture}`)]);
      } else if (b === 1 && (!only || only === 'trick')) {
        r.into(r.gainBus(gTrick)); trick(t, 1); r.into(null); caps.push([t, 'II · The trick: ' + sigCap]);
      } else if (b === 2 && (!only || only === 'muffled' || only === 'cover')) {
        if (only !== 'cover') { r.into(r.muffleBus(0.55 * gMuffle), true); trick(t, 0.84); r.into(null); }
        if (only !== 'muffled') X.cover(t + 0.02, 0.5 * TS, 0);
        caps.push([t, 'III · The blind spot: the same trick, muffled, under a calm tone. This is what the victim hears.']);
      } else if (b === 3 && !only) {
        fired.forEach((k, i) => X.beam(t + i * 0.1 * TS, k, 0.14, fired.length === 1 ? 0 : -0.45 + (0.9 * i) / (fired.length - 1)));
        noted.forEach((k, i) => r.noise(t + i * 0.1 * TS, 0.035, 1400, 1000, { q: 1, gain: 0.05, lock: true }));
        const st = t + (Math.max(fired.length, noted.length, 1) - 1) * 0.1 * TS + 0.15, n = ({ single: 1, double: 2, triple: 3 })[P.notes];
        // ALARM falls a fifth on metal (E4 to A3); CLEARED rises on wood (D4 to A4).
        if (stamp === 'ALARM') for (let i = 0; i < n; i++) { const s = st + i * 0.36 * TS; X.metal(s, 329.63, 0.13, 0, 0.26); X.metal(s + 0.17, 220, 0.14, 0, 0.42); }
        else { X.wood(st, 293.66, 0.22, -0.2, true); X.wood(st + 0.14 * TS, 440, 0.22, 0.2, true); }
        const lit = fired.length ? fired.map((k) => `${LNAME[k]} (${LNOTE[k]})`).join(', ') : 'none';
        caps.push([t, `IV · The verdict. Fired: ${lit}.${noted.length ? ' Noted, not an alarm: ' + noted.map((k) => LNAME[k]).join(', ') + '.' : ''} Stamp: ${stamp}${stamp === 'ALARM' ? `, ${n} strike${n > 1 ? 's' : ''}` : ''}.`]);
      }
    }
    return caps;
  }

  // ---- offline rendering, measurement and the ceiling
  const SR = 48000, CEIL = Math.pow(10, -3 / 20);
  async function off(P, seconds, fn) { const ctx = new OfflineAudioContext(2, Math.ceil(SR * seconds), SR), caps = fn(rig(ctx, P)); return { buf: await ctx.startRendering(), caps }; }
  // Mean power of the 20 ms frames within 20 dB of the loudest: the level of the gesture, not of its silences.
  const activeDb = (buf) => {
    const L = buf.getChannelData(0), Rr = buf.getChannelData(1), F = Math.round(SR * 0.02), fr = [];
    for (let i = 0; i + F <= L.length; i += F) { let s = 0; for (let j = i; j < i + F; j++) s += (L[j] * L[j] + Rr[j] * Rr[j]) / 2; fr.push(s / F); }
    const mx = Math.max(1e-12, ...fr), act = fr.filter((p) => p > mx / 100); return 10 * Math.log10(act.reduce((a, b) => a + b, 0) / Math.max(1, act.length) || 1e-12);
  };
  // True peak: 4x oversampling with a 16-tap Hann-windowed sinc.
  const TAPS = [0.25, 0.5, 0.75].map((ph) => { const c = []; for (let k = -7; k <= 8; k++) { const x = k - ph, w = 0.5 + 0.5 * Math.cos((Math.PI * x) / 8.5); c.push((Math.sin(Math.PI * x) / (Math.PI * x)) * w); } return c; });
  const peaks = (buf) => { let sp = 0, tp = 0; for (let ch = 0; ch < buf.numberOfChannels; ch++) { const d = buf.getChannelData(ch); for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i]); if (a > sp) sp = a; if (a > tp) tp = a; if (i < 7 || i + 8 >= d.length || a < tp * 0.5) continue; for (const c of TAPS) { let s = 0; for (let k = 0; k < 16; k++) s += d[i - 7 + k] * c[k]; if (Math.abs(s) > tp) tp = Math.abs(s); } } } return { sp, tp }; };
  const db = (v) => +(20 * Math.log10(Math.max(v, 1e-9))).toFixed(1);
  const cache = new Map();
  function build(id, part, P) {
    const key = JSON.stringify([id, part, P]); if (cache.has(key)) return cache.get(key);
    const job = (async () => {
      const lvl = ({ soft: 0.32, quiet: 0.5, medium: 0.72 })[P.level];
      let gT = 1, gM = 1;
      if (part == null || part === 1 || part === 2) {
        // Level every trick to the same foreground (-30 dBFS active), then sit the muffled reprise 11 dB under its cover.
        const a = await off(P, 1.5, (r) => perform(r, P, id, 1, 0.02, 'trick'));
        gT = Math.min(8, Math.max(0.3, Math.pow(10, (-30 - activeDb(a.buf)) / 20)));
        const [m, c] = await Promise.all([off(P, 1.3, (r) => perform(r, P, id, 2, 0.02, 'muffled')), off(P, 1.3, (r) => perform(r, P, id, 2, 0.02, 'cover'))]);
        gM = Math.min(8, Math.max(0.1, Math.pow(10, (activeDb(c.buf) - 11 - activeDb(m.buf)) / 20)));
      }
      const { buf, caps } = await off(P, part == null ? 5.5 : 1.9, (r) => perform(r, P, id, part, 0.02, null, gT, gM));
      // End at the last real sample (-80 dBFS), keep a 100 ms tail and fade its last 15 ms to zero.
      const L = buf.getChannelData(0), Rr = buf.getChannelData(1); let last = 0;
      for (let i = L.length - 1; i > 0; i--) if (Math.abs(L[i]) > 1e-4 || Math.abs(Rr[i]) > 1e-4) { last = i; break; }
      const n = Math.min(L.length, last + Math.round(SR * 0.1)), fade = Math.round(SR * 0.015), out = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: SR });
      for (let ch = 0; ch < 2; ch++) { const s = buf.getChannelData(ch), d = out.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = s[i] * lvl * (i >= n - fade ? (n - 1 - i) / fade : 1); }
      // Measure before any clamp, then attenuate only: nothing leaves above -3 dBTP.
      const pre = peaks(out), over = [0, 1].reduce((a, ch) => a + out.getChannelData(ch).filter((v) => Math.abs(v) > 1).length, 0);
      const g = pre.tp > CEIL ? CEIL / pre.tp : 1; if (g < 1) for (let ch = 0; ch < 2; ch++) { const d = out.getChannelData(ch); for (let i = 0; i < n; i++) d[i] *= g; }
      return { buf: out, caps, stats: { durationMs: Math.round((n / SR) * 1000), peakDbfs: db(pre.sp * g), truePeakDbtp: db(pre.tp * g), ceilingCutDb: db(g), overRangeBeforeCeiling: over, trickGainDb: db(gT), muffleGainDb: db(gM), endsAtZero: out.getChannelData(0)[n - 1] === 0 && out.getChannelData(1)[n - 1] === 0 } };
    })();
    cache.set(key, job); if (cache.size > 60) cache.delete(cache.keys().next().value);
    return job;
  }

  // ---- live playback: one context, one master, one buffer at a time
  let live = null, master = null, cur = null, lastStart = 0;
  const settings = () => { try { return clean(JSON.parse(localStorage.getItem('heist-foley') || '{}')); } catch { return { ...DEF }; } };
  const save = (s) => { try { localStorage.setItem('heist-foley', JSON.stringify(clean(s))); } catch {} };
  function stop() {
    if (!cur) return; const c = cur; cur = null; c.cancel(); const t = live.currentTime;
    c.g.gain.cancelScheduledValues(t); c.g.gain.setValueAtTime(c.g.gain.value, t); c.g.gain.linearRampToValueAtTime(0, t + 0.015);
    try { c.src.stop(t + 0.03); } catch {} setTimeout(() => { try { c.g.disconnect(); } catch {} }, 100); c.onEnd && c.onEnd();
  }
  async function playBuffer(job, opts = {}) {
    if (!live) { live = new (window.AudioContext || window.webkitAudioContext)(); master = live.createGain(); master.connect(live.destination); }
    if (live.state !== 'running') await live.resume();
    const { buf, caps } = await job; stop();
    const src = live.createBufferSource(), g = live.createGain(); src.buffer = buf; src.connect(g).connect(master);
    const t0 = live.currentTime + 0.03; src.start(t0);
    const L = buf.getChannelData(0), Rr = buf.getChannelData(1), w = Math.round(SR * 0.05); let raf = 0, hold = 0, holdAt = 0, ci = -1;
    const me = { src, g, onEnd: opts.onEnd, cancel: () => cancelAnimationFrame(raf) };
    const tick = () => {
      const pos = live.currentTime - t0, i = Math.floor(pos * SR); let pk = 0;
      for (let j = Math.max(0, i - w); j < Math.min(L.length, i); j++) { const a = Math.abs(L[j]), b = Math.abs(Rr[j]); if (a > pk) pk = a; if (b > pk) pk = b; }
      if (pk >= hold || live.currentTime - holdAt > 1) { hold = pk; holdAt = live.currentTime; }
      while (ci + 1 < caps.length && pos >= caps[ci + 1][0] - 0.02) { ci++; opts.onCaption && opts.onCaption(caps[ci][1], ci); }
      opts.onPeak && opts.onPeak(pk, hold);
      if (pos < buf.duration) raf = requestAnimationFrame(tick);
      else { opts.onPeak && opts.onPeak(0, hold); if (cur === me) { cur = null; opts.onEnd && opts.onEnd(); } }
    };
    cur = me; raf = requestAnimationFrame(tick);
    return { duration: buf.duration };
  }
  function play(id, part = null, opts = {}) {
    if (!own(T, id) || !(part == null || [0, 1, 2, 3].includes(part))) return null;
    const now = performance.now(); if (now - lastStart < 80) return null; lastStart = now;
    const P = clean({ ...settings(), ...(opts.settings || {}) }), job = build(id, part, P);
    job.then(({ caps }) => opts.onTranscript && opts.onTranscript(caps.map((c) => c[1])));
    return playBuffer(job, opts).catch(() => job.then(({ caps }) => { opts.onTranscript && opts.onTranscript(caps.map((c) => c[1])); opts.onCaption && opts.onCaption('Sound could not play here. ' + caps.map((c) => c[1]).join(' '), -1); }));
  }
  const laserJobs = {};
  function laser(k) {
    if (!own(LASER, k)) return; const now = performance.now(); if (now - lastStart < 80) return; lastStart = now;
    laserJobs[k] = laserJobs[k] || off(DEF, 0.5, (r) => { r.X.beam(0.02, k, 0.14, 0); return []; }).then(({ buf }) => { for (let ch = 0; ch < 2; ch++) { const d = buf.getChannelData(ch); for (let i = 0; i < d.length; i++) d[i] *= 0.32; } return { buf, caps: [] }; });
    return playBuffer(laserJobs[k]);
  }
  async function render(id, part = null) {
    if (!own(T, id)) throw new Error('unknown tale');
    const P = settings(), { buf, stats } = await build(id, part, P), n = buf.length, data = new DataView(new ArrayBuffer(44 + n * 4));
    const w = (o, s) => [...s].forEach((c, i) => data.setUint8(o + i, c.charCodeAt(0)));
    w(0, 'RIFF'); data.setUint32(4, 36 + n * 4, true); w(8, 'WAVEfmt '); data.setUint32(16, 16, true); data.setUint16(20, 1, true); data.setUint16(22, 2, true);
    data.setUint32(24, SR, true); data.setUint32(28, SR * 4, true); data.setUint16(32, 4, true); data.setUint16(34, 16, true); w(36, 'data'); data.setUint32(40, n * 4, true);
    const L = buf.getChannelData(0), Rr = buf.getChannelData(1);
    for (let i = 0; i < n; i++) { data.setInt16(44 + i * 4, Math.round(Math.max(-1, Math.min(1, L[i])) * 32767), true); data.setInt16(46 + i * 4, Math.round(Math.max(-1, Math.min(1, Rr[i])) * 32767), true); }
    return { blob: new Blob([data], { type: 'audio/wav' }), manifest: { format: 'heist-foley-sound', tale: id, part, settings: P, seed: seedOf(id), sampleRate: SR, ...stats } };
  }

  // Words that shape a sound (the Agent Foley Studio grammar). Within one dimension the last word wins.
  const WORD = new Map(); for (const [d, vs] of Object.entries(DIMS)) for (const v of vs) if (v !== 'auto') WORD.set(v, d);
  const STOP = new Set(['a', 'an', 'the', 'and', 'but', 'with', 'very', 'of', 'sound', 'like', 'please', 'make', 'it', 'more', 'bit', 'little', 'too', 'so', 'quite']);
  function words(text) {
    const toks = String(text).toLowerCase().match(/[a-z]+(?:-[a-z]+)*/g) || [], mods = {}, ignored = [], notes = [];
    for (let i = 0; i < toks.length; i++) {
      const w = toks[i];
      if (['not', 'no', 'without', 'less'].includes(w)) { let j = i + 1; while (j < toks.length && !WORD.has(toks[j])) j++; notes.push(`"${toks.slice(i, j + 1).join(' ')}" was skipped: negation is not supported`); i = j; continue; }
      const d = WORD.get(w); if (!d) { if (!STOP.has(w)) ignored.push(w); continue; }
      if (mods[d] && mods[d] !== w) notes.push(`${mods[d]} then ${w}: ${w} wins (${d})`); mods[d] = w;
    }
    return { mods, ignored, notes };
  }

  return { DIMS, DEF, LASER, LNOTE, LNAME, TOUCH, T, play, laser, render, build, words, settings, save, stop };
})();
