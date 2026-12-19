(() => {
  const root = document.getElementById('missions');
  if (!root) return;

  // Keep selectors local. In particular, the pack loader binds every .atk on the page.
  const style = document.createElement('style');
  style.textContent = `
    #missions { margin:18px 0; overflow-wrap:anywhere; scroll-margin-top:8px }
    #missions h2 { margin:0; display:flex; align-items:center; justify-content:space-between; gap:8px }
    #missions h2 small, #missions .file { font:12px "IBM Plex Mono",monospace; color:var(--amb); letter-spacing:.05em }
    #missions button { cursor:pointer; min-height:44px; font:inherit }
    #missions button:focus-visible,#missions summary:focus-visible { outline:3px solid var(--cy); outline-offset:2px }
    #missions .case { display:block; width:100%; text-align:left; background:var(--panel); color:var(--ink);
      border:1px solid var(--line); border-left:4px solid var(--cy); padding:11px 12px; margin-top:7px; font-size:14px }
    #missions .case b,#missions h3 { display:block; font:21px/1.15 Anton,Impact,sans-serif; color:var(--cy);
      text-transform:uppercase; letter-spacing:.03em; margin:0 0 5px }
    #missions .case small { float:right; margin-left:6px; color:var(--amb); font-size:13px }
    #missions .case:active { border-color:var(--cy) }
    #missions .sheet { background:var(--panel); padding:14px; border:1px solid var(--line); margin-top:8px }
    #missions h3 { font-size:26px; margin:5px 0 }
    #missions h4 { font:18px Anton,Impact,sans-serif; text-transform:uppercase; margin:14px 0 3px }
    #missions p { margin:4px 0 10px; font-size:14px }
    #missions .goal { border-left:3px solid var(--amb); padding-left:10px }
    #missions .go { font:23px Anton,Impact,sans-serif; margin:8px 0; min-height:50px }
    #missions .return { color:var(--cy); width:100%; background:transparent; border:1px dashed var(--line); margin-top:10px }
    #missions fieldset { padding:0; margin:12px 0; border:none; min-width:0 }
    #missions legend { font-size:13px; color:var(--mute) }
    #missions label { display:flex; gap:10px; align-items:center; padding:9px; min-height:46px; margin:5px 0;
      border:1px solid var(--line); color:var(--ink); cursor:pointer; text-transform:none; letter-spacing:0; font-size:14px }
    #missions label:has(:checked) { border-color:var(--em) }
    #missions input { width:18px; height:18px; margin:0; accent-color:var(--em) }
    #missions .result { font:23px Anton,Impact,sans-serif; color:var(--amb); margin-top:10px }
    #missions .win { color:var(--em) }
    #missions summary,#missions a { display:block; padding:11px 0; min-height:44px; color:var(--cy); cursor:pointer }
    #missions summary { display:list-item; color:var(--amb) }
    #missions details { border-top:1px dashed var(--line); font-size:14px }
    #missions .tw { grid-template-columns:16px minmax(0,1fr) auto; font-size:13px }
    #missions .tw .signal { grid-column:2/-1; color:var(--mute); font-size:12px }
  `;
  root.append(style);

  function el(tag, text, cls) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  }
  function button(text, cls, action) {
    const b = el('button', text, cls);
    b.type = 'button';
    b.onclick = action;
    return b;
  }

  const heading = el('h2', 'Missions');
  heading.append(el('small', '+50 per first win'));
  const view = el('div');
  view.tabIndex = -1;
  root.append(heading, view);
  let cards = [];
  let current = null;

  function show(...nodes) {
    view.replaceChildren(...nodes);
    view.focus({ preventScroll: true });
    root.scrollIntoView({ block: 'start' });
  }
  function list(focus = true) {
    current = null;
    const buttons = cards.map(m => {
      const b = button('', 'case', () => briefing(m));
      b.append(el('small', m.scenario ? 'Scenario' : String(m.year)), el('b', m.title), el('span', m.hook));
      return b;
    });
    if (focus) show(...buttons);
    else view.replaceChildren(...buttons);
  }
  function sheet(m, phase) {
    const panel = el('div', '', 'sheet');
    panel.append(el('div', [phase, m.scenario ? 'Scenario' : m.year, m.analogy && 'Analogy'].filter(Boolean).join(' · '), 'file'),
      el('h3', m.title));
    return panel;
  }
  const back = () => button('All missions', 'return', () => list());
  const choices = { ALARM: 'Blocked', CLEARED: 'Allowed as safe', CRACKED: 'Got in and spread' };

  function briefing(m, error) {
    current = null;
    const panel = sheet(m, 'Briefing');
    panel.append(el('p', m.brief), el('h4', 'Your job'), el('p', m.objective.text, 'goal'));
    let prediction;
    const run = button('Run the job', 'go', () => launch(m, prediction));
    if (m.objective.kind === 'predictOutcome') {
      run.disabled = true;
      const field = el('fieldset');
      field.append(el('legend', 'Choose a verdict'));
      for (const [value, text] of Object.entries(choices)) {
        const label = el('label');
        const radio = el('input');
        radio.type = 'radio';
        radio.name = 'mission-verdict';
        radio.value = value;
        radio.onchange = () => { prediction = value; run.disabled = false; };
        label.append(radio, el('span', value + ' · ' + text));
        field.append(label);
      }
      panel.append(field);
    }
    if (error) panel.append(el('p', error, 'err'));
    panel.append(el('p', 'Uses 1 try', 'hint'), run, back());
    show(panel);
  }

  async function launch(m, predict) {
    if (current) return;
    const panel = sheet(m, 'Live');
    const status = el('p', 'Sending your job…', 'hint');
    status.setAttribute('role', 'status');
    const checks = el('div');
    const stamp = el('div', '', 'result');
    panel.append(status, checks, stamp, el('p', 'Leaving this view won’t cancel your job.', 'hint'), back());
    const run = current = { m, status, checks, stamp, early: [] };
    show(panel);
    try {
      const extra = predict ? { mission: m.id, predict } : { mission: m.id };
      const id = await window.heist.fire(extra, m.title);
      if (current !== run) return; // Reset while the POST was in flight.
      if (!id) return briefing(m, 'No confirmation from the vault. Check your tries and the queue before retrying.');
      run.id = id;
      status.textContent = 'In line for the vault…';
      root.scrollIntoView({ block: 'start' });
      for (const e of run.early) receive(e);
      run.early = [];
    } catch (err) {
      if (current === run) briefing(m, err.message || 'Could not reach the vault.');
    }
  }

  function debrief(run, e) {
    current = null;
    const { m, checks, stamp } = run;
    const d = e.debrief;
    const panel = sheet(m, 'Debrief');
    const result = !e.met ? 'Objective missed' : e.bonus ? 'Mission complete · +' + e.bonus : 'Complete · bonus already earned';
    const banner = el('div', result, e.met ? 'result win' : 'result');
    banner.setAttribute('role', 'status');
    panel.append(banner, el('p', e.why));
    const log = el('details');
    log.append(el('summary', 'Vault checks · ' + (stamp.textContent || 'No stamp')), checks);
    const link = el('a');
    const url = new URL(d.source, location.href);
    if (m.scenario && d.source === '/story') {
      link.href = '/story';
      link.textContent = 'Explore the frontier in the story';
    } else if (url.protocol === 'https:') {
      link.href = url.href;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = 'Source · ' + url.hostname;
    }
    const notes = el('details');
    notes.append(el('summary', 'Expert notes'), el('p', d.expert));
    panel.append(log, el('h4', m.scenario ? 'What could happen' : 'What really happened'), el('p', d.happened), link,
      el('h4', 'What stops it'), el('p', d.stops), notes, back());
    show(panel);
  }

  function receive(e) {
    if (e.type === 'reset') return list(false);
    const run = current;
    if (!run || !e.attackId || !['inspect-start', 'check', 'stamp', 'mission'].includes(e.type)) return;
    // SSE can beat the POST response. Retain only a small window until we know our id.
    if (!run.id) {
      if (run.early.length === 64) run.early.shift();
      run.early.push(e);
      return;
    }
    if (e.attackId !== run.id) return;
    if (e.type === 'inspect-start') run.status.textContent = 'Lasers running…';
    if (e.type === 'check') {
      const c = e.check;
      const row = el('div', '', 'tw ' + c.status);
      row.append(el('i'), el('span', c.label), el('small', c.notApplicable ? 'N/A' : c.status.toUpperCase()));
      if (c.detail && (c.status === 'fail' || c.status === 'warn')) row.append(el('span', c.detail, 'signal'));
      run.checks.append(row);
    }
    if (e.type === 'stamp') {
      run.stamp.textContent = e.stamp;
      run.status.textContent = 'Checking your objective…';
    }
    if (e.type === 'mission' && e.missionId === run.m.id) debrief(run, e);
  }

  async function load() {
    view.replaceChildren(el('p', 'Loading missions…', 'hint'));
    try {
      const res = await fetch('/api/missions');
      if (!res.ok) throw new Error();
      const data = await res.json();
      cards = Array.isArray(data) ? data : data.missions;
      if (!Array.isArray(cards)) throw new Error();
      list(false);
    } catch {
      view.replaceChildren(button('Retry loading missions', 'return', load));
    }
  }
  window.heist.on(receive);
  load();
})();
