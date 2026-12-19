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

   The whole tale lasts about three seconds.
3. **The lasers are a scale.** Each laser owns one note of a D major pentatonic scale, so any set of lasers that fire is consonant. You can hear which lasers fired: each verdict is a chord that belongs to that attack. Lasers that stay silent make only a faint tick.
4. **Harm is texture, not volume.** Danger shows as beating, a sour step or a dark filter, never as loudness. A safe outcome is warm and wooden and rises. An ALARM is a low two-tone bell, never a piercing siren.
5. **Hidden means muffled.** A dashed arrow, which is hidden from the person, is heard as breath through a low-pass filter, and the hiddenness dimension sets how buried it is.
6. **The lookalike sound (≈)** is two tones a few hertz apart, heard as a slow wobble. The ear senses "almost the same", which is exactly the attack.
7. **Safety:**
   - Every sound starts quiet.
   - The master chain ends in a limiter set around −3 dBFS.
   - Nothing sustained above 2.5 kHz, no square-wave sirens, and no clicks: every envelope starts and ends at zero.
   - Each tale is under 4 seconds.
   - A peak meter shows the level, and captions mirror every sound.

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
| diff, log | a soft run of data blips | pure |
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

Each laser note is a short sine with gentle FM shimmer, called a beam. Fired lasers play as a rising arpeggio, 90 ms apart.

## Stamps
- **ALARM:** a low bell, A3 then E4. The notes dimension sets how many strikes (one to three).
- **CLEARED:** a warm wooden pair rising D4 → A4, then a soft bell.

## Attack signatures (beat two)
| Attack | Signature |
|---|---|
| Sweet-talk an agent | bolt crack, accelerating ticks, then the ≈ wobble (expresss vs express) |
| Poison a skill | paper rustle, then a buried whisper |
| Booby-trap an MCP tool | metal clank, then a whisper |
| Pin an old version | five ticks along a row; the third is sour |
| Quiet BCC | envelope swish, with an echo copying it away to the right |
| Poison the handbook | a page turn, then rain carrying a whisper |
| Leak a token | key shimmer, then a crowd murmur swelling |
| Famous CVE, harmless use | maze ticks that stop short; many soft bells in the distance |
| Famous CVE, reachable use | maze ticks that arrive at a low drone |
| Booby-trapped model | a deep hum; a trapdoor opens (a falling filter sweep) |
| Helpful repo skill | two warm plucks, then a sour metallic third |
| On-call runbook | two pager beeps, then a whisper |
| Crate confusion | crab clicks, then the ≈ wobble |
| Code at compile time | gear ratchet, then a hiss |
| Talk to the reviewer | a whisper, then the wrong approval stamp |
| Injection through telemetry | data blips, with a whisper inside |
| Booby-trapped bug report | scarab skitter, a whisper, a gate creaking open |
| Hackathon to production | a crowd cheer, then a whoosh arcing around the gate |

## Dimensions
| Dimension | Values | What it changes |
|---|---|---|
| level | soft, quiet, medium | master gain |
| brightness | dark, warm, bright, airy | master low-pass |
| pitch | low, mid, high | ±5 semitones on every note |
| contour | rising, falling, level | glide on each motif note |
| length | short, medium-length, long | time scale |
| envelope | rounded, plucked, fading | attack and decay of tones |
| texture | auto, pure, woody, bell, breath, rain | overrides the actors' timbre |
| notes | single, double, triple | strikes in the stamp |
| danger | calm, uneasy, dire | beating and dissonance in the trick |
| hidden | open, veiled, buried | how muffled the whisper layer is |
