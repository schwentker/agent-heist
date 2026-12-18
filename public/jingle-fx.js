// Jingle show (public/jingle-fx.js): pop-ups timed to the SFX break in data/sfx/jingle.mp3 (v2 35.9s or
// v5 ~54s A-B-A songo remix), then the lyrics ticker pulses on the beat through the final chorus. Self-contained: CSS is
// injected from here. Starts on the board's 'jingle-start' event, stops on 'jingle-end'.
(() => {
  const BEAT = 60 / 124;            // 124 BPM
  const BREAK = 7.754;              // verse ends, bass+drums bed starts
  const CHORUS2 = 17.431;           // v2 (35.9s): final chorus comes back in after the 5-bar break
  const CHORUS3 = 35.68;            // v5 (~54s): songo part B locked to 124 BPM + bass slide, then chorus up a half step
  const V3 = (t) => 17.431 + (t - 6.08) * 0.9914; // songo take 3 time -> track time (stretched to 124 BPM)
  // Cue times are seconds from the start of the track; SFX are chained with 0.5s crossfades.
  const CUES = [
    { at: 7.754, until: 8.55, kind: 'cat', word: 'SKRRRT!' },
    { at: 8.30, until: 9.75, kind: 'whistle', word: 'FWEET! FWEET!' },
    { at: 9.34, until: 13.9, kind: 'siren', word: 'WEE-OO WEE-OO' },
    { at: 13.50, until: 14.35, kind: 'spring', word: 'BOING!' },
    { at: 14.10, until: 15.4, kind: 'door', word: 'DOYOYOYOING!' },
    { at: 15.03, until: 17.83, kind: 'clown', word: 'MWA-HA-HA-HA!' },
  ];
  // v3 extra: 2-bar trap solo with whistle + siren, sultry agent verse, women's choir answering.
  // v4 middle: songo/timba section in G minor (2-bar bass + percussion breakdown, then piano,
  // sultry lead + women's choir, violins, brass), a bass slide, then the chorus up a half step.
  const CUES3 = [
    { at: 17.85, until: V3(7.9), kind: 'bass', word: 'SONGO!' },
    { at: V3(8.02), until: V3(10.0), kind: 'spy', word: 'AGENT HEIST' },
    { at: V3(10.40), until: V3(11.6), kind: 'choir', word: "DON'T DO IT" },
    { at: V3(13.80), until: V3(15.3), kind: 'choir', word: "DON'T, DON'T DO IT" },
    { at: V3(15.78), until: V3(17.8), kind: 'spy', word: 'AGENT HEIST' },
    { at: V3(18.14), until: V3(19.4), kind: 'choir', word: "DON'T DO IT" },
    { at: V3(21.54), until: V3(22.7), kind: 'choir', word: "DON'T, DON'T" },
    { at: V3(22.72), until: V3(23.5), kind: 'doit', word: 'DO IT!' },
    { at: 34.712, until: 35.68, kind: 'slide', word: 'BWOOOOMP' },
  ];

  const css = `
#jshow{position:fixed;inset:0;z-index:45;pointer-events:none;overflow:hidden}
#jshow .pop{position:absolute;left:50%;top:44%;transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;gap:10px;animation:jsIn .22s cubic-bezier(.2,1.6,.4,1) both}
#jshow .pop.out{animation:jsOut .25s ease-in both}
#jshow .word{font:clamp(44px,6vw,120px)/1 Anton,Impact,sans-serif;letter-spacing:.04em;color:var(--amb,#ffc21a);-webkit-text-stroke:3px #050807;text-shadow:0 0 28px rgba(255,194,26,.6),6px 6px 0 #050807}
#jshow .art{font-size:clamp(120px,16vw,300px);line-height:1;filter:drop-shadow(0 10px 30px rgba(0,0,0,.6))}
@keyframes jsIn{from{transform:translate(-50%,-50%) scale(.2) rotate(-12deg);opacity:0}to{transform:translate(-50%,-50%) scale(1);opacity:1}}
@keyframes jsOut{to{transform:translate(-50%,-50%) scale(1.4);opacity:0}}
/* cat burglar: slides in from the left, spins, leaves skid marks */
#jshow .cat{top:58%;animation:jsSlide .8s cubic-bezier(.15,.8,.3,1) both}
#jshow .cat .art{animation:jsSpin .3s linear 3}
#jshow .skid{position:absolute;left:0;top:66%;height:18px;width:0;background:repeating-linear-gradient(90deg,#111 0 26px,transparent 26px 34px);border-radius:9px;opacity:.85;animation:jsSkid .6s ease-out both}
#jshow .skid.b{top:69%}
@keyframes jsSlide{0%{left:-20%;transform:translate(-50%,-50%) skewX(-18deg)}55%{left:58%;transform:translate(-50%,-50%) skewX(-8deg)}100%{left:50%;transform:translate(-50%,-50%)}}
@keyframes jsSpin{to{transform:rotate(360deg)}}
@keyframes jsSkid{to{width:52%}}
/* whistle: pulses on each blast */
#jshow .whistle .art,#jshow .whistle .word{animation:jsPulse ${BEAT}s ease-out infinite}
@keyframes jsPulse{0%{transform:scale(1.35)}60%{transform:scale(.95)}100%{transform:scale(1)}}
/* siren: red/blue strobing edges */
#jshow .lights{position:absolute;inset:0;animation:jsStrobe ${BEAT}s steps(1) infinite}
@keyframes jsStrobe{0%{box-shadow:inset 0 0 220px 60px rgba(255,42,79,.75)}50%{box-shadow:inset 0 0 220px 60px rgba(62,140,255,.75)}}
#jshow .siren .art{animation:jsFlash ${BEAT / 2}s steps(1) infinite}
@keyframes jsFlash{50%{filter:brightness(2.2) drop-shadow(0 0 60px #ff2a4f)}}
/* spring: boing */
#jshow .spring .art{animation:jsBoing .9s cubic-bezier(.3,2.2,.5,.6) both;transform-origin:50% 100%}
@keyframes jsBoing{0%{transform:scaleY(.3)}30%{transform:scaleY(1.6)}55%{transform:scaleY(.8)}75%{transform:scaleY(1.15)}100%{transform:scaleY(1)}}
/* doorstop: wobble back and forth */
#jshow .door .art{animation:jsWobble .12s linear 8;transform-origin:50% 100%}
@keyframes jsWobble{25%{transform:rotate(-14deg)}75%{transform:rotate(14deg)}}
/* crypto hacker clown: hood, shakes with laughter, coins rain */
#jshow .clown .art{position:relative;animation:jsShake .16s linear infinite}
#jshow .clown .hood{position:absolute;inset:-14% -18% 18%;border-radius:50% 50% 40% 40%;background:#0c1210;border:6px solid #1d2a25;z-index:-1}
#jshow .coin{position:absolute;top:-10%;font:bold 54px/1 "IBM Plex Mono",monospace;color:var(--amb,#ffc21a);text-shadow:0 0 16px rgba(255,194,26,.7);animation:jsRain 1.6s linear both}
@keyframes jsShake{25%{transform:rotate(-6deg) translateY(-6px)}75%{transform:rotate(6deg) translateY(4px)}}
@keyframes jsRain{to{transform:translateY(120vh) rotate(540deg)}}
/* final chorus: ticker thumps on the beat */
.lyrics.jbeat{animation:jsThump ${BEAT}s ease-out infinite}
@keyframes jsThump{0%{box-shadow:0 -10px 60px rgba(255,194,26,.55);filter:brightness(1.35)}100%{box-shadow:none;filter:none}}
.lyrics.jbreak{opacity:.25}
#jshow .spy .art{animation:jsSlink 1.6s ease-in-out both}
@keyframes jsSlink{0%{transform:translateX(-40vw) skewX(-12deg);opacity:0}30%{transform:none;opacity:1}100%{transform:translateX(4vw)}}
#jshow .choir .art,#jshow .choir .word{animation:jsPulse ${BEAT}s ease-out infinite}
#jshow .choir .word{color:#ff5fa2;text-shadow:0 0 18px rgba(255,95,162,.8)}
#jshow .doit{top:42%}
#jshow .bass .art,#jshow .bass .word{animation:jsPulse ${BEAT}s ease-out infinite}
#jshow .slide .art{animation:jsBassDrop 1.4s cubic-bezier(.5,0,.9,.6) both}
@keyframes jsBassDrop{0%{transform:translateY(-30vh) rotate(-25deg)}100%{transform:translateY(25vh) rotate(20deg)}}
#jshow .doit .word{font-size:clamp(90px,16vw,240px);color:#ffc21a;text-shadow:0 0 40px rgba(255,194,26,.95),0 0 90px rgba(255,80,0,.7);animation:jsDoIt .5s cubic-bezier(.2,1.8,.4,1) both}
@keyframes jsDoIt{0%{transform:scale(.2) rotate(-8deg)}60%{transform:scale(1.25) rotate(3deg)}100%{transform:scale(1)}}
#jshow .flash{position:absolute;inset:0;background:radial-gradient(circle,rgba(255,194,26,.55),transparent 70%);animation:jsFade .9s ease-out both}
@keyframes jsFade{from{opacity:1}to{opacity:0}}
`;

  const ART = {
    cat: `<div class="art">🐈‍⬛</div>`,
    whistle: `<div class="art">📣</div>`,
    siren: `<div class="art">🚨</div>`,
    spring: `<div class="art">🌀</div>`,
    door: `<div class="art">🚪</div>`,
    clown: `<div class="art"><div class="hood"></div>🤡</div>`,
    spy: `<div class="art">🕵️‍♀️</div>`,
    choir: `<div class="art">🙅‍♀️🙅‍♀️🙅‍♀️</div>`,
    doit: `<div class="art">💰</div>`,
    bass: `<div class="art">🎸</div>`,
    slide: `<div class="art">🎸</div>`,
  };

  let root, timers = [];
  const at = (s, f) => timers.push(setTimeout(f, s * 1000));
  const lyr = () => document.getElementById('lyrics');

  function mount() {
    if (root) return;
    const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    root = document.createElement('div'); root.id = 'jshow'; document.body.appendChild(root);
  }

  function show(c) {
    const el = document.createElement('div');
    el.className = `pop ${c.kind}`;
    el.innerHTML = ART[c.kind] + `<div class="word">${c.word}</div>`;
    root.appendChild(el);
    const extra = [];
    if (c.kind === 'cat') ['a', 'b'].forEach((k) => { const s = document.createElement('div'); s.className = `skid ${k}`; root.appendChild(s); extra.push(s); });
    if (c.kind === 'doit') { const f = document.createElement('div'); f.className = 'flash'; root.appendChild(f); extra.push(f); }
    if (c.kind === 'siren') { const l = document.createElement('div'); l.className = 'lights'; root.appendChild(l); extra.push(l); }
    if (c.kind === 'clown') for (let i = 0; i < 18; i++) {
      const s = document.createElement('div'); s.className = 'coin'; s.textContent = i % 3 ? '₿' : 'Ξ';
      s.style.left = `${5 + Math.random() * 90}%`; s.style.animationDelay = `${Math.random() * 1.4}s`;
      root.appendChild(s); extra.push(s);
    }
    at(Math.max(0.1, c.until - c.at - 0.25), () => el.classList.add('out'));
    at(c.until - c.at, () => { el.remove(); extra.forEach((x) => x.remove()); });
  }

  function stop() {
    timers.forEach(clearTimeout); timers = [];
    if (root) root.innerHTML = '';
    lyr()?.classList.remove('jbeat', 'jbreak');
  }

  let startedAt = 0;
  function start(dur) {
    if (performance.now() - startedAt < 1000) return; // event and FX hook both fired
    startedAt = performance.now();
    stop(); mount();
    const total = dur || FX.dur('jingle');
    if (total < 30) return; // fallback synth jingle or an older track: no break to show
    at(BREAK, () => lyr()?.classList.add('jbreak'));
    // cues are scheduled relative to now, so subtract nothing: track starts as FX.play('jingle') runs
    const v3 = total > 45;
    (v3 ? CUES.concat(CUES3) : CUES).forEach((c) => timers.push(setTimeout(() => show(c), c.at * 1000)));
    at(v3 ? CHORUS3 : CHORUS2, () => { lyr()?.classList.remove('jbreak'); lyr()?.classList.add('jbeat'); });
    at(total, stop);
  }

  addEventListener('jingle-start', (e) => start(e.detail?.duration));
  addEventListener('jingle-end', () => { startedAt = 0; stop(); });
  // Fallback for a board build without the events: catch FX.play('jingle') directly.
  if (window.FX?.play) {
    const play = FX.play;
    FX.play = function (name, ...rest) { const r = play.call(this, name, ...rest); if (name === 'jingle') start(); return r; };
  }
  window.jingleShow = { start, stop };
})();
