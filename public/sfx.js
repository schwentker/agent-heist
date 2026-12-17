// Sound + voice engine shared by the big screen and the presenter page.
// Effects have a synth fallback. Oz plays only preloaded clips, never arbitrary text.
window.FX = (() => {
  let ctx = null, enabled = false, master = null;
  const buffers = {};
  const NAMES = ['gong', 'applause', 'laugh', 'rimshot', 'alarm', 'whoosh', 'stamp', 'siren', 'thunder', 'tires', 'crowd', 'jingle'];
  const ac = () => {
    if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); master = ctx.createGain(); master.gain.value = 0.8; master.connect(ctx.destination); }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  };
  async function load(name) {
    try { const r = await fetch('/api/sfx/' + name); if (!r.ok) return null; return await ac().decodeAudioData(await r.arrayBuffer()); } catch { return null; }
  }
  function playBuf(b, gain = 1) { const c = ac(), s = c.createBufferSource(), g = c.createGain(); s.buffer = b; g.gain.value = gain; s.connect(g).connect(master); s.start(); }
  const noiseBuf = () => { const c = ac(), b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; };
  let NB = null;
  const noise = (t, dur, f1, f2, q, gain, type = 'bandpass') => {
    const c = ac(); NB = NB || noiseBuf();
    const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
    s.buffer = NB; fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f1, t); fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl).connect(g).connect(master); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  };
  const tone = (t, dur, f, type, gain, f2) => {
    const c = ac(), o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.05);
  };
  const synth = {
    tick() { const t = ac().currentTime; tone(t, 0.05, 1400, 'sine', 0.08); },
    stamp() { const t = ac().currentTime; noise(t, 0.18, 400, 120, 0.7, 0.9, 'lowpass'); tone(t, 0.3, 90, 'sine', 0.9, 45); },
    alarm() { const t = ac().currentTime; for (let i = 0; i < 6; i++) tone(t + i * 0.28, 0.26, i % 2 ? 660 : 880, 'square', 0.12); },
    chime() { const t = ac().currentTime; tone(t, 0.5, 880, 'sine', 0.25); tone(t + 0.12, 0.8, 1320, 'sine', 0.2); },
    gong() { const t = ac().currentTime; [1, 1.47, 2.09, 2.56, 3.2, 4.1].forEach((m, i) => tone(t, 5 - i * 0.6, 98 * m * (1 + (Math.random() - 0.5) * 0.004), 'sine', 0.35 / (i + 1))); noise(t, 0.4, 800, 200, 0.5, 0.3, 'lowpass'); },
    applause() { const t = ac().currentTime; for (let i = 0; i < 420; i++) { const at = t + Math.pow(Math.random(), 0.8) * 4.2; noise(at, 0.03 + Math.random() * 0.03, 1200 + Math.random() * 2200, 900, 1.2, 0.05 + Math.random() * 0.12); } },
    laugh() { const t = ac().currentTime; for (let p = 0; p < 3; p++) for (let i = 0; i < 7; i++) { const at = t + p * 0.07 + i * 0.17 + Math.random() * 0.04; const f = 260 - i * 12 + p * 60; tone(at, 0.12, f, 'sawtooth', 0.05); noise(at, 0.1, 900 + p * 300, 700, 3, 0.05); } },
    rimshot() { const t = ac().currentTime; tone(t, 0.12, 180, 'sine', 0.5, 120); tone(t + 0.18, 0.12, 140, 'sine', 0.5, 90); noise(t + 0.38, 0.9, 8000, 4000, 0.5, 0.25, 'highpass'); },
    whoosh() { const t = ac().currentTime; noise(t, 0.9, 300, 5000, 2, 0.5); tone(t + 0.5, 0.6, 2400, 'sine', 0.05, 3600); },
    siren() { const c = ac(), t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.type = 'sawtooth'; for (let i = 0; i < 4; i++) { o.frequency.setValueAtTime(600, t + i); o.frequency.linearRampToValueAtTime(1300, t + i + 0.5); o.frequency.linearRampToValueAtTime(600, t + i + 1); } g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.1); g.gain.setValueAtTime(0.12, t + 3.7); g.gain.exponentialRampToValueAtTime(0.0001, t + 4); o.connect(g).connect(master); o.start(t); o.stop(t + 4.05); },
    thunder() { const t = ac().currentTime; noise(t, 0.25, 6000, 1500, 0.4, 0.9, 'highpass'); noise(t + 0.1, 3.8, 260, 40, 0.6, 1, 'lowpass'); noise(t + 0.9, 2.6, 180, 50, 0.6, 0.7, 'lowpass'); noise(t, 5, 3000, 2500, 0.3, 0.08, 'highpass'); },
    tires() { const t = ac().currentTime; tone(t, 2.2, 2100, 'sawtooth', 0.06, 1500); tone(t, 2.2, 2160, 'square', 0.03, 1560); noise(t, 2.3, 3200, 2200, 3, 0.35); },
    crowd() { for (let k = 0; k < 4; k++) setTimeout(() => synth.laugh(), k * 220); synth.applause(); },
    jingle() { const t = ac().currentTime; [0, .25, .5, .875, 1.125, 1.5, 1.75].forEach((d, i) => tone(t + d, 0.12, i % 3 ? 980 : 720, 'square', 0.08)); [523, 659, 784].forEach((f, i) => tone(t + 2 + i * 0.08, 1, f, 'triangle', 0.1)); },
    chord() { const t = ac().currentTime; [523, 659, 784, 1047].forEach((f, i) => tone(t + i * 0.05, 1.4, f, 'triangle', 0.08)); },
  };
  function play(name, gain = 1) {
    if (!enabled) return;
    try { if (buffers[name]) playBuf(buffers[name], gain); else synth[name]?.(); } catch {}
  }
  const clips = new Map();
  function setLeader(b) { clips.set('LEADER', b); window.dispatchEvent(new CustomEvent('oz-audio')); }
  let active = null, muted = false, jingle = false;
  function stopVoice() {
    const old = active;
    active = null;
    if (!old) return;
    old.onended = null;
    try { old.stop(); } catch {}
    window.dispatchEvent(new CustomEvent('oz-done'));
  }
  function playVoice(buffer, due, finished) {
    stopVoice();
    if (!enabled || muted || window.__voiceOff || jingle || !buffer || ctx.state !== 'running') return false;
    try {
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(master);
      source.onended = () => {
        if (source !== active) return;
        active = null;
        window.dispatchEvent(new CustomEvent('oz-done'));
        finished?.();
      };
      if (performance.now() - due > 500) return false;
      source.start();
      active = source;
      window.dispatchEvent(new CustomEvent('oz-speaking'));
      return true;
    } catch { return false; }
  }
  function say(kind, due = performance.now()) {
    return playVoice(clips.get(kind), due);
  }
  function setJingle(on) {
    jingle = on;
    if (on) stopVoice();
  }
  window.addEventListener('jingle-start', () => setJingle(true));
  window.addEventListener('jingle-end', () => setJingle(false));
  function enable() {
    if (enabled) return;
    try { ac(); } catch { return; }
    enabled = true;
    master.gain.value = muted ? 0 : 0.8;
    for (const n of NAMES) load(n).then((b) => { if (b) buffers[n] = b; });
    // Optional presenter-reviewed static recording. A late load can only serve a future turn.
    fetch('/static/oz-leader.mp3').then(r => r.ok ? r.arrayBuffer() : null)
      .then(bytes => bytes && ctx.decodeAudioData(bytes))
      .then(b => { if (b && !clips.has('LEADER')) setLeader(b); })
      .catch(() => {});
  }
  // The optional generated preview stays in this tab. No playback on network completion.
  async function reviewLeader(bytes) {
    const buffer = await ctx.decodeAudioData(bytes);
    let heard = false;
    return {
      listen(done) {
        return playVoice(buffer, performance.now(), () => { heard = true; done(); });
      },
      accept() { if (heard) setLeader(buffer); return heard; },
    };
  }
  function mute(on) {
    muted = on;
    if (on) stopVoice();
    if (master) master.gain.value = on ? 0 : 0.8;
  }
  return { play, say, stopVoice, reviewLeader, enable, mute, dur(name) { return buffers[name]?.duration ?? 0; },
    get enabled() { return enabled; }, get ozReady() { return clips.has('LEADER'); }, get jingleActive() { return jingle; } };
})();
