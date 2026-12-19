# The heist sound palette

The glyphs on /learn let you read an attack. This palette lets you hear one. Every sound is made live in the browser with Web Audio: no samples, no downloads, nothing to license. Every sound also has a text caption.

It speaks the language of [Agent Foley Studio](https://sandboxlabs.ai/agent-foley-studio/), using the same eight dimensions:
- level;
- brightness;
- pitch;
- contour;
- length;
- envelope;
- texture;
- notes.

It also uses the same "words that shape a sound" grammar (the last word in a group wins), seeded noise so a recipe repeats exactly, and the same hearing-safety rules. It adds two heist dimensions: **danger** and **hiddenness**.

## Principles (the foley creator's rules)
1. **Sound follows the glyph grammar.** One sign makes one sound everywhere. Reading order becomes listening order: scenes play left to right as a stereo pan, from the left ear to the right.
2. **Four beats, like the four scenes.**
   1. The actors.
   2. The trick: the attack's signature timbre.
   3. The blind spot: the trick heard the way the victim hears it, muffled under an "all is well" tone.
   4. The verdict: the lasers sound, then the stamp.

   The beats start at 0, 0.6, 1.36 and 2.0 seconds. At the default settings a whole tale lasts 2.7 to 3.5 seconds.
3. **The lasers are a scale.** Each laser owns one note of a D major pentatonic scale, so any set of lasers that fire is consonant. You can hear which lasers fired: each verdict is a chord that belongs to that attack. Lasers that stay silent make only a faint tick.
4. **Harm is texture, not volume.** Danger shows as beating, a sour step or a dark filter, never as loudness. A safe outcome is warm and wooden and rises. An ALARM is a low two-tone bell, never a piercing siren.
5. **Hidden means muffled.** A dashed arrow, which is hidden from the person, is heard as breath through a low-pass filter, and the hiddenness dimension sets how buried it is.
6. **The lookalike sound (≈)** is two tones a few hertz apart, heard as a slow wobble. The ear senses "almost the same", which is exactly the attack.
7. **Safety:**
   - Every sound is rendered offline first, then measured at four times oversampling. It is only ever turned down, to stay under −3 dBTP. It then plays as one buffer through one master.
   - One sound plays at a time. A new one fades out the old one over 15 ms, taps closer than 80 ms apart are ignored, and Stop fades everything.
   - Every sound starts quiet, and the laser previews play at the softest level.
   - Nothing pitched sounds above 2.6 kHz, and there are no square-wave sirens.
   - There are no clicks: every envelope rises from zero and returns to zero, attacks take at most a quarter of the note, and every file fades to an exact zero.
   - At the default settings, every tale ends inside four seconds. The long setting is the extended studio mode, at up to about 4.6 seconds.
   - A peak meter holds each peak for a second, and a written transcript lights up each beat as it plays.
8. **Every trick is equally audible.** Before playing, the engine renders the trick alone and sets its level so that the gesture is heard, not its silences. In the blind spot it sits the muffled trick 11 dB below the calm tone.
9. **The scenery stays out of the laser register.** Data pulses use 330–510 Hz. The all-is-well tone is a soft 330 Hz pad. The pitch knob moves the story but never the lasers or the stamps.

## Sign sounds (one sign, one sound)
| Sign | Sound | Texture |
|---|---|---|
| agent | two soft sine blips, a fifth apart | pure |
| human | one warm wooden note | woody |
| thief | low breath under a muted low note | breath |
| package, crate | a hollow wooden knock (a crate adds a second knock) | woody |
| scroll, book | paper rustle (book: a page turn) | breath |
| tool | a short metal clank | bell |
| model | a deep, closed hum | pure |
| key | a high metallic shimmer of three partials | bell |
| envelope | a soft swish | breath |
| diff, log | dry data pulses at 330–510 Hz (a diff pairs them; a log keeps a steady clock) | pure |
| scarab | a fast skitter of small clicks | woody |
| gear | a ratchet: rhythmic clicks | woody |
| river | rain grains | rain |
| bolt | a crack and a ticking that speeds up | breath |
| whisper | breath through a low-pass filter | breath |
| vault | a low bell | bell |
| crowd, city | a murmur: many soft blips | rain |

## The laser scale (D major pentatonic)
| Laser | Note | Hz |
|---|---|---|
| Lookalike name | D5 | 587 |
| Age | E5 | 659 |
| Vulns + malware | F♯5 | 740 |
| Governed source | A5 | 880 |
| Semantic | B5 | 988 |
| Social | D6 | 1175 |
| Secrets | E6 | 1319 |
| Reachability | F♯6 | 1480 |
| Opcode scan | A6 | 1760 |
| Motion sensor | B6 | 1976 |

Each laser note, called a beam, is a steady sine with a 7 ms onset and a 160 ms decay. Upper-octave lasers add a second onset 45 ms later. Only the lasers that fired play, in ascending order, 100 ms apart. A check that was noted but raised no alarm is a muted 35 ms brush, and the caption names it. The stamp comes 150 ms after the last beam.

Octave pairs share a touch, so a laser can be told apart by its contact as well as its register:

| Touch | Pair |
|---|---|
| a rounded knock | lookalike name (D5), social (D6) |
| a brush | age (E5), secrets (E6) |
| a damped ring | vulns (F♯5), reachability (F♯6) |
| a pluck | governed source (A5), opcode scan (A6) |
| a breath | semantic (B5), motion sensor (B6) |

## Stamps
- **ALARM:** a metal pair that falls, E4 → A3, 170 ms apart. The notes dimension sets how many strikes (one to three), 360 ms apart, and the caption counts them.
- **CLEARED:** a warm wooden pair that rises, D4 → A4. Only a real decision gets a full cadence.

## Attack signatures (beat two)
| Attack | Signature |
|---|---|
| Sweet-talk an agent | bolt crack, five ticks that speed up (40, 118, 182, 232, 270 ms), then the ≈ wobble at 310 ms |
| Poison a skill | three paper folds (0, 42, 105 ms), a two-syllable whisper tucked under the last |
| Booby-trap an MCP tool | a metal clank choked at 140 ms, a whisper in the gap |
| Pin an old version | five even steps; the third catches and repeats 40 ms later |
| Quiet BCC | one envelope stroke, copied once at +160 ms, quieter and low-passed |
| Poison the handbook | one page sweeps over 190 ms and lands on a spine tap; a drop splits into three (260, 340, 405 ms) |
| Leak a token | key shimmer, then three voices repeat its rhythm (+220, +320, +420 ms) |
| Famous CVE, harmless use | the same first three steps as reachable, then empty space |
| Famous CVE, reachable use | the same three steps, two more, then a latch engaging a low drone |
| Booby-trapped model | a powered hum, a trapdoor sweep, a felt stop at 620 ms |
| Helpful repo skill | two dry plucks, then the third scrapes metal |
| On-call runbook | a 480 Hz pager (two pulses 130 ms apart), a missed pulse, then a whisper |
| Crate confusion | crab clicks, then two hollow knocks carrying the ≈ wobble |
| Code at compile time | a ratchet with a 620 Hz pawl on every third tooth, then pressure escaping (1.8 → 1.1 kHz) |
| Talk to the reviewer | a whisper, then the real clearance stamp, cut off after its first note |
| Injection through telemetry | a steady clock of data pulses; the fourth is breath |
| Booby-trapped bug report | beetle legs in two groups of three, a whisper in the pause, a hinge forced in stick-slip steps |
| Hackathon to production | a cheer that rises three semitones, then a whoosh past a gate knock that stays put |

## Dimensions
| Dimension | Values | What it changes |
|---|---|---|
| level | soft, quiet, medium | master gain |
| brightness | dark, warm, bright, airy | master low-pass |
| pitch | low, mid, high | ±5 semitones on the story's notes and filters, never on the lasers or stamps |
| contour | rising, falling, level | glide on each motif note |
| length | short, medium-length, long | time scale |
| envelope | rounded, plucked, fading | attack and decay of tones |
| texture | auto, pure, woody, bell, breath, rain | overrides the actors' timbre (experimental: the caption says so) |
| notes | single, double, triple | strikes in the stamp |
| danger | calm, uneasy, dire | beating and dissonance in the trick |
| hidden | open, veiled, buried | how muffled the whisper layer is |

## Review

Codex reviewed this palette as a master foley artist; the review is in `docs/CRITIQUE-foley-codex.md`. What changed as a result:
- A single output ceiling.
- Levelled tricks.
- Laser notes taken out of the scenery.
- A fixed four-beat timeline.
- Stamps that fall for ALARM and rise for CLEARED.
- Octave-pair touches.
- A new action for each of the 18 tricks.
- Seeded, repeatable motifs, with beat III replaying beat II's own event list.
- Mono-safe pans (±0.55).
- Validated inputs, with negation skipped and reported.
- A transcript that follows the audio clock.

Still to do: the blind listening test the review proposes. That means 8 to 12 new listeners, on a mono phone and on headphones, with targets of 80% for the attack, 90% for a single laser and 95% for the stamp, plus a confusion matrix.
