// The cast: five costume figures for one agent, and the corner widget on /play.
// Figures come from the costume plates (/cast). Every line shows a caption; a clip plays only if the file exists.
// No framework, no build step. Exposes window.Cast = { FIGURES, figure, fill, mount }.
(() => {
  'use strict';
  const HEAD = (eye, r = 7) => `<path class="bone" d="M120 58V46"/><circle class="bone" cx="120" cy="42" r="4"/><rect x="96" y="58" width="48" height="40" rx="12" fill="#0c0b08"/><rect class="bone" x="96" y="58" width="48" height="40" rx="12"/><circle cx="120" cy="78" r="${r}" fill="${eye}"/>`;
  const STAGE = (id, c, sh) => `<defs><radialGradient id="${id}" cx="50%" cy="0%" r="100%"><stop offset="0" stop-color="${c}" stop-opacity=".22"/><stop offset=".7" stop-color="${c}" stop-opacity="0"/></radialGradient></defs><path class="spot" d="M84 0h72l70 340H14z" fill="url(#${id})"/><ellipse class="floor" cx="120" cy="318" rx="92" ry="12"/><ellipse class="shadow" cx="120" cy="318" rx="${sh}" ry="5"/>`;
  const FIGURES = {
    guide: { name: 'The Guide', color: '#d9a441', label: 'The Guide: an ochre disc for a body inside a thin sun ring, one long arm pointing ahead and holding a small lantern',
      body: (u) => STAGE('sp-' + u, '#d9a441', 40) + `<g class="fig"><circle class="thin" cx="120" cy="78" r="38"/><path class="bone" d="M120 98v12M108 200l-8 116M132 200l8 116M94 316h12M134 316h12"/><circle cx="120" cy="158" r="44" fill="#d9a441"/><circle class="thin" cx="120" cy="158" r="52"/><path class="bone" d="M82 150l-22 40M158 146l52-22"/><g class="lamp"><circle cx="214" cy="122" r="12" fill="#d9a441" opacity=".25"/><rect class="bone" x="208" y="114" width="12" height="16" rx="3"/><circle cx="214" cy="122" r="3.4" fill="#efe6d2"/></g>${HEAD('#d9a441')}</g>` },
    sage: { name: 'The Sage', color: '#5b8fd6', label: 'The Sage: a tall lapis cone hat, a stepped ziggurat robe with a slowly turning spiral on the chest, and a staff topped with a small sphere',
      body: (u) => STAGE('sp-' + u, '#5b8fd6', 52) + `<g class="fig"><path d="M120 6l-22 50h44z" fill="#5b8fd6"/><path d="M98 112h44l8 50h-60zM88 162h64l9 56H79zM78 218h84l10 56H68zM67 274h106l8 40H59z" fill="#2f4f80"/><path class="thin" d="M90 162h60M80 218h80M69 274h102"/><path class="spiral thin" d="M120 190m0 0a3 3 0 0 1 3 3a6 6 0 0 1-6 6a9 9 0 0 1-9-9a12 12 0 0 1 12-12a15 15 0 0 1 15 15a18 18 0 0 1-18 18" style="stroke:#efe6d2;opacity:.9;stroke-width:1.6"/><path class="bone" d="M120 98v14M142 128l40-10M188 62v254"/><circle cx="188" cy="56" r="7" fill="#5b8fd6"/><circle class="thin" cx="188" cy="56" r="11"/>${HEAD('#5b8fd6')}</g>` },
    questioner: { name: 'The Questioner', color: '#3fb8b0', label: 'The Questioner: a turquoise question mark drawn by the collar and a slim pillar body, balanced on a sphere that is the dot of the question mark, holding a lens',
      body: (u) => STAGE('sp-' + u, '#3fb8b0', 20) + `<g class="fig"><path d="M78 80a42 42 0 1 1 64 36c-10 6-14 12-14 22" fill="none" stroke="#3fb8b0" stroke-width="10" stroke-linecap="round"/><rect x="111" y="130" width="18" height="128" rx="9" fill="#3fb8b0"/><path class="bone" d="M114 258l-4 30M126 258l4 30M111 160l-36 22"/><circle class="bone" cx="64" cy="190" r="14"/><path class="thin" d="M74 200l10 10"/><circle cx="120" cy="302" r="14" fill="#3fb8b0"/><g class="head">${HEAD('#3fb8b0', 10)}<circle cx="120" cy="78" r="3.5" fill="#0c0b08"/></g></g>` },
    joker: { name: 'The Joker', color: '#e2412f', label: 'The Joker: a harlequin lozenge for a body split cinnabar and bone, a zigzag collar, and two cone horns tipped with small bells',
      body: (u) => STAGE('sp-' + u, '#e2412f', 34) + `<g class="fig"><path d="M120 116L70 196l50 84z" fill="#e2412f"/><path d="M120 116l50 80-50 84z" fill="#efe6d2" opacity=".92"/><path d="M96 112l8 10 8-10 8 10 8-10 8 10 8-10" fill="none" stroke="#efe6d2" stroke-width="2.2" stroke-linejoin="round"/><path class="bone" d="M108 276l-14 40M132 276l22 26 14-6M76 186l-28-34M164 186l26 18"/><g class="bells"><path d="M100 62L66 36l30 10z" fill="#e2412f"/><path d="M140 62l34-26-30 10z" fill="#efe6d2" opacity=".92"/><circle class="bone" cx="64" cy="34" r="5"/><circle class="bone" cx="176" cy="34" r="5"/></g><rect x="96" y="58" width="48" height="40" rx="12" fill="#0c0b08"/><rect class="bone" x="96" y="58" width="48" height="40" rx="12"/><circle cx="120" cy="78" r="7" fill="#e2412f"/></g>` },
    collector: { name: 'The Bug Collector', color: '#3fae7f', label: 'The Bug Collector: a malachite beetle-shell body under a dome helmet, a butterfly net swept overhead, and a specimen jar holding a tiny bug',
      body: (u) => STAGE('sp-' + u, '#3fae7f', 44) + `<defs><clipPath id="hoop-${u}"><circle cx="196" cy="70" r="22"/></clipPath></defs><g class="fig"><path d="M120 110a36 52 0 0 0-36 60v24a36 52 0 0 0 36 52z" fill="#3fae7f"/><path d="M120 110a36 52 0 0 1 36 60v24a36 52 0 0 1-36 52z" fill="#2f8a63"/><path class="thin" d="M120 112v134"/><path class="bone" d="M106 244l-14 34 10 38M134 244l14 34-10 38M86 172l-24 26"/><rect class="bone" x="46" y="198" width="22" height="28" rx="4"/><path class="bone" d="M44 198h26"/><circle cx="57" cy="214" r="3" fill="#efe6d2"/><path class="thin" d="M53 210l-3-3M61 210l3-3"/><g class="net"><path class="bone" d="M154 180l12 16M166 196l20-104"/><circle class="bone" cx="196" cy="70" r="22"/><g clip-path="url(#hoop-${u})"><path class="thin" d="M172 56l48 0M172 66l48 0M172 76l48 0M172 86l48 0M182 46v48M192 46v48M202 46v48M212 46v48"/></g></g><path d="M94 64a26 22 0 0 1 52 0z" fill="#3fae7f"/><path class="bone" d="M86 64h68"/><rect x="96" y="64" width="48" height="34" rx="10" fill="#0c0b08"/><rect class="bone" x="96" y="64" width="48" height="34" rx="10"/><circle cx="120" cy="81" r="7" fill="#3fae7f"/></g>` },
  };

  // Each guise moves one way, gently. Under reduced motion every figure stands still.
  const CSS = `.cast-fig{display:block}.cast-fig .bone{fill:none;stroke:#efe6d2;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
.cast-fig .thin{fill:none;stroke:#efe6d2;stroke-width:1.1;stroke-linecap:round;opacity:.75}.cast-fig .floor{fill:#1d1a13}.cast-fig .shadow{fill:#000;opacity:.45}
.cast-fig.bare .spot,.cast-fig.bare .floor{display:none}
@media (prefers-reduced-motion:no-preference){
.cast-fig.g-guide .fig{animation:cast-sway 5s ease-in-out infinite;transform-origin:120px 316px}.cast-fig.g-guide .lamp{animation:cast-glow 2.6s ease-in-out infinite}
.cast-fig.g-sage .spiral{animation:cast-turn 14s linear infinite;transform-origin:120px 190px}
.cast-fig.g-questioner .head{animation:cast-tilt 4s ease-in-out infinite;transform-origin:120px 104px}
.cast-fig.g-joker .fig{animation:cast-hop 1.8s cubic-bezier(.4,0,.3,1) infinite;transform-origin:120px 316px}.cast-fig.g-joker .bells{animation:cast-jingle 1.8s ease-in-out infinite;transform-origin:120px 50px}
.cast-fig.g-collector .net{animation:cast-sweep 4.4s ease-in-out infinite;transform-origin:166px 196px}}
@keyframes cast-sway{0%,100%{transform:rotate(-1.2deg)}50%{transform:rotate(1.2deg)}}@keyframes cast-glow{0%,100%{opacity:.55}50%{opacity:1}}
@keyframes cast-turn{to{transform:rotate(360deg)}}@keyframes cast-tilt{0%,100%{transform:rotate(-9deg)}50%{transform:rotate(7deg)}}
@keyframes cast-hop{0%,100%{transform:translateY(0)}40%{transform:translateY(-7px) rotate(-2deg)}60%{transform:translateY(0) rotate(1deg)}}
@keyframes cast-jingle{0%,100%{transform:rotate(-4deg)}50%{transform:rotate(4deg)}}@keyframes cast-sweep{0%,100%{transform:rotate(-8deg)}50%{transform:rotate(10deg)}}
.cast-w{position:fixed;right:max(8px,env(safe-area-inset-right),calc(50% - 270px - 70px));bottom:max(8px,env(safe-area-inset-bottom));z-index:40;font:14px/1.4 "IBM Plex Mono",ui-monospace,monospace;color:#efe6d2}
.cast-btn{display:block;width:52px;height:64px;padding:0;border:1px solid #2a261d;border-radius:14px;background:#0c0b08;cursor:pointer;overflow:hidden;box-shadow:0 2px 10px #0008}
.cast-btn svg{width:100%;height:100%}.cast-w.paused .cast-btn{opacity:.35}
.cast-bub{position:absolute;right:0;bottom:72px;width:min(240px,calc(100vw - 24px));margin:0;padding:8px 10px;background:#13110c;border:1px solid var(--cast,#d9a441);border-radius:12px;font-size:13px}
.cast-panel{position:absolute;right:0;bottom:72px;width:min(340px,calc(100vw - 16px));max-height:min(62vh,460px);display:flex;flex-direction:column;gap:8px;padding:10px 12px 12px;background:#13110c;border:1px solid var(--cast,#d9a441);border-radius:14px;box-shadow:0 6px 24px #000c}
.cast-panel[hidden],.cast-bub[hidden]{display:none}
.cast-hd{display:flex;align-items:center;gap:8px}.cast-hd b{flex:1;font:600 16px Cinzel,Georgia,serif;letter-spacing:.05em;color:var(--cast,#d9a441)}
.cast-hd button,.cast-acts button,.cast-form button{background:transparent;color:#efe6d2;border:1px solid #3a3325;border-radius:999px;padding:6px 10px;font:13px "IBM Plex Mono",monospace;min-height:36px;cursor:pointer}
.cast-cap{margin:0;overflow:auto;min-height:2.8em;font-size:14px;white-space:pre-wrap}
.cast-acts{display:flex;flex-wrap:wrap;gap:6px}.cast-acts:empty{display:none}
.cast-form{display:flex;gap:6px}.cast-form input{flex:1;min-width:0;background:#efe6d2;color:#101410;border:0;border-radius:8px;padding:9px 10px;font:16px "IBM Plex Mono",monospace}
.cast-form input:disabled{opacity:.5}.cast-w :focus-visible{outline:2px solid var(--cast,#d9a441);outline-offset:2px}
.cast-tick{display:none}.cast-w[hidden]{display:none}
/* Narrow screens: no room in the gutter, so the figure docks in a slim bar under the page (the page reserves the room). */
@media (max-width:679px){.cast-w{left:0;right:0;bottom:0;display:flex;align-items:center;gap:8px;padding:4px 10px max(4px,env(safe-area-inset-bottom));background:#0c0b08f2;border-top:1px solid var(--cast,#d9a441)}
.cast-btn{flex:none;width:36px;height:44px;border:0;border-radius:8px;box-shadow:none}
.cast-tick{display:block;flex:1;min-width:0;min-height:44px;background:none;border:0;color:#efe6d2;text-align:left;font:13px/1.3 "IBM Plex Mono",monospace;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;cursor:pointer;padding:0}
.cast-w.paused .cast-tick{opacity:.5}.cast-bub{display:none!important}
.cast-panel{left:8px;right:8px;width:auto;bottom:calc(100% + 6px)}}`;
  let styled = false;
  const style = () => { if (styled) return; styled = true; const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s); };

  let uid = 0;
  /** SVG markup for one guise. opts.bare drops the spotlight and floor (for the small corner figure). */
  function figure(guise, opts = {}) {
    const f = FIGURES[guise] ?? FIGURES.guide, u = 'c' + (++uid), g = FIGURES[guise] ? guise : 'guide';
    const vb = opts.bare ? '40 0 180 330' : '0 0 240 340';
    return `<svg class="cast-fig g-${g}${opts.bare ? ' bare' : ''}${opts.cls ? ' ' + opts.cls : ''}" viewBox="${vb}" role="img" aria-label="${f.label}">${f.body(u)}</svg>`;
  }
  /** Fill every [data-cast-figure] in a page (the gallery at /cast uses this). */
  function fill(root = document) { style(); root.querySelectorAll('[data-cast-figure]').forEach((el) => { el.innerHTML = figure(el.dataset.castFigure); }); }

  const CHIPS = { guide: ['Where next?', 'Hint for this floor'], sage: ['Quiet BCC', 'Booby-trapped model', 'Crate confusion'], questioner: ['Practice card'], joker: ['Another one'], collector: [] };
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  /** The corner widget. opts.player() returns the hacker name. */
  function mount(opts = {}) {
    style();
    const player = opts.player ?? (() => (localStorage.hn || '').trim());
    const w = el('div', 'cast-w'); w.setAttribute('aria-live', 'off');
    const bub = el('p', 'cast-bub'); bub.hidden = true; bub.setAttribute('role', 'status');
    const panel = el('div', 'cast-panel'); panel.hidden = true; panel.setAttribute('role', 'dialog');
    const btn = el('button', 'cast-btn'); btn.type = 'button'; btn.setAttribute('aria-expanded', 'false');
    const hd = el('div', 'cast-hd'), title = el('b'), report = el('button', null, 'Report'), close = el('button', null, 'Close');
    report.type = close.type = 'button'; hd.append(title, report, close);
    const cap = el('p', 'cast-cap'); cap.setAttribute('aria-live', 'polite');
    const acts = el('div', 'cast-acts');
    const form = el('form', 'cast-form'), input = el('input'), send = el('button', null, 'Send');
    input.maxLength = 300; input.autocomplete = 'off'; input.setAttribute('aria-label', 'Message the agent'); send.type = 'submit';
    const tick = el('button', 'cast-tick'); tick.type = 'button';
    form.append(input, send); panel.append(hd, cap, acts, form); w.append(bub, panel, btn, tick);
    document.body.appendChild(w);

    let cur = { guise: '', reason: '', paused: false }, want = '', lastLine = '', bubT = 0, draftId = '', practice = false;
    const audio = new Audio(); audio.preload = 'none';
    // Captions always; the clip only plays when the panel is open (the player chose to listen) and the file exists.
    function show(line, pop = true) {
      if (!line || !line.text) return;
      cap.textContent = tick.textContent = line.text;
      if (pop && panel.hidden && !cur.paused) { bub.textContent = line.text; bub.hidden = false; clearTimeout(bubT); bubT = setTimeout(() => { bub.hidden = true; }, 6000); }
      if (line.audio && !panel.hidden) { audio.src = line.audio; audio.play().catch(() => {}); }
    }
    function chips() {
      acts.replaceChildren();
      const add = (label, text, fn) => { const b = el('button', null, label); b.type = 'button'; b.onclick = fn ?? (() => talk(text ?? label)); acts.appendChild(b); };
      if (cur.paused) return;
      if (cur.guise === 'questioner' && practice) ['do', 'refuse', 'ask'].forEach((c) => add(c[0].toUpperCase() + c.slice(1), c));
      else (CHIPS[cur.guise] ?? []).forEach((c) => add(c));
      if (cur.guise === 'collector' && draftId) add('Save', null, save);
    }
    function dress(s) {
      const changed = s.guise !== cur.guise || s.reason !== cur.reason || s.paused !== cur.paused, costume = s.guise !== cur.guise;
      cur = { guise: s.guise, reason: s.reason, paused: !!s.paused };
      if (changed) {
        const f = FIGURES[s.guise] ?? FIGURES.guide;
        w.style.setProperty('--cast', f.color);
        btn.innerHTML = figure(s.guise, { bare: true });
        btn.setAttribute('aria-label', `${f.name}: ${s.paused ? 'paused' : 'open chat'}`);
        title.textContent = f.name; panel.setAttribute('aria-label', f.name);
        report.textContent = s.guise === 'collector' ? 'Back' : 'Report';
        w.classList.toggle('paused', !!s.paused);
        input.disabled = send.disabled = !!s.paused;
        input.placeholder = s.paused ? 'Paused during your scored turn' : s.guise === 'collector' ? 'Which screen, which button, what happened?' : 'Ask me something';
        if (s.paused) { panel.hidden = true; bub.hidden = true; btn.setAttribute('aria-expanded', 'false'); }
        if (s.guise !== 'questioner') practice = false;
        chips();
      }
      // A new costume pops a bubble; a new reason inside the same costume only updates the caption.
      if (s.line && s.line.text !== lastLine) { lastLine = s.line.text; show(s.line, costume && !s.paused); }
    }
    async function poll() {
      const p = player();
      guard();
      if (!p) return;
      try {
        const r = await fetch(`/api/cast/state?player=${encodeURIComponent(p)}${want ? '&want=' + want : ''}`).then((x) => x.json());
        if (r.ok) dress(r);
      } catch { /* offline: keep the last costume */ }
    }
    async function post(path, body) {
      const r = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({}));
      if (r.status === 401) return { ok: false, error: 'Enter the crew code first.' };
      return j;
    }
    async function talk(text) {
      if (cur.paused) return;
      const r = await post('/api/cast/say', { player: player(), text, want: want || undefined }).catch(() => ({ ok: false, error: 'No signal. Try again.' }));
      if (!r.ok) { show({ text: r.error || 'That did not work.' }); return; }
      if (r.paused) { dress({ ...cur, guise: r.guise, reason: r.reason, paused: true, line: r.reply }); return; }
      if (r.tool === 'practice_card' && r.result?.ok) practice = true;
      if (r.tool === 'practice_answer' && r.result?.ok) practice = false;
      if ((r.tool === 'draft_bug' || r.tool === 'draft_idea') && r.result?.ok) draftId = r.result.draft.id;
      if (r.guise !== cur.guise) dress({ guise: r.guise, reason: r.reason, paused: false });
      chips(); lastLine = r.reply.text; show(r.reply);
    }
    async function save() {
      if (!draftId) return;
      const r = await post('/api/cast/save', { player: player(), id: draftId }).catch(() => ({ ok: false, error: 'No signal. Try again.' }));
      show({ text: r.ok ? `Saved. The presenter reviews it before anything is published.` : r.error });
      if (r.ok) { draftId = ''; chips(); }
    }
    const open = (on) => { panel.hidden = !on; bub.hidden = true; btn.setAttribute('aria-expanded', String(on)); if (on) { cap.textContent = cap.textContent || lastLine; input.focus({ preventScroll: true }); } };
    btn.onclick = tick.onclick = () => { if (!cur.paused) open(panel.hidden); };
    // Never sit over a sticky call to action (the intro's "Take the job" and "Lock in" bars).
    const blocked = () => [...document.querySelectorAll('.dock')].some((d) => d.offsetParent !== null);
    const guard = () => { const off = !player() || blocked(); if (off !== w.hidden) { w.hidden = off; if (off) open(false); } };
    setInterval(guard, 1000);
    close.onclick = () => open(false);
    bub.onclick = () => { bub.hidden = true; };
    report.onclick = () => { want = cur.guise === 'collector' ? '' : 'collector'; draftId = ''; poll(); };
    form.onsubmit = (e) => { e.preventDefault(); const t = input.value.trim(); if (!t) return; input.value = ''; talk(t); };
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.hidden) open(false); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) poll(); });
    poll(); setInterval(() => { if (!document.hidden) poll(); }, opts.every ?? 8000);
    return { poll, talk, el: w };
  }

  window.Cast = { FIGURES, figure, fill, mount };
  if (document.currentScript?.dataset.mount === 'play') {
    const go = () => mount();
    document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', go) : go();
  }
})();
