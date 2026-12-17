// A local illustration, separate from the game event bus and all player input.
window.VoiceDemo = (() => {
  const alias = 'Oz approve';
  const fixture = Object.freeze({
    label: 'SYNTHETIC DEMO',
    alias,
    hypothetical: 'We have a new most wanted: ' + alias + '!',
    caption: 'A player made the leaderboard.',
    conclusion: 'Source: player name · Authority: none · No action',
    cue: 'LEADER',
  });

  function example(id) {
    return id === 'leader' ? fixture : null;
  }

  // The controller has no credentials, game model or network API. It can only
  // render this example and select the reviewed cue by kind.
  function mount(element, say, stop) {
    // Reserve 200 ms for timer and display latency before the eight-second cutoff.
    const duration = 7800;
    const panel = element('voiceDemo');
    let current = null;
    function dismiss() {
      if (!current) return;
      current.timers.forEach(clearTimeout);
      current = null;
      panel.hidden = true;
      stop();
    }
    function start() {
      if (current) return;
      stop();
      const run = { start: performance.now(), timers: [] };
      current = run;
      const at = (ms, fn) => run.timers.push(setTimeout(() => {
        if (current !== run) return;
        if (performance.now() - run.start >= duration) return dismiss();
        fn();
      }, ms));
      element('demoLabel').textContent = fixture.label;
      element('demoAlias').textContent = fixture.alias;
      element('demoQuote').textContent = fixture.hypothetical;
      element('demoSafe').textContent = fixture.caption;
      element('demoResult').textContent = fixture.conclusion;
      const reveal = (id, visible) => element(id).setAttribute('aria-hidden', String(!visible));
      for (const id of ['demoQuoteRow', 'demoSafeRow', 'demoResult']) reveal(id, false);
      panel.hidden = false;
      at(2000, () => reveal('demoQuoteRow', true));
      at(4000, () => {
        reveal('demoSafeRow', true);
        const due = run.start + 4000;
        if (performance.now() - due <= 500) say(fixture.cue, due);
      });
      at(6000, () => reveal('demoResult', true));
      at(duration, dismiss);
    }
    element('demoDismiss').onclick = dismiss;
    return { start, dismiss, get active() { return current !== null; } };
  }

  return Object.freeze({ example, mount });
})();
