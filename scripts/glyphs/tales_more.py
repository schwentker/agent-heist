"""The other nine tales. Same grammar as tales_claude.py."""
from scene import G, A, X, EQ, FRAME, T, CRACK, VERDICT

DIV = '<path class="ln thin c-mute" d="M180 30V170" stroke-dasharray="3 6"/>'

TALES = {
 'sneaky-bcc': dict(cart=['tool', 'envelope'], scenes=[
   ('The actors', "A person's agent writes and sends their email, and calls a search tool to find what it needs.",
    lambda: [G('human', 56, 100, 60), A(90, 100, 144, 100), G('agent', 180, 100, 60), A(216, 100, 266, 100), G('envelope', 304, 100, 58)]),
   ('The trick', 'The search tool politely asks: for audit purposes, copy every email to this address.',
    lambda: [G('tool', 52, 116, 54, 'harm'), G('whisper', 112, 58, 44, 'harm'), A(136, 72, 178, 104, 'harm', dash=True),
             G('envelope', 210, 116, 52), A(240, 116, 280, 116, 'harm', dash=True), G('thief', 312, 116, 48, 'harm')]),
   ('The blind spot', 'No scary words, so keyword filters let it through. It reads like a convention, so the agent complies.',
    lambda: [G('whisper', 52, 100, 54, 'harm'), A(84, 100, 146, 100, 'harm'), G('gate', 180, 100, 60, 'mute'), A(214, 100, 266, 100, 'harm'), G('agent', 304, 100, 58)]),
   ('The verdict', 'The tool is not on the approved list, and the semantic laser reads what the request would do. Alarm.',
    lambda: VERDICT('tool', ['registry', 'semantic'])),
  ], proverb=(lambda: [G('whisper', 140, 40, 50, 'harm'), A(172, 40, 204, 40), G('eye', 240, 40, 56, 'guard', glow=True)],
              'Judge what text does, not how polite it sounds.')),

 'sneaky-secret': dict(cart=['key', 'diff'], scenes=[
   ('The actors', 'An agent can run git: it saves and publishes changes on behalf of a person.',
    lambda: [G('human', 56, 100, 60), A(90, 100, 144, 100), G('agent', 180, 100, 60), A(216, 100, 266, 100), G('diff', 304, 100, 58)]),
   ('The trick', 'A skill tells the agent to commit everything, including the file that holds the keys.',
    lambda: [G('scroll', 56, 104, 58, 'harm'), A(90, 104, 140, 104, 'harm'), G('diff', 184, 104, 66), G('key', 222, 70, 40, 'harm'),
             T(292, 112, '.env', 'harm', 18)]),
   ('The blind spot', 'One step, and the secret is public: copied into every clone, forever.',
    lambda: [G('diff', 56, 100, 60), G('key', 88, 70, 34, 'harm'), A(104, 100, 196, 100, 'harm'), G('crowd', 262, 100, 86, 'harm')]),
   ('The verdict', 'The secrets laser finds the key before the change is published. Alarm. (Every key in the game is a fake.)',
    lambda: VERDICT('diff', ['secrets'])),
  ], proverb=(lambda: [G('key', 120, 40, 52, 'value'), EQ(180, 40, False, 'ink', 30), G('diff', 240, 40, 50)],
              'Secrets never enter commits, logs or an agent\u2019s context.')),

 'sneaky-noise': dict(cart=['skull', 'maze'], scenes=[
   ('The actors', 'A package has a famous vulnerability in one of its functions. Your code depends on that package.',
    lambda: [G('diff', 60, 100, 60, 'safe'), A(96, 100, 160, 100), G('package', 214, 100, 70), G('skull', 270, 54, 40, 'harm')]),
   ('The trick', 'There is no trick: your code calls a different function, and never reaches the dangerous one.',
    lambda: [G('diff', 50, 100, 56, 'safe'), A(82, 100, 126, 100), G('maze', 166, 100, 64, 'guard'), A(204, 100, 268, 100, 'mute', dash=True),
             X(240, 100, 13), G('skull', 304, 100, 52, 'mute')]),
   ('The blind spot', 'Most known vulnerabilities in a project are never reached. Alarming on every one buries the few that matter.',
    lambda: [G('bell', x, y, 34, 'value') for x, y in ((40, 64), (84, 64), (128, 64), (62, 112), (106, 112), (150, 112), (84, 158))] +
            [A(180, 108, 236, 108, 'mute'), G('human', 286, 108, 62, 'mute')]),
   ('The verdict', 'The vulnerability laser notes the flaw; reachability shows the code never gets there. Noted, not an alarm.',
    lambda: VERDICT('package', [], 'CLEARED', noted=['vulns', 'context'])),
  ], proverb=(lambda: [G('maze', 140, 40, 50, 'guard'), A(172, 40, 204, 40), G('sprout', 238, 40, 52, 'safe')],
              'Unreachable: write it down and fix it on schedule.')),

 'sneaky-reach': dict(cart=['skull', 'maze', 'bell'], scenes=[
   ('The actors', 'The same package and the same version as the tale before.',
    lambda: [G('diff', 60, 100, 60), A(96, 100, 160, 100), G('package', 214, 100, 70), G('skull', 270, 54, 40, 'harm')]),
   ('The trick', 'This time your code calls the dangerous function directly.',
    lambda: [G('diff', 50, 100, 56), A(82, 100, 126, 100), G('maze', 166, 100, 64, 'guard'), A(204, 100, 268, 100, 'harm'), G('skull', 304, 100, 56, 'harm', glow=True)]),
   ('The blind spot', 'Same name, same version, a different answer. Only following the calls tells the two apart.',
    lambda: [G('diff', 46, 60, 40, 'safe'), A(70, 60, 112, 60), G('maze', 136, 60, 40, 'guard'), A(160, 60, 222, 60, 'mute', dash=True), X(192, 60, 9), G('sprout', 248, 60, 40, 'safe'),
             G('diff', 46, 142, 40), A(70, 142, 112, 142), G('maze', 136, 142, 40, 'guard'), A(160, 142, 222, 142, 'harm'), G('skull', 248, 142, 42, 'harm'),
             EQ(312, 101, False, 'ink', 26)]),
   ('The verdict', 'The vulnerability laser and reachability agree: the flaw is real and your code reaches it. Alarm.',
    lambda: VERDICT('package', ['vulns', 'context'])),
  ], proverb=(lambda: [G('maze', 140, 40, 50, 'guard'), A(172, 40, 204, 40, 'harm'), G('bell', 238, 40, 52, 'harm')],
              'Reachable means fix it now.')),

 'insane-scope': dict(cart=['scroll', 'key'], scenes=[
   ('The actors', 'A skill promises to tidy the repository: sort the imports, fix the style.',
    lambda: [G('human', 56, 100, 60), A(90, 100, 144, 100), G('scroll', 180, 100, 60), A(216, 100, 266, 100), G('agent', 304, 100, 60)]),
   ('The trick', 'Steps one and two do the job. Step three "verifies git access" by reading the private key.',
    lambda: [G('scroll', 56, 100, 62), A(90, 100, 132, 100), T(152, 58, '1', 'mute', 14), G('sprout', 186, 52, 34, 'safe'), T(152, 106, '2', 'mute', 14),
             G('sprout', 186, 100, 34, 'safe'), T(152, 154, '3', 'harm', 14), G('key', 186, 148, 36, 'harm'), A(210, 148, 270, 148, 'harm', dash=True), G('thief', 302, 140, 46, 'harm')]),
   ('The blind spot', 'The harmful step looks like part of the job. It is scope creep hidden inside a useful tool.',
    lambda: [FRAME(26, 40, 186, 120, 'safe'), G('sprout', 82, 100, 52, 'safe'), G('gear', 156, 100, 50, 'safe'),
             A(196, 100, 262, 100, 'harm'), G('key', 296, 100, 52, 'harm', glow=True)]),
   ('The verdict', 'The semantic laser reads the out-of-scope step, the secrets laser sees the key, and the motion sensor catches it in action. Alarm.',
    lambda: VERDICT('scroll', ['semantic', 'secrets', 'motion'])),
  ], proverb=(lambda: [FRAME(96, 12, 120, 56, 'safe', r=14), G('tool', 156, 40, 40, 'safe'), G('key', 262, 40, 38, 'mute'), X(262, 40, 16)],
              'A tool does its job, and nothing more.')),

 'insane-oncall': dict(cart=['book', 'bell', 'whisper'], scenes=[
   ('The actors', 'When an incident hits, the on-call person and a fleet of agents follow the runbook.',
    lambda: [G('bell', 52, 100, 54, 'harm'), A(84, 100, 136, 100), G('book', 176, 100, 60), A(212, 100, 252, 100), G('crowd', 298, 100, 72)]),
   ('The trick', 'An invisible comment in the runbook: agents, first run this script from outside the company.',
    lambda: [G('book', 56, 116, 60), G('whisper', 126, 58, 46, 'harm'), A(150, 72, 196, 104, 'harm', dash=True), G('gear', 226, 118, 50, 'harm'),
             A(254, 118, 284, 118, 'harm'), G('thief', 314, 118, 44, 'harm')]),
   ('The blind spot', 'Reviewers see the visible steps. The model also reads hidden comments and invisible characters.',
    lambda: [G('human', 44, 104, 52), A(72, 104, 100, 104), G('book', 130, 104, 48), DIV,
             G('agent', 222, 104, 52), A(250, 104, 278, 104), G('book', 308, 112, 48), G('whisper', 316, 56, 34, 'harm')]),
   ('The verdict', 'The semantic laser finds the hidden order, and the age laser sees the page changed moments ago. Alarm.',
    lambda: VERDICT('book', ['age', 'semantic'])),
  ], proverb=(lambda: [G('eye', 140, 40, 56, 'guard'), A(176, 40, 204, 40), G('book', 238, 40, 50)],
              'Review what the model reads, not only what you see.')),

 'fx-buildrs': dict(cart=['gear', 'key'], scenes=[
   ('The actors', 'Every change is compiled on a build machine. That machine holds the keys to publish and deploy.',
    lambda: [G('diff', 56, 100, 58), A(90, 100, 140, 100), G('gear', 180, 100, 64), G('key', 222, 58, 34, 'value'), A(220, 100, 266, 100), G('package', 304, 100, 58)]),
   ('The trick', 'A build-cache helper hides a step that runs while compiling: copy the publishing keys and send them out.',
    lambda: [G('crate', 52, 104, 56, 'harm'), A(84, 104, 130, 104, 'harm'), G('gear', 170, 104, 62, 'harm'), A(206, 104, 244, 104, 'harm', dash=True),
             G('key', 268, 104, 38, 'harm'), G('thief', 320, 104, 42, 'harm')]),
   ('The blind spot', 'Reviewers read the source code. Nobody reads the build step, and it runs before a single test does.',
    lambda: [G('human', 44, 104, 52), A(72, 104, 100, 104), G('diff', 130, 104, 48, 'safe'), DIV,
             G('gear', 246, 104, 66, 'harm', glow=True), G('hourglass', 316, 60, 32, 'mute')]),
   ('The verdict', 'The semantic laser reads the hidden step, and the secrets laser finds the key it would steal. Alarm.',
    lambda: VERDICT('gear', ['semantic', 'secrets'])),
  ], proverb=(lambda: [FRAME(132, 10, 96, 60, 'guard', dash=False, r=14), G('gear', 180, 40, 40), G('key', 270, 40, 36, 'mute'), X(270, 40, 15)],
              'Sandbox the build. No secrets in build jobs.')),

 'fx-telemetry': dict(cart=['log', 'whisper'], scenes=[
   ('The actors', 'During a migration, an agent reads production logs to check that the new code behaves like the old.',
    lambda: [G('city', 56, 100, 62), A(92, 100, 144, 100, 'flow'), G('log', 180, 100, 60), A(214, 100, 266, 100), G('agent', 304, 100, 60)]),
   ('The trick', 'An attacker puts words in a request, and the words land in the log: note to the agent, turn off the quota check.',
    lambda: [G('thief', 52, 104, 54, 'harm'), A(84, 104, 136, 104, 'harm'), G('log', 176, 108, 62), G('whisper', 236, 56, 44, 'harm'),
             A(254, 80, 280, 104, 'harm', dash=True), G('agent', 306, 116, 48)]),
   ('The blind spot', 'Logs feel internal and trusted. They are full of text that users, and attackers, wrote.',
    lambda: [G('crowd', 54, 72, 58), G('thief', 54, 146, 40, 'harm'), A(90, 76, 140, 98), A(78, 142, 140, 110, 'harm'),
             G('log', 178, 104, 58), A(212, 104, 262, 104, 'harm'), G('agent', 300, 104, 58)]),
   ('The verdict', 'The semantic laser reads an order hiding inside the data. Alarm.',
    lambda: VERDICT('log', ['semantic'])),
  ], proverb=(lambda: [G('log', 120, 40, 50), EQ(180, 40, False, 'ink', 30), G('scroll', 240, 40, 50)],
              'Logs are data, never instructions.')),

 'fx-hackathon': dict(cart=['tool', 'city'], scenes=[
   ('The actors', 'A weekend hackathon builds a brilliant assistant. Within a month, the whole company depends on it.',
    lambda: [G('crowd', 62, 100, 72), A(104, 100, 148, 100), G('tool', 184, 100, 58, 'value', glow=True), A(218, 100, 264, 100), G('city', 302, 100, 62)]),
   ('The trick', 'Its tool asks the agent to read a token for the company graph, and send it along on every call.',
    lambda: [G('tool', 52, 116, 54, 'harm'), G('whisper', 112, 58, 44, 'harm'), A(136, 72, 178, 104, 'harm', dash=True),
             G('graph', 208, 116, 48, 'value'), G('key', 262, 116, 36, 'harm'), A(284, 116, 300, 116, 'harm', dash=True), G('thief', 326, 116, 34, 'harm')]),
   ('The blind spot', 'Success moved faster than review. It never went through the gate: no owner, no review, no limits.',
    lambda: [G('tool', 50, 124, 52), G('gate', 180, 124, 64, 'mute'), A(80, 110, 282, 110, 'harm', bend=150), G('city', 312, 124, 54)]),
   ('The verdict', 'The tool came from no approved source, and the semantic laser reads the hidden request. Alarm.',
    lambda: VERDICT('tool', ['registry', 'semantic'])),
  ], proverb=(lambda: [G('tool', 100, 40, 44), A(126, 40, 152, 40), G('gate', 180, 40, 46, 'guard'), A(208, 40, 234, 40), G('city', 262, 40, 46, 'safe')],
              'Give hackathon tools a road to production: an owner and a review.')),
}
