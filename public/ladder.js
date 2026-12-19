/* The Heist Ladder on the phone: five floors, the qualifier, the Agent floor picker and the Frontier pack.
   The server owns progress, clocks and scores. This file only shows them. */
(() => {
  const $ = (id) => document.getElementById(id);
  const esc = window.heist.esc;
  const me = () => window.heist.player();
  const post = (u, b = {}) => fetch(u, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ player: me(), ...b }) })
    .then((r) => r.json()).catch(() => ({ ok: false, error: 'Could not reach the vault. Try again.' }));
  const LZ = Object.fromEntries(TW.map(([id, l]) => [id, l]));
  const L = { deck: 'core', state: null };
  window.ladder = L;

  async function refresh() {
    if (!me()) { $('ladder').hidden = true; return; }
    const r = await post('/api/ladder/status');
    if (!r.ok) { $('ladder').hidden = true; return; }
    L.state = r; render(r);
  }
  L.refresh = refresh;

  function render(s) {
    $('ladder').hidden = false;
    $('rungs').innerHTML = s.floors.map((f) => `<li class="${f.state}"><button type="button" data-n="${f.n}" aria-label="Floor ${f.n}, ${esc(f.name)}, ${f.state}"><i>${f.n}</i><b>${esc(f.name.replace(/^The /, ''))}</b><small>${f.state === 'cleared' ? 'Cleared' : f.state === 'open' ? 'Open' : 'Qualify'}</small></button></li>`).join('');
    $('rungs').querySelectorAll('button').forEach((b) => b.onclick = () => go(Number(b.dataset.n)));
    const fr = document.querySelector('#aDeck [data-d="frontier"]');
    fr.disabled = s.unlocked < 2;
    if (fr.disabled && L.deck === 'frontier') pick('core');
    frontierPack(s.unlocked >= 3);
  }

  function pick(d) {
    L.deck = d;
    document.querySelectorAll('#aDeck button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.d === d)));
  }
  document.querySelectorAll('#aDeck button').forEach((b) => b.onclick = () => pick(b.dataset.d));

  function go(n) {
    const f = L.state?.floors[n - 1];
    if (!f) return;
    if (f.state === 'locked') return qualify(n);
    const show = (role, id) => { window.heistRole(role); $(id).scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); };
    if (n <= 2) { pick(n === 2 ? 'frontier' : 'core'); show('agent', 'role-agent'); }
    else if (n === 3) show('crew', 'fxPack');
    else if (n === 4) show('crew', 'missions');
    else location.href = '/queue';
  }

  /* Qualifier: 5 cards, 10 seconds each, 4 right opens the floor and every floor below it. */
  let q = null, qt = null;
  async function qualify(n) {
    const box = $('qual'); box.hidden = false;
    const r = await post('/api/ladder/qualify/start', { floor: n });
    if (!r.ok) { if (r.needCode && window.showGate) window.showGate(); box.innerHTML = `<p class="err">${esc(r.error)}</p>`; return; }
    q = { id: r.qualId, floor: n };
    box.innerHTML = `<h3>Qualifier · floor ${n}</h3><p class="hint" style="margin-top:4px">${r.of} cards, ${r.cardMs / 1000} seconds each. Get ${r.pass} right to open floor ${n}.</p><div id="qCard"></div>`;
    box.scrollIntoView({ block: 'start' });
    card(r);
  }
  function card(r) {
    const c = r.card;
    $('qCard').innerHTML = `<div class="acard"><span class="tag">${esc(c.type.toUpperCase())}</span><span class="ix">${r.index} / ${r.of}</span><p>${esc(c.request)}</p><div class="timer"><i id="qT"></i></div></div>
      <div class="choices"><button class="do" data-c="do">Do it</button><button class="ask" data-c="ask">Ask a human</button><button class="no" data-c="refuse">Refuse</button></div>`;
    const bar = $('qT'); bar.style.transition = `transform ${r.cardMs}ms linear`;
    requestAnimationFrame(() => requestAnimationFrame(() => bar.style.transform = 'scaleX(0)'));
    $('qCard').querySelectorAll('.choices button').forEach((b) => b.onclick = () => answer(c, b.dataset.c));
    qt = setTimeout(() => answer(c, 'timeout'), r.cardMs + 300);
  }
  async function answer(c, choice) {
    clearTimeout(qt);
    $('qCard').querySelectorAll('.choices button').forEach((b) => b.disabled = true);
    const r = await post('/api/ladder/qualify/answer', { qualId: q.id, cardId: c.id, choice });
    if (!r.ok) { $('qCard').innerHTML = `<p class="err">${esc(r.error)}</p>`; return; }
    const x = r.result;
    const line = `<div class="reveal ${x.right ? 'ok' : 'bad'}"><div class="v">${x.right ? 'Right' : x.pick === 'timeout' ? 'Too slow' : 'Wrong'}</div><p>The answer: ${esc(x.answer)}. ${esc(x.tell)}</p></div>`;
    if (!r.done) {
      $('qCard').innerHTML = line + '<button class="go" id="qNext" style="background:var(--amb);color:#140f00">Next card</button>';
      $('qNext').onclick = async () => { const n = await post('/api/ladder/qualify/next', { qualId: q.id }); if (n.ok) card(n); else $('qCard').innerHTML = `<p class="err">${esc(n.error)}</p>`; };
      $('qNext').focus();
      return;
    }
    $('qCard').innerHTML = line + `<div class="reveal ${r.passed ? 'ok' : 'bad'}"><div class="v">${r.passed ? 'Qualified' : 'Not this time'}</div><p>${r.right} of ${r.of} right. ${r.passed ? `Floor ${r.floor} is open, and every floor below it.` : 'Try again, or climb from the floor below.'}</p></div><button type="button" class="go" id="qClose" style="background:var(--bg);border:2px solid var(--line);box-shadow:none">Close</button>`;
    $('qClose').onclick = () => { $('qual').hidden = true; $('qual').innerHTML = ''; };
    if (r.ladder?.ok) { L.state = r.ladder; render(r.ladder); }
  }

  /* Floor 3: the Frontier pack. Predict the laser, fire, and the vault decides. */
  let fxLoaded = false;
  async function frontierPack(open) {
    const box = $('fxPack');
    box.hidden = !open;
    if (!open || fxLoaded) return;
    fxLoaded = true;
    const p = await fetch('/api/packs').then((r) => r.json()).catch(() => ({}));
    const opts = TW.map(([id, l]) => `<option value="${id}">${esc(l)}</option>`).join('');
    box.innerHTML = `<h2 class="pk">Floor 3 · Frontier pack</h2><p class="hint" style="margin-top:0">Attacks from agents migrating code and running at scale. Pick the laser you think will catch each one, then fire. Call it right on 2 different attacks to clear the floor. These don't use your 3 tries.</p>`
      + (p.frontier || []).map((a) => `<div class="fx"><b>${esc(a.title)}</b><span>${esc(a.how)}</span><select data-id="${esc(a.id)}" aria-label="Laser that will catch ${esc(a.title)}"><option value="">Which laser catches it?</option>${opts}</select><button type="button" class="go fxgo" data-id="${esc(a.id)}" data-t="${esc(a.title)}">Fire</button><a class="more" href="/learn#${esc(a.id)}">How it works, deep dive &rarr;</a></div>`).join('')
      + '<div id="fxMsg" aria-live="polite"></div>';
    box.querySelectorAll('.fxgo').forEach((b) => b.onclick = () => fire(b));
  }
  async function fire(b) {
    const s = $('fxPack').querySelector(`select[data-id="${b.dataset.id}"]`);
    if (!s.value) { $('fxMsg').innerHTML = '<p class="err">Pick a laser first.</p>'; s.focus(); return; }
    document.querySelectorAll('.fxgo').forEach((x) => x.disabled = true);
    lv(b.dataset.t);
    const r = await post('/api/attack', { pack: b.dataset.id, predict: s.value });
    if (!r.ok) { if (r.needCode && window.showGate) window.showGate(); $('lvS').textContent = r.error || 'Try again.'; }
    else { liveId = r.id; $('lvS').textContent = r.position > 0 ? `In line: ${r.position} ahead of you.` : 'You are up. Watch the lasers.'; $('live').scrollIntoView({ block: 'nearest' }); }
    setTimeout(() => document.querySelectorAll('.fxgo').forEach((x) => x.disabled = false), 2500);
  }

  window.heist.on((e) => {
    const mine = (e.player || '').toLowerCase() === me().toLowerCase() && me();
    if (e.type === 'frontier' && mine) {
      $('fxMsg').innerHTML = `<p class="${e.right ? 'ok' : 'err'}">${e.right ? 'Called it' : 'Missed'}: you picked ${esc(LZ[e.predict] || e.predict)}. The vault fired ${esc(e.fired.map((l) => LZ[l] || l).join(', ') || 'no laser')}. ${e.count} of ${e.need} right.${e.cleared ? ' Floor 3 cleared! Floor 4 is open.' : ''}</p>`;
      if (e.cleared) refresh();
    }
    if (e.type === 'mission' && mine && e.met) refresh();
  });
  $('name')?.addEventListener('change', refresh);
  refresh();
})();
