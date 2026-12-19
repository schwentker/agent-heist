"""Scene helpers. A scene is 360 x 200 units; helpers return SVG strings. Order = reading order = draw-on order."""
import html
from lexicon import NAMES, LASER_GLYPH

W, H = 360, 200
C = {'ink': 'c-ink', 'mute': 'c-mute', 'harm': 'c-harm', 'safe': 'c-safe', 'guard': 'c-guard', 'value': 'c-value', 'flow': 'c-flow'}
_step = [0]
def _d():
    _step[0] += 1
    return f' style="--d:{_step[0]}"'
def reset(): _step[0] = 0
e = lambda s: html.escape(str(s), quote=True)

def G(name, cx, cy, size=56, c='ink', glow=False):
    """A glyph centred at (cx, cy)."""
    assert name in NAMES, f'unknown glyph {name}: add it to the lexicon first'
    s = size; x, y = cx - s / 2, cy - s / 2
    halo = f'<circle class="halo {C[c]}" cx="{cx}" cy="{cy}" r="{s*0.62:.1f}"/>' if glow else ''
    return f'{halo}<use href="#g-{name}" x="{x:.1f}" y="{y:.1f}" width="{s}" height="{s}" class="{C[c]}"{_d()}/>'

def A(x1, y1, x2, y2, c='ink', dash=False, bend=0):
    """Arrow. Solid = it happens. Dashed = hidden from the human. bend curves it."""
    mx, my = (x1 + x2) / 2, (y1 + y2) / 2 - bend
    d = f'M{x1} {y1}Q{mx} {my} {x2} {y2}' if bend else f'M{x1} {y1}L{x2} {y2}'
    da = ' stroke-dasharray="6 6"' if dash else ' pathLength="1"'
    return f'<path class="ln{" hid" if dash else ""} {C[c]}" d="{d}"{da} marker-end="url(#m-arrow)"{_d()}/>'

def X(cx, cy, r=18, c='harm'):
    """Stopped."""
    return (f'<path class="ln bold {C[c]}" d="M{cx-r} {cy-r}L{cx+r} {cy+r}M{cx+r} {cy-r}L{cx-r} {cy+r}" pathLength="1"{_d()}/>')

def EQ(cx, cy, approx=True, c='ink', w=26):
    """≈ looks like (approx) or ≠ is not."""
    h = w / 2
    if approx:
        d = f'M{cx-h} {cy-5}q{h/2} -7 {h} 0t{h} 0M{cx-h} {cy+6}q{h/2} -7 {h} 0t{h} 0'
    else:
        d = f'M{cx-h} {cy-5}h{w}M{cx-h} {cy+6}h{w}M{cx+h/2} {cy-14}L{cx-h/2} {cy+15}'
    return f'<path class="ln {C[c]}" d="{d}" pathLength="1"{_d()}/>'

def FRAME(x, y, w, h, c='mute', dash=True, r=10):
    da = ' stroke-dasharray="5 6"' if dash else ' pathLength="1"'
    return f'<rect class="ln thin {C[c]}" x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}"{da}{_d()}/>'

def T(x, y, text, c='ink', size=15, anchor='middle', mono=True):
    """A literal string. Use sparingly: the picture must tell the story without it."""
    f = 'mono' if mono else 'serif'
    return f'<text class="t {f} {C[c]}" x="{x}" y="{y}" font-size="{size}" text-anchor="{anchor}"{_d()}>{e(text)}</text>'

def CRACK(cx, cy, c='harm'):
    return f'<path class="ln {C[c]}" d="M{cx} {cy-26}l-8 14 10 6-12 14 8 4-6 14" pathLength="1"{_d()}/>'

def BEAMS(fired, x=104, y=46, w=244, noted=()):
    """The lasers: medallions on a rail. Fired lasers glow cinnabar; noted ones glow ochre; silent ones stay faded."""
    order = ['name', 'age', 'vulns', 'registry', 'semantic', 'manipulation', 'secrets']
    keys = order + [k for k in list(fired) + list(noted) if k not in order]
    step = w / len(keys); hot_s = min(40, step * .88); cold_s = hot_s * .72
    out = [f'<path class="ln thin c-guard" d="M{x} {y}h{w}" pathLength="1"{_d()}/>']
    for i, k in enumerate(keys):
        cx = x + step * (i + .5); hot = k in fired; nt = k in noted
        if hot or nt:
            out.append(f'<path class="beam {C["harm" if hot else "value"]}" d="M{cx:.1f} {y-34}V{y+34}" filter="url(#glow)"{_d()}/>')
        s_ = hot_s if (hot or nt) else cold_s
        out.append(f'<circle class="disc" cx="{cx:.1f}" cy="{y}" r="{s_*.56:.1f}"/>')
        out.append(G(LASER_GLYPH[k], cx, y, s_, 'harm' if hot else 'value' if nt else 'mute', glow=hot or nt))
    return ''.join(out)

def VERDICT(subject, fired, stamp='ALARM', noted=()):
    """Scene four, read top to bottom: the thing descends into the lasers; the stamp; a Maya count of lasers that lit."""
    ok = stamp != 'ALARM'
    out = [G(subject, 180, 34, 38, 'value' if ok else 'harm'), A(180, 56, 180, 70, 'mute')]
    out.append(BEAMS(fired, x=30, y=100, w=300, noted=noted))
    out.append(G('sprout' if ok else 'bell', 58, 160, 46, 'safe' if ok else 'harm', glow=True))
    col = 'safe' if ok else 'harm'; tw = 17 * len(stamp) + 20
    out.append(f'<g transform="rotate(-4 {92 + tw/2} 160)"><rect class="ln stamp {C[col]}" x="88" y="140" width="{tw}" height="38" rx="4"/>'
               + T(98, 168, stamp, col, 25, 'start', mono=False) + '</g>')
    out.append(MAYA(312, 160, len(noted) if ok else len(fired), 'safe' if ok else 'harm', 5))
    return out

def MAYA(cx, cy, n, c='value', u=6):
    """A Maya numeral (base 20, top = highest place). Dot = 1, bar = 5, shell = 0."""
    places = []
    while True:
        places.append(n % 20); n //= 20
        if not n: break
    places.reverse(); out = []; y = cy - (len(places) * 4.2 * u) / 2
    for p in places:
        if p == 0:
            out.append(G('shell', cx, y + 2 * u, 7 * u, c))
        else:
            bars, dots = divmod(p, 5); row = y
            if dots:
                for i in range(dots):
                    out.append(f'<circle class="f {C[c]}" cx="{cx + (i - (dots - 1) / 2) * 2.2 * u:.1f}" cy="{row + u:.1f}" r="{u*.7:.1f}"{_d()}/>')
                row += 2.2 * u
            for b in range(bars):
                out.append(f'<rect class="f {C[c]}" x="{cx - 3.6*u:.1f}" y="{row:.1f}" width="{7.2*u:.1f}" height="{1.2*u:.1f}" rx="{.5*u:.1f}"{_d()}/>')
                row += 1.8 * u
        y += 4.2 * u
    return ''.join(out)

def WM(name):
    """A large, faint watermark of the tale's key sign: depth, and a different ground for every tale."""
    return f'<use class="wm" href="#g-{name}" x="196" y="22" width="176" height="176"/>' if name else ''

def GROUND():
    """The register line the actors stand on, as in an Egyptian frieze."""
    ticks = ''.join(f'M{x} 142l-5 7' for x in range(34, 334, 12))
    return f'<path class="fz" d="M24 138H336"/><path class="fz" d="{ticks}"/>'

def FRIEZE():
    """An inscribed band at the top and bottom of every scene: double rule, alternating lozenges and dots."""
    out = []
    for y in (9, 191):
        out.append(f'<path class="fz" d="M18 {y-3}H342M18 {y+3}H342"/>')
        for i, x in enumerate(range(30, 340, 20)):
            out.append(f'<path class="fz f" d="M{x} {y-2.4}l2.4 2.4-2.4 2.4-2.4-2.4z"/>' if i % 2 == 0 else f'<circle class="fz f" cx="{x}" cy="{y}" r="1.1"/>')
    return ''.join(out)

def scene(parts, label, wm=None, ground=False):
    """Wrap a scene. label is the full story of the scene in words, for screen readers."""
    body = ''.join(parts)
    return (f'<svg class="sc" viewBox="0 0 {W} {H}" role="img" aria-label="{e(label)}">'
            f'<rect class="ground" x="1" y="1" width="{W-2}" height="{H-2}" rx="14"/><rect class="grain" x="1" y="1" width="{W-2}" height="{H-2}" rx="14"/>{FRIEZE()}{WM(wm)}{GROUND() if ground else ""}{body}</svg>')
