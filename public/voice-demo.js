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

  return Object.freeze({ example });
})();
