# Agent Heist | Foley critique

**Keep the four-beat story. Rework the mix and the verdict before teaching this as an audible code.** The best moment is the fork between a vulnerability that exists and one the agent can actually reach. The same footsteps either stop or meet resistance. Give every attack a physical event that clear, even through one phone speaker.

**Can a listener identify all 18 attacks and 10 lasers?** I would expect recognition of families before individual attacks. The engine gives 18 tales only **12 distinct fired-laser sets**. Seventeen end in the same alarm. There are ten different fundamentals, but only five pitch classes, and the desk moves them. A player can learn the story without being able to name the checks. Test those abilities separately.

### Basis and limits

I traced both supplied files and ran the actual scheduler in memory for all 18 tales, three lengths and three strike settings. Timings and note assignments below come from the code. I also modeled the oscillator, seeded noise, envelopes, panning and filters at 48 kHz. Level estimates are stereo RMS or per-channel sample peaks **before** compression and final trim. The model approximates browser oscillators and filter behavior. I did not audition native browser output or measure speaker level. Listening judgments are predictions to test. Line references are to `public/foley.js`.

## Ranked fixes

### 1. Put every source behind one real output ceiling

**Release blocker · lines 45–59, 163–198.** Each play and laser preview gets its own compressor. A 16:1 compressor with a 2 ms attack and a −9 dB threshold does not enforce a −3 dBFS ceiling. The 0.8 trim subtracts 1.94 dB. Repeated laser taps sum downstream, and Stop misses them. No single-tale overload appeared in my model. The largest default peak was about −16.2 dBFS. The prompt crack reached approximately −8.8 dBFS with medium, airy, high, short, dire and triple selected. The unbounded case is overlapping previews.

- Route tales and previews to one master per context. Allow one preview at a time, fade the old one over 15 ms, debounce taps for 80 ms and make Stop mute both. Start previews at soft. Keep the compressor for color if needed.
- Add a stereo-linked lookahead limiter with 5 ms lookahead, 100 ms release and a −3 dBTP target. Verify at 4× oversampling. A simpler option for these short cues is to pre-render, measure, attenuate only, then play one buffer at a time. Test rapid restarts as well as single files.
- The 1,024-sample analyser sees roughly 21 ms at 48 kHz, downmixes channels and can miss peaks between frames. Its running maximum never falls. Measure both channels every audio block after the sum. Display a moving level and a separate 1 s peak hold. Measure WAV floats **before** the clamp at line 197 and report over-range samples.
- A file ceiling cannot establish listening safety at the ear. Keep first play quiet, provide a level check and a persistent mute, and keep playback user-initiated. Do not raise the whole desk to rescue one inaudible cue.

### 2. Make the trick survive its own disguise

**High · lines 49, 72–90, 143–148.** At default settings, the same 720 ms trick window varied by about **24 dB**. The prompt measured −35.5 dBFS RMS and compile-time −59.1. The latter depends on narrow clicks and a high-pass hiss above a warm master cutoff. Beat three then puts another 520 Hz low-pass and 0.34 gain over the entire trick, including already filtered whispers.

| Tale | Trick window, estimated RMS | Muffled trick relative to everything else in beat III |
|---|---:|---:|
| Sweet-talk | −35.5 dBFS | −2 dB |
| Reachable use | −36.3 | −2 dB |
| Quiet BCC | −50.3 | −24 dB |
| Handbook | −51.6 | −34 dB |
| Poison a skill | −52.8 | −36 dB |
| Compile time | −59.1 | −47 dB |

Start by trimming the crack and drones 4–6 dB. Give thin effects a resonant body before adding gain. Match the six examples by ear within about 4 dB of perceived foreground level. Keep intentional silences. In beat III aim for **8–14 dB below the cover**, measured during the active gesture. Start with a 1.2 kHz low-pass, gain 0.55 and a 4 dB dip in the chime for 120 ms. Filter the whisper once. Preserve the first 35 ms of the identifying contact, then close the filter. A player should hear what got past the victim.

### 3. Separate the laser language from the scenery

**High · lines 11–14, 84, 90–91, 95, 150–156.** Data blips randomly use all five upper laser notes. The agent sounds A5 and E6. The reassurance chime sounds D5 and A5. The harmless CVE halves the reachability frequency to **740 Hz**, exactly the vulnerability alarm. High pitch moves Age from E5 to A5 while the caption still reads E5. The three special checks share the same last pan position whenever one is appended.

- Lock diagnostic frequencies and captions to the published scale. Keep the pitch knob on the story. Move blips to a 330–510 Hz dry pulse family and reassurance to a soft 330 Hz pad with a slow 90 ms onset.
- Give the upper octave two onsets 45 ms apart within the note. Give each octave pair a shared touch. Try a rounded knock for Name/Social, a brushed onset for Age/Secrets, a damped ring for Vulns/Reachability, a pluck for Source/Opcode and a breath for Semantic/Motion. Teach pairs in solo mode with the name visible.
- Play only fired beams in ascending order at **100 ms** intervals. Current spacing is 70 ms times length **per rail slot**, including silent checks, despite the written 90 ms. Replace the seven quiet pitched distractors with visual progress. Give “noted” one muted 35 ms brush, with the named checks in text. Leave 150 ms from the final beam onset to the stamp.
- Both stamps rise a fifth. Give ALARM a falling E4 → A3 metal pair, 170 ms apart, and keep CLEARED’s rising wooden D4 → A4. Count pairs explicitly. The notes knob currently changes ALARM only. Reserve the complete cadence for a real decision.

### 4. Give all 18 attacks a recognizable action in mono

**High · lines 17–39, 94–128.** Keep recurrent signs consistent. Differentiate the action that happens to them. The following are starting cues for beat II, with times relative to that beat.

| Attack | Direction |
|---|---|
| Sweet-talk an agent | The seven ticks land at 50, 110, 157, 193, 222, 244 and 261 ms. The last ones blur. Use five at 40, 118, 182, 232 and 270 ms. Let the wobble enter at 310 ms. |
| Poison a skill | Paper needs folds. Use three friction strokes at 0, 42 and 105 ms, then tuck a two-syllable whisper under the last fold. |
| MCP tool | Keep the metal contact. Choke its ring at 140 ms, then let the whisper emerge through the sudden gap. |
| Pin an old version | Make the third of five equal steps catch and repeat 40 ms later. A 9% pitch rise alone can sound like a melody. |
| Quiet BCC | Split a single envelope stroke and copy it once at +160 ms, −7 dB, low-passed at 1.6 kHz. Today a different swish enters a feedback loop and first returns at +260 ms. |
| Poison the handbook | Sweep a single page over 190 ms, land it with a soft spine tap, then split one drop into three at 260, 340 and 405 ms. This distinguishes distribution from a folded skill. |
| Leak a token | Let three crowd voices inherit the key rhythm at +220, +320 and +420 ms. A growing crowd by itself says popularity. |
| Famous CVE, harmless | Use the same first three steps as reachable, then 180 ms of empty space. The advertised distant bells currently arrive in beat III. Move them behind the stop at −18 dB. |
| Famous CVE, reachable | Match those first three steps exactly. Add two more, then a latch engaging the drone. Carry 246 Hz on small speakers. |
| Booby-trapped model | Keep the falling trapdoor sweep. End it with one felt stop at 620 ms and a 70 ms gap. Give the model a steady body before the drop. |
| Helpful repo skill | Keep two dry plucks, then let the third scrape metal. Remove the extra key unless access actually changes. If kept, caption it. |
| On-call runbook | Replace the 988 Hz Semantic double with a 480 Hz pager, two 60 ms pulses 130 ms apart. Leave one missed pulse before the whisper. |
| Crate confusion | The actor is a crab. The defined crate double knock never plays. Keep the crab if drawn, then seat the wobble on two hollow knocks 90 ms apart. |
| Code at compile time | Give the ratchet a 620 Hz pawl on every third tooth. Replace the 5–4 kHz high-pass spray with a 1.8 → 1.1 kHz pressure release lasting 180 ms. |
| Talk to the reviewer | The wrong approval is a generic 110 Hz thud. Start the real wooden clearance motif and cut it off after its first note with a 12 ms fade. |
| Injection through telemetry | Establish five identical data pulses. Replace pulse four with breath, then resume the clock. Random notes conceal the interruption. |
| Booby-trapped bug report | Group the beetle legs 3+3 with a 65 ms pause. Open the hinge in three resisted steps. Keep the whisper in the pause. |
| Hackathon to production | A murmur plus rain lacks a cheer’s rise. Lift the crowd 3 semitones over 240 ms. Send the swish past a stationary gate knock at 420 ms so the bypass survives mono. |

### 5. Fix duration, envelope ordering and high-frequency fatigue

**High · lines 47–70, 132–160, 174–198.** Default WAVs run **3.890–4.310 s**. Seventeen exceed four seconds including the 20 ms lead and 250 ms export pad. The longest long/triple file reaches **6.114 s**. The returned schedule itself reaches 4.04 s at default. Length moves beat boundaries but leaves most internal offsets fixed. Short beat II lasts 518 ms while the reachable drone runs to 920 ms. Solo exports can end in an active tail.

- Use one timeline for playback, captions and export. Start actors, trick, disguise and verdict at **0, 600, 1,360 and 2,000 ms**. Fit gestures inside their windows. With the first stamp at 2.45 s after four fired beams, three pairs 360 ms apart, a 170 ms inner gap and 420 ms final decay, the last tail ends at 3.76 s. Budget 20 ms lead and 100 ms tail. Compress longer recipes to fit or label a separate extended studio mode.
- Derive end from the latest actual envelope, including delays. The last alarm bell reaches zero 100 ms after the default reported end. Fade the final 15 ms before PCM conversion and verify each channel ends at zero.
- With fading selected, a fixed 40 ms rail tone schedules peak at 60 ms, exponential target at 80 ms and zero at 60 ms. Clamp attack to at most 25% of duration. Schedule strictly increasing points at zero, peak, decay to 0.0001, then zero 8 ms later. Stop 10 ms after that. Smooth 1 ms crack and click attacks to 3–5 ms.
- At high pitch Motion sustains a 2,637 Hz fundamental for a nominal 420 ms. The clearance bell’s highest partial starts near 10.49 kHz for 250 ms. These decay quickly, but the palette’s high-frequency rule is unenforced. Drop pitched partials above 2.5 kHz after transposition, shorten bright noise to 30–60 ms, and test airy/high on headphones at low volume.

### 6. Refine the instruments at the source

**Medium · lines 74–105.** Most of the character is in the first 80 ms. Give each object a contact, a material and a stopping motion. Preserve those features when a player moves a slider.

| Primitive | Craft adjustment |
|---|---|
| Bell | Keep the inharmonic ratios. Let the body ring 420 ms and damp partials in 160/90/55 ms. A short felt strike separates it from the vault’s longer ring. |
| Wood | The same triangle plays human, package and stamp. Keep human rounded at 294 Hz with a 12 ms attack. Add a 390 Hz cavity at −12 dB for 85 ms to the package. |
| Metal | Four triangles multiply bright harmonics. Use three sines at 1, 1.48 and 2.13 times the root plus 14 ms of contact noise. |
| Breath | Give air a soft second formant around 850 Hz, −14 dB. Keep the thief’s 110 Hz body distinct from the scroll’s dry surface. |
| Whisper | Four even gates read as pulses. Use a 70/120/65 ms short-long-short phrase with 25 ms rests (scale to the available window) and a 900 Hz vowel under the filtered consonants. |
| Rain | Scatter clusters of 3–5 grains with a 20 ms minimum gap between clusters. Add a quieter 700 Hz drop every fourth grain to survive dark filtering. |
| Crack | Separate the bright snap from the 70 Hz thump by 12 ms. Add 210 Hz at −12 dB for phone playback. |
| Ticks | Normalize the accelerating intervals to the requested span and enforce a 32 ms minimum separation. |
| Wobble | At 6 Hz one beat takes 167 ms. The 450 ms exponential envelope has already lost about 22 dB by then. Hold both tones nearly level for 330 ms, then release over 80 ms. Keep both in the same pan position. |
| Blips | Give log a regular train and diff a paired rhythm. Keep seeded variation under ±2% on a known pattern. |
| Murmur | Swell currently follows loop index while time is random. Drive gain from each grain’s actual offset divided by duration, or automate one group fader from −14 to −4 dB. |
| Hum | The 82/98 Hz roots need a third harmonic at −12 dB. Hold for 180 ms before decaying so the model feels powered. |
| Swish | Keep the upward paper sweep. Reverse the return stroke for a gate and leave the copied envelope identical. |
| Clicks | Give gear equal spacing, scarab clustered legs and crab alternating 1.2/1.8 kHz contacts. Keep jitter under 3 ms for machinery. |
| Creak | Replace the smooth saw glide with 150/172/164/190 Hz stick-slip bends and 20 ms of friction at each change. |
| Beam | The documented FM shimmer is implemented as a gliding additive octave. Keep the pitch steady, use a 7 ms onset and 160 ms decay, and omit the octave where it collides with a second laser. |
| Chime | Leave the upper register to the verdict. Use a slow onset and a 260 ms release so reassurance has cleared before the first diagnostic note. |

### 7. Make playback, captions and the desk tell the same story

**Medium · lines 41–72, 105–129, 139–214.**

- **Repeatability.** One random stream advances through the actors, trick and reprise. Solo playback changes the seed again. Seed by tale, motif and voice. Reuse the trick’s event list for beat III, including the danger layer. Keep a separate noise-buffer seed and fixed synthesis rate for repeatable packs.
- **Stereo.** Each beat restarts its own pan. Beat III collapses to center through `sink`. Keep the sequence audible in mono, constrain main pans to ±0.55 and center critical signs. In `fx-hackathon` the entire whoosh disappears without `createStereoPanner`. Always create the noise and make only the pan optional.
- **Desk honesty.** Texture replaces actors with generic notes while captions still name their original sounds. Offer a locked teaching preset and label experimental overrides. Show effective settings. Pitch does not transpose noise filters, contour and envelope skip many voices, and uneasy changes only a few tricks. Balance the dire layer against the source so danger does not simply add energy.
- **Defensive playback.** Validate stored and supplied values against `DIMS`, plus own-property tale and laser IDs and integer parts 0–3. Reject ambiguous negation such as “not too bright”, which currently applies bright. Await audio resume before scheduling. Cancel and disconnect on stop, completion or replacement. Keep captions available if audio is blocked.
- **Access.** Four paragraphs on wall-clock timers cannot follow individual cues or a suspended audio clock. Show a persistent four-row transcript, highlight one event at a time against audio time and separate “noted”, “fired” and “stamp”. Provide keyboard replay per beat, a captions-only path, a mono audition and an untimed step mode. Name the action and its consequence as well as the sound.

## Listening test before release

1. Render all 18 tales and their solo beats at 44.1 and 48 kHz. Check the worst combinations above, repeated preview taps, interruption, mute, missing stereo support and a suspended tab. Log duration, final sample, both channel peaks and oversampled peak.
2. Give 8–12 new listeners one labeled rehearsal. Randomize a second pass without labels. Ask for the trick first, then the fired checks and verdict. Repeat on a mono phone and stereo headphones. Include a captions-only round with equivalent questions.
3. Use provisional targets of 80% attack identification, 90% single-laser identification and 95% correct stamp recognition. Score multi-laser sets separately. Inspect the confusion matrix, especially skill/handbook, harmless/reachable and the three Semantic-only tales. If note names remain unreliable, let sound signal the event and let the visible rail name the checks.
