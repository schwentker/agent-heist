# The Codex of the Vault: a universal picture language for agent attacks

## The idea
Anyone should be able to read an attack, whether they read hieroglyphs in 2000 BC, oracle-bone characters in Anyang, Maya stelae at Copán, or English today. Our model is Otto Neurath's **Isotype** (1920s Vienna), a deliberate universal picture language. To it we add three old systems:
- **cartouches** from Egypt, a ring that encloses a name;
- **compound pictographs** from China, where two simple signs combine into a meaning;
- **dot-and-bar numerals** from the Maya, where a dot is 1, a bar is 5 and a shell is 0.

## Standards (every scene must pass)
1. **Pictures carry the meaning; words confirm it.** Cover the caption and the scene must still tell the story. Inside a scene, use at most one short label, only for a literal string such as `expresss`.
2. **One sign, one meaning, everywhere.** Use only lexicon glyphs (`scripts/glyphs/lexicon.py`). Need a new sign? Add it to the lexicon and the Rosetta panel, never inline.
3. **Grammar is fixed:**
   - Read top to bottom, left to right.
   - A solid arrow is something happening. A dashed arrow is hidden from the human.
   - ≈ means "looks like"; ≠ means "is not".
   - Cinnabar means harm, malachite means safe, lapis means the guard (lasers and checks), and ochre means value (keys, data, money).
   - A red ✕ means stopped. A crack means a breach.
   - A cartouche is the attack's name. A Maya numeral is a count.
4. **Each tale is four scenes:**
   1. The actors: who wants what.
   2. The trick: what the attacker plants.
   3. The blind spot: why it works.
   4. The verdict: which lasers fire, and the stamp.

   Then one **proverb**: the takeaway as a glyph sentence plus one line of words.
5. **Captions are spaced and short.** Each scene gets a 1–3 word title and at most two plain sentences: no jargon, no acronyms unexplained, and no "the AI". Agents, people and things are named by role.
6. **Craft:**
   - Strokes are 4.5 units on a 100-unit glyph, with round caps and joins and no stray fills.
   - Composition sits on a 360×200 scene, with 12-unit margins, glyphs aligned to an 8-unit grid and nothing touching an edge.
   - Use at most three colours per scene besides bone.
7. **Motion has meaning.** Strokes draw on as the scene enters the screen, in reading order, within 1.6 s. Under reduced motion everything is static and complete.
8. **Access:**
   - Every scene has `role="img"` and an `aria-label` that tells the scene in words.
   - Text contrast is AA or better on the basalt background.
   - Works at 375 px with no sideways scrolling.
   - Holds up when printed.
9. **Truth:** the lasers a verdict shows must be the ones that fire in the game's mock vault. They are copied from the probed lists in `scripts/learn-diagrams.py`.

## Palette (ancient pigments on basalt)
- basalt `#0f0e0b`, panel `#17150f`, stone `#2a261d`
- bone `#efe6d2`, faded `#a89f8a`
- cinnabar `#e2412f` (harm), malachite `#3fae7f` (safe), lapis `#5b8fd6` (guard), ochre `#d9a441` (value), turquoise `#3fb8b0` (data and flow)

## Files
- `scripts/glyphs/lexicon.py` holds the glyph symbols.
- `scripts/glyphs/scene.py` holds the scene helpers: `G` glyph, `A` arrow, `X` stop, `EQ` ≈/≠, `BEAMS` lasers, `MAYA` numerals, `FRAME` and `T` labels.
- `scripts/glyphs/tales_claude.py` and `tales_more.py` hold one tale per attack.
- `scripts/glyphs/build.py` writes the sprite, the Rosetta panel and every tale into `public/learn.html` between markers. It is idempotent, so rerun it after every change: `python3 scripts/glyphs/build.py`.

## Ownership
- **Claude** builds the system, the Rosetta panel and all 18 tales (`tales_claude.py`, `tales_more.py`).
- **Codex** joins later, starting with a design critique against these standards.
