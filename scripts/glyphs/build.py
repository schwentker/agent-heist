#!/usr/bin/env python3
"""Build the Codex of the Vault into public/learn.html. Idempotent: rerun after any change.
Usage: python3 scripts/glyphs/build.py"""
import os, re, sys, html
sys.path.insert(0, os.path.dirname(__file__))
import scene
from scene import G, A, X, EQ, MAYA, T, reset
from lexicon import L, LASER_GLYPH, LASER_NAME
from tales_claude import TALES
try:
    from tales_more import TALES as CODEX
    TALES = {**TALES, **CODEX}
except ImportError:
    pass

ROOT = os.path.join(os.path.dirname(__file__), '..', '..')
PAGE = os.path.join(ROOT, 'public', 'learn.html')
e = lambda s: html.escape(s, quote=True)

FAM_COLOR = {'Beings': 'ink', 'Things': 'ink', 'Places': 'ink', 'Forces': 'flow', 'Guards': 'guard', 'Outcomes': 'safe'}
OVERRIDE = {'thief': 'harm', 'poison': 'harm', 'whisper': 'harm', 'bolt': 'harm', 'horse': 'harm', 'bell': 'harm',
            'key': 'value', 'coin': 'value', 'vault': 'value', 'shell': 'value', 'hand': 'safe'}

def sprite():
    syms = ''.join(f'<symbol id="g-{n}" viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">'
                   + svg.replace('class="f"', 'fill="currentColor" stroke="none"') + '</symbol>' for n, _, _, svg in L)
    defs = ('<marker id="m-arrow" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">'
            '<path d="M0 1 9 5 0 9z" fill="context-stroke"/></marker>'
            '<filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.4" result="b"/>'
            '<feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>'
            '<radialGradient id="stone" cx="30%" cy="20%" r="90%"><stop offset="0" stop-color="#1d1a13"/><stop offset="1" stop-color="#121009"/></radialGradient>'
            '<pattern id="grain" width="7" height="7" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="2" r=".5" fill="#efe6d2" opacity=".05"/>'
            '<circle cx="5" cy="5.5" r=".4" fill="#efe6d2" opacity=".04"/></pattern>')
    return f'<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>{defs}{syms}</defs></svg>'

def mini(parts, vb='0 0 120 60', label=''):
    return f'<svg class="mini" viewBox="{vb}" role="img" aria-label="{e(label)}">{"".join(parts)}</svg>'

def rosetta():
    reset()
    gram = [
        (mini([A(14, 30, 104, 30)]), 'it happens'),
        (mini([A(14, 30, 104, 30, dash=True)]), 'hidden from the person'),
        (mini([EQ(60, 30, True, 'ink', 40)]), 'looks like'),
        (mini([EQ(60, 30, False, 'ink', 40)]), 'is not'),
        (mini([X(60, 30, 16)]), 'stopped'),
        (mini(['<rect x="20" y="10" width="80" height="40" rx="20" class="ln c-value"/>', '<path class="ln c-value" d="M106 14v32"/>']), 'cartouche: the name of an attack'),
    ]
    sw = ''.join(f'<li><i class="sw c-{c}"></i><b>{w}</b></li>' for c, w in
                 [('harm', 'cinnabar: harm'), ('safe', 'malachite: safe'), ('guard', 'lapis: the guard'), ('value', 'ochre: value'), ('flow', 'turquoise: data flowing')])
    maya = ''.join(f'<li>{mini([MAYA(30, 30, n, "value", 4.5)], "0 0 60 60", str(n))}<b>{n}</b></li>' for n in (0, 1, 3, 5, 7, 12, 19))
    key = ['agent', 'human', 'thief', 'package', 'scroll', 'tool', 'whisper', 'vault', 'eye', 'bell', 'sprout', 'hand']
    def cell(n):
        fam, mean = next((f, m) for nn, f, m, _ in L if nn == n)
        c = OVERRIDE.get(n, FAM_COLOR[fam])
        return f'<li><svg class="gl c-{c}" viewBox="0 0 100 100" aria-hidden="true"><use href="#g-{n}"/></svg><b>{n}</b><span>{e(mean)}</span></li>'
    fams = []
    for fam in ['Beings', 'Things', 'Places', 'Forces', 'Guards', 'Outcomes']:
        fams.append(f'<h4>{fam}</h4><ul class="lex">' + ''.join(cell(n) for n, f, _, _ in L if f == fam) + '</ul>')
    lasers = ''.join(f'<li><svg class="gl c-guard" viewBox="0 0 100 100" aria-hidden="true"><use href="#g-{g}"/></svg><b>{e(LASER_NAME[k])}</b></li>' for k, g in LASER_GLYPH.items())
    return f'''<section class="rosetta" id="read" aria-labelledby="read-h">
<p class="kick">The Rosetta panel</p><h2 id="read-h">Read the glyphs</h2>
<p class="lede">Every attack below is told as a tale in four scenes, in one picture language. A scribe in Thebes, a diviner in Anyang and a scribe at Copán each read pictures this way. So can you. Learn a dozen signs and the whole page opens.</p>
<div class="reg"><h3 class="rh">Twelve signs to start</h3><ul class="lex key">{"".join(cell(n) for n in key)}</ul></div>
<div class="reg"><h3 class="rh">Grammar</h3><p class="note">Read each scene top to bottom, left to right.</p><ul class="gram">{"".join(f"<li>{s}<b>{w}</b></li>" for s, w in gram)}</ul>
<ul class="swatch">{sw}</ul></div>
<div class="reg"><h3 class="rh">Counting, the Maya way</h3><p class="note">A dot is one, a bar is five, a shell is zero. Each verdict counts the lasers that fired.</p><ul class="maya">{maya}</ul></div>
<div class="reg"><h3 class="rh">The lasers</h3><p class="note">Each laser is a different way of looking. Fired lasers glow cinnabar.</p><ul class="lex lz">{lasers}</ul></div>
<figure class="reg front"><img src="/static/diagrams/map.svg?v=3" alt="The map: source and dependencies feed the build, artifacts go to deployment, and agent context can steer every step" loading="lazy" width="640" height="360" onerror="this.closest('figure').remove()"><figcaption>The map: where every attack on this page enters the supply chain. More in <a href="/playbook#map">the playbook</a>.</figcaption></figure><details class="reg all"><summary>All {len(L)} signs, by family</summary>{"".join(fams)}</details>
<div class="reg"><h3 class="rh">How a tale unfolds</h3><ol class="acts"><li><b>The actors</b> who wants what</li><li><b>The trick</b> what the attacker plants</li><li><b>The blind spot</b> why it works</li><li><b>The verdict</b> which lasers fire, and the stamp</li></ol><p class="note">Then a proverb: the lesson as a glyph sentence.</p></div>
</section>'''

# Plates: the drawings from the rest of the site, gathered under each tale.
# A = the blueprint (learn-<id>), B = the attack in the wild, C = the defence (both from the playbook).
PLATES = {
 'easy-prompt': ['atk-typosquat', 'front-door'], 'easy-skill': ['atk-skill-poisoning', 'secret-broker'],
 'easy-mcp': ['atk-mcp-poisoning', 'tool-allowlist'], 'sneaky-cve': ['atk-handover', 'sbom'],
 'sneaky-bcc': ['text-is-data', 'decision-log'], 'sneaky-rag': ['atk-rag-poisoning', 'text-is-data'],
 'sneaky-secret': ['secret-broker', 'short-lived-creds'], 'sneaky-noise': ['sbom', 'policy-as-code'],
 'sneaky-reach': ['sbom', 'recall'], 'insane-pickle': ['atk-pickle', 'front-door'],
 'insane-scope': ['untrusted-contributor', 'kill-switch'], 'insane-oncall': ['atk-prompt-injection', 'human-gate'],
 'fx-crate': ['atk-slopsquat', 'cool-off'], 'fx-buildrs': ['atk-build-step', 'closed-egress'],
 'fx-reviewer': ['untrusted-contributor', 'eval-gate'], 'fx-telemetry': ['text-is-data', 'read-write-lanes'],
 'fx-bugreport': ['atk-prompt-injection', 'human-gate'], 'fx-hackathon': ['tool-allowlist', 'policy-as-code'],
}
DIAG = os.path.join(ROOT, 'public', 'diagrams')
def _title(f):
    try:
        m = re.search(r'<title[^>]*>(.*?)</title>', open(os.path.join(DIAG, f + '.svg'), encoding='utf-8').read(), re.S)
        return html.unescape(m.group(1).strip()) if m else f
    except OSError:
        return None
def _anchor(f):
    return 'attacks' if f.startswith('atk-') else 'agentic' if f in ('untrusted-contributor', 'read-write-lanes', 'text-is-data', 'tool-allowlist', 'closed-egress', 'secret-broker', 'human-gate', 'decision-log', 'eval-gate', 'kill-switch') else 'design'
def plates(id):
    out = []
    bp = f'learn-{id}'
    if _title(bp) is not None:
        out.append(f'<figure class="pl pl-a"><img src="/static/diagrams/{bp}.svg?v=3" alt="Blueprint of the attack: payload, blind spot and the lasers that fire" loading="lazy" width="360" height="560" onerror="this.closest(\'figure\').remove()">'
                   f'<figcaption><b>Plate A</b> The blueprint</figcaption></figure>')
    for n, f in zip('BC', PLATES.get(id, [])):
        t = _title(f)
        if t is None:
            continue
        kind = 'The attack in the wild' if f.startswith('atk-') else 'The defence'
        out.append(f'<figure class="pl"><a href="/playbook#{_anchor(f)}"><img src="/static/diagrams/{f}.svg?v=3" alt="{e(t)}" loading="lazy" width="640" height="240" onerror="this.closest(\'figure\').remove()"></a>'
                   f'<figcaption><b>Plate {n}</b> {kind}: {e(t)}</figcaption></figure>')
    return f'<div class="plates"><p class="an"><span>&#10022;</span> Plates</p><div class="pgrid">{"".join(out)}</div></div>' if out else ''

def tale(id, t, n):
    reset()
    cart = ''.join(G(g, 44 + i * 56, 40, 42, 'value') for i, g in enumerate(t['cart']))
    w = 32 + len(t['cart']) * 56
    cart_svg = (f'<svg class="cart" viewBox="0 0 {w + 70} 80" role="img" aria-label="Attack {n}">'
                f'<rect class="ln c-value" x="6" y="10" width="{w - 6}" height="60" rx="30"/><path class="ln c-value" d="M{w + 8} 16v48"/>{cart}'
                f'{MAYA(w + 34, 40, n, "value", 4)}</svg>')
    scenes = []
    for i, (title, cap, fn) in enumerate(t['scenes']):
        reset()
        svg = scene.scene(fn(), f'{title}. {cap}', wm=t['cart'][0], ground=(i == 0))
        scenes.append(f'<li class="act"><p class="an"><span>{["I", "II", "III", "IV"][i]}</span> {e(title)}</p>{svg}<p class="cap">{e(cap)}</p></li>')
    reset()
    pf, words = t['proverb']
    prov = (f'<figure class="prov"><svg viewBox="0 0 360 80" role="img" aria-label="{e(words)}">'
            f'<rect class="ground" x="1" y="1" width="358" height="78" rx="12"/>{"".join(pf())}</svg><figcaption>{e(words)}</figcaption></figure>')
    return f'<!--tale:{id}--><div class="tale"><div class="thead">{cart_svg}<button class="hear" type="button" data-hear="{id}">&#9654; Hear this tale</button><a class="tune" href="/foley#f-{id}">Tune it</a></div><p class="hcap" role="status" aria-live="polite"></p><ol class="acts4">{"".join(scenes)}</ol>{prov}{plates(id)}</div><!--/tale:{id}-->'

CSS = r'''
:root{--bg:#0f0e0b;--panel:#17150f;--stone:#2a261d;--ink:#efe6d2;--mute:#a89f8a;--harm:#e2412f;--safe:#3fae7f;--guard:#5b8fd6;--value:#d9a441;--flow:#3fb8b0;--line:#2a261d}
*{box-sizing:border-box}
html{background:var(--bg)}
body{margin:0 auto;background:var(--bg);color:var(--ink);font:18px/1.65 "EB Garamond",Georgia,serif;padding:0 18px calc(48px + env(safe-area-inset-bottom));max-width:880px}
.tape{height:14px;margin:0 -18px 18px;background:repeating-linear-gradient(90deg,var(--value) 0 2px,transparent 2px 18px),linear-gradient(var(--stone),var(--stone));opacity:.8}
a{color:var(--flow)}.back{display:inline-block;margin:6px 0 10px;min-height:36px;font:15px "IBM Plex Mono",monospace}
.kick{font:13px "IBM Plex Mono",monospace;letter-spacing:.22em;text-transform:uppercase;color:var(--value);margin:18px 0 0}
h1{font:600 clamp(34px,7vw,58px)/1.05 Cinzel,Georgia,serif;letter-spacing:.04em;margin:6px 0 10px}
h2{font:600 clamp(24px,5vw,34px)/1.15 Cinzel,Georgia,serif;color:var(--value);letter-spacing:.06em;margin:48px 0 10px}
.lead,.lede{color:var(--mute);margin:0 0 18px;max-width:62ch}.lede{font-size:20px;color:var(--ink)}
nav{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0 10px}
nav a{padding:7px 12px;border:1px solid var(--stone);border-radius:999px;color:var(--ink);text-decoration:none;font:14px "IBM Plex Mono",monospace;min-height:36px;background:var(--panel)}
nav a:hover,nav a:focus-visible{border-color:var(--value);color:var(--value)}
section{background:linear-gradient(180deg,#191610,#13110c);border:1px solid var(--stone);border-radius:18px;padding:22px clamp(14px,3vw,28px) 26px;margin:0 0 26px;scroll-margin-top:12px}
section:target{box-shadow:0 0 0 2px var(--value)}
h3{font:600 clamp(24px,4.6vw,32px)/1.15 Cinzel,Georgia,serif;color:var(--ink);letter-spacing:.03em;margin:0 0 6px}
.ty{font:12px "IBM Plex Mono",monospace;letter-spacing:.12em;border:1px solid var(--value);color:var(--value);padding:2px 8px;border-radius:999px;vertical-align:middle;margin-right:8px}
dl{margin:22px 0 0;display:grid;gap:14px 0;border-top:1px solid var(--stone);padding-top:18px}
dt{font:12px "IBM Plex Mono",monospace;letter-spacing:.16em;text-transform:uppercase;color:var(--value)}
dd{margin:2px 0 0;max-width:62ch}
@media(min-width:720px){dl{grid-template-columns:200px 1fr;gap:16px 22px}dd{margin:0}}
code{font-family:"IBM Plex Mono",monospace;background:#221e16;padding:1px 5px;border-radius:4px}
.dg{margin:14px 0 8px}.dg img{display:block;width:100%;max-width:400px;height:auto;margin:0 auto;border:1px solid var(--stone);border-radius:12px}
/* glyph colours */
.c-ink{color:var(--ink)}.c-mute{color:var(--mute)}.c-harm{color:var(--harm)}.c-safe{color:var(--safe)}.c-guard{color:var(--guard)}.c-value{color:var(--value)}.c-flow{color:var(--flow)}
svg .ln{fill:none;stroke:currentColor;stroke-width:3;stroke-linecap:round;stroke-linejoin:round}svg .ln.bold{stroke-width:5}svg .ln.thin{stroke-width:1.6}
svg .f{fill:currentColor}svg .t{fill:currentColor;stroke:none}svg .t.mono{font-family:"IBM Plex Mono",monospace}svg .t.serif{font-family:Cinzel,Georgia,serif;font-weight:600;letter-spacing:.08em}
svg .halo{fill:currentColor;opacity:.13}svg .disc{fill:#15130d}svg .beam{fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round;opacity:.75}
svg .ground{fill:url(#stone);stroke:var(--stone);stroke-width:1.5}svg .grain{fill:url(#grain);pointer-events:none}svg .fz{fill:none;stroke:#3b3427;stroke-width:1}svg .fz.f{fill:#4a4131;stroke:none}svg .wm{color:var(--value);opacity:.035}svg .stamp{stroke-width:2.4}@keyframes march{to{stroke-dashoffset:-24}}.anim .sc.on .ln.hid{animation:in .5s forwards,march 1.6s linear infinite;animation-delay:min(calc(var(--d) * 65ms),1300ms),0s}
/* tale */
.tale{margin:12px 0 0}.cart{display:block;height:64px;width:auto;margin:4px 0 14px}
.acts4{list-style:none;margin:0;padding:0;display:grid;gap:22px}
@media(min-width:760px){.acts4{grid-template-columns:1fr 1fr;gap:26px 22px}}
.act{margin:0}.an{font:13px "IBM Plex Mono",monospace;letter-spacing:.14em;text-transform:uppercase;color:var(--mute);margin:0 0 8px}
.an span{display:inline-block;min-width:2.4em;color:var(--value);font:600 15px Cinzel,Georgia,serif}
.sc{display:block;width:100%;height:auto;border-radius:14px;background:#121009}
.sc .ground{fill:url(#stone)}
.cap{margin:10px 2px 0;font-size:17px;line-height:1.55;color:var(--ink);max-width:46ch}
.prov{margin:26px 0 0;padding:0}.prov svg{display:block;width:100%;max-width:460px;height:auto;margin:0 auto}
.prov figcaption{text-align:center;font:italic 21px/1.4 "EB Garamond",Georgia,serif;color:var(--value);margin:10px auto 0;max-width:40ch}
.prov figcaption::before,.prov figcaption::after{content:"\2014";color:var(--stone);margin:0 .5em}
/* hear */
.thead{display:flex;flex-wrap:wrap;align-items:center;gap:10px 14px;margin:4px 0 14px}.thead .cart{margin:0}
.hear{font:600 14px "IBM Plex Mono",monospace;color:#1a1205;background:var(--value);border:0;border-radius:999px;padding:9px 16px;min-height:44px;cursor:pointer}
.tune{font:14px "IBM Plex Mono",monospace}.hcap{font:14px/1.45 "IBM Plex Mono",monospace;color:var(--mute);margin:-6px 0 12px;min-height:0}
/* plates */
.front{margin:18px 0 0}.front img{display:block;width:100%;height:auto;background:#f4efe3;border-radius:12px;padding:8px}.front figcaption{color:var(--mute);font-size:16px;margin-top:8px}

.plates{margin:30px 0 0;border-top:1px solid var(--stone);padding-top:18px}
.pgrid{display:grid;gap:16px}
@media(min-width:760px){.pgrid{grid-template-columns:minmax(0,300px) 1fr;align-items:start}.pl-a{grid-row:span 2}}
.pl{margin:0;background:#f4efe3;border-radius:12px;padding:10px;border:1px solid #3a3325}
.pl-a{background:#050807}
.pl img{display:block;width:100%;height:auto;border-radius:6px}
.pl figcaption{font:13px/1.45 "IBM Plex Mono",monospace;color:#3d362a;margin:8px 2px 0}.pl-a figcaption{color:var(--mute)}
.pl figcaption b{color:#8a5a12;margin-right:.4em}.pl-a figcaption b{color:var(--value)}
.pl a{display:block}
/* rosetta */
.rosetta{background:radial-gradient(120% 80% at 20% 0,#221d14,#13110c 60%);border-color:#3a3325}
.rosetta h2{margin-top:4px}
.reg{border-top:1px solid var(--stone);padding:18px 0 4px;margin-top:18px}
.rh{font:600 18px Cinzel,Georgia,serif;color:var(--value);letter-spacing:.08em;margin:0 0 8px}
.note{color:var(--mute);margin:0 0 12px;font-size:16px}
.lex{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}
.lex li{display:grid;grid-template-columns:52px 1fr;gap:2px 10px;align-items:center;background:#1a170f;border:1px solid var(--stone);border-radius:12px;padding:8px 10px}
.lex .gl{width:52px;height:52px;grid-row:span 2}.lex b{font:600 14px "IBM Plex Mono",monospace;color:var(--ink)}.lex span{font-size:14px;line-height:1.3;color:var(--mute)}
.lex.lz li{grid-template-columns:40px 1fr}.lex.lz .gl{width:40px;height:40px;grid-row:auto}.lex.lz b{font-size:13px}
.gram,.maya,.swatch{list-style:none;margin:0 0 12px;padding:0;display:flex;flex-wrap:wrap;gap:10px}
.gram li{display:flex;flex-direction:column;align-items:center;width:132px;background:#1a170f;border:1px solid var(--stone);border-radius:12px;padding:6px 6px 10px}
.gram .mini{width:120px;height:60px}.gram b,.maya b{font:13px "IBM Plex Mono",monospace;color:var(--mute);text-align:center;font-weight:400}
.maya li{display:flex;flex-direction:column;align-items:center;width:64px}.maya .mini{width:60px;height:60px}
.swatch li{display:flex;align-items:center;gap:8px;font:13px "IBM Plex Mono",monospace;color:var(--mute)}.swatch b{font-weight:400}
.sw{display:inline-block;width:18px;height:18px;border-radius:50%;background:currentColor}
.acts{margin:0;padding-left:1.4em}.acts li{margin:4px 0}.acts b{font-family:Cinzel,Georgia,serif;color:var(--ink);margin-right:.5em}
details.all summary{cursor:pointer;font:600 17px Cinzel,Georgia,serif;color:var(--value);letter-spacing:.06em;min-height:44px;display:flex;align-items:center}
details.all h4{font:13px "IBM Plex Mono",monospace;letter-spacing:.16em;text-transform:uppercase;color:var(--mute);margin:18px 0 8px}
/* motion: draw in reading order */
@keyframes in{from{opacity:0;transform:translateY(5px)}to{opacity:1;transform:none}}
@keyframes draw{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
.anim .sc [style*="--d"]{opacity:0}
.anim .sc.on [style*="--d"]{animation:in .5s cubic-bezier(.2,.7,.2,1) forwards;animation-delay:min(calc(var(--d) * 65ms),1300ms)}
.anim .sc.on .ln[pathLength]:not([stroke-dasharray]){stroke-dasharray:1;stroke-dashoffset:1;animation:in .2s forwards,draw .7s ease-in-out forwards;animation-delay:min(calc(var(--d) * 65ms),1300ms)}
@media (prefers-reduced-motion:reduce){.anim .sc [style*="--d"]{opacity:1;animation:none!important}}
@media print{body{background:#fff;color:#000}.anim .sc [style*="--d"]{opacity:1!important;animation:none!important}}
:focus-visible{outline:2px solid var(--value);outline-offset:3px}
'''

HEAD_JS = "<script>if(!matchMedia('(prefers-reduced-motion: reduce)').matches&&'IntersectionObserver' in window)document.documentElement.classList.add('anim')</script>"
TAIL_JS = ("<script>(function(){if(!document.documentElement.classList.contains('anim'))return;"
           "var io=new IntersectionObserver(function(es){es.forEach(function(x){if(x.isIntersecting){x.target.classList.add('on');io.unobserve(x.target)}})},{threshold:.3});"
           "document.querySelectorAll('.sc').forEach(function(s){io.observe(s)});"
           "document.addEventListener('click',function(e){var b=e.target.closest('[data-hear]');if(!b)return;var go=function(){var c=b.closest('.tale').querySelector('.hcap');HeistFoley.play(b.dataset.hear,null,{onCaption:function(t){c.textContent=t}})};if(window.HeistFoley)return go();var sc=document.createElement('script');sc.src='/static/foley.js';sc.onload=go;document.head.appendChild(sc)});"
           "setTimeout(function(){document.querySelectorAll('.sc').forEach(function(s){var r=s.getBoundingClientRect();if(r.top<innerHeight&&r.bottom>0)s.classList.add('on')})},1800)})()</script>")
FONTS = '<link href="https://fonts.googleapis.com/css2?family=Cinzel:wght@500;600&family=EB+Garamond:ital@0;1&family=IBM+Plex+Mono:wght@400;600&display=swap" rel="stylesheet">'

def put(s, tag, content, where):
    """Replace <!--tag-->...<!--/tag--> or insert it with where(s, block)."""
    block = f'<!--{tag}-->{content}<!--/{tag}-->'
    pat = re.compile(re.escape(f'<!--{tag}-->') + '.*?' + re.escape(f'<!--/{tag}-->'), re.S)
    return pat.sub(lambda m: block, s, count=1) if pat.search(s) else where(s, block)

def main():
    s = open(PAGE, encoding='utf-8').read()
    s = re.sub(r'<link href="https://fonts.googleapis.com/css2\?[^"]*" rel="stylesheet">', FONTS, s, count=1)
    s = re.sub(r'<style>.*?</style>', lambda m: '<style>' + CSS + '</style>', s, count=1, flags=re.S)
    s = put(s, 'glyph-head', HEAD_JS, lambda s, b: s.replace('</head>', b + '</head>', 1))
    s = put(s, 'glyph-sprite', sprite(), lambda s, b: s.replace('<body>', '<body>' + b, 1))
    s = put(s, 'glyph-kick', '<p class="kick">The Codex of the Vault</p>', lambda s, b: s.replace('<h1>', b + '<h1>', 1))
    s = put(s, 'glyph-rosetta', rosetta(), lambda s, b: re.sub(r'(<nav>.*?</nav>)', lambda m: m.group(1) + b, s, count=1, flags=re.S))
    if '<a href="#read">' not in s:
        s = s.replace('<nav>', '<nav><a href="#read">Read the glyphs</a>', 1)
    ids = re.findall(r'<section id="([a-z0-9-]+)"', s)
    for n, id in enumerate(ids, 1):
        if id not in TALES:
            continue
        m = re.search(rf'<section id="{id}">.*?</section>', s, re.S)
        sec = m.group(0); t = tale(id, TALES[id], n)
        if f'<!--tale:{id}-->' in sec:
            sec2 = re.sub(rf'<!--tale:{id}-->.*?<!--/tale:{id}-->', lambda _: t, sec, flags=re.S)
        else:
            sec2 = re.sub(r'<figure class="dg">.*?</figure>', lambda _: t, sec, count=1, flags=re.S)
        s = s[:m.start()] + sec2 + s[m.end():]
    s = put(s, 'glyph-tail', TAIL_JS, lambda s, b: s.replace('</body>', b + '</body>', 1))
    open(PAGE, 'w', encoding='utf-8').write(s)
    done = [i for i in ids if i in TALES]
    print(f'{len(done)}/{len(ids)} tales; {len(L)} signs; {len(s)//1024} KB')
    foley(s)

TYPE = {}
def foley(learn):
    fp = os.path.join(ROOT, 'public', 'foley.html')
    if not os.path.exists(fp):
        return
    f = open(fp, encoding='utf-8').read()
    f = put(f, 'glyph-sprite', sprite(), lambda s, b: s.replace('<body>', '<body>' + b, 1))
    lz = ''.join(f'<button type="button" data-laser="{k}"><svg viewBox="0 0 100 100" aria-hidden="true"><use href="#g-{g}"/></svg><b>{e(LASER_NAME[k])}</b><small>{n}</small></button>'
                 for (k, g), n in zip(LASER_GLYPH.items(), ['D5', 'E5', 'F♯5', 'A5', 'B5', 'D6', 'E6', 'F♯6', 'A6', 'B6']))
    f = put(f, 'foley-lasers', f'<div class="lasers">{lz}</div>', None)
    cards = []
    for id, ty, title in re.findall(r'<section id="([a-z0-9-]+)"><h3><span class="ty">([^<]+)</span>\s*([^<]+)</h3>', learn):
        if id not in TALES:
            continue
        reset()
        cart = ''.join(G(g, 30 + i * 44, 28, 32, 'value') for i, g in enumerate(TALES[id]['cart']))
        w = 16 + len(TALES[id]['cart']) * 44
        beats = ''.join(f'<button type="button" class="b" data-tale="{id}" data-part="{i}" aria-label="Beat {i+1}: {nm}">{r}</button>'
                        for i, (r, nm) in enumerate(zip(['I', 'II', 'III', 'IV'], ['the actors', 'the trick', 'the blind spot', 'the verdict'])))
        cards.append(f'<article class="card" id="f-{id}" data-id="{id}"><svg class="cart" viewBox="0 0 {w + 8} 56" aria-hidden="true"><rect class="ln c-value" x="4" y="6" width="{w}" height="44" rx="22"/>{cart}</svg>'
                     f'<h3><span class="ty">{ty}</span>{title.strip()}</h3><div class="beats"><button type="button" class="play" data-tale="{id}">&#9654; Play the tale</button>{beats}</div>'
                     f'<p class="sig"></p><div class="row"><button type="button" data-wav="{id}">Download WAV</button><a href="/learn#{id}">Read the tale</a></div></article>')
    f = put(f, 'foley-cards', f'<div class="cards">{"".join(cards)}</div>', None)
    open(fp, 'w', encoding='utf-8').write(f)
    print(f'foley: {len(cards)} cards')

if __name__ == '__main__':
    main()
