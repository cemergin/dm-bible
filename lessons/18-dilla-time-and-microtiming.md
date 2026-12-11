# 18. Feel Dilla time and unquantized microtiming

[Workbook home](../README.md) · [Volume 5 classic groove labs](../labs/volume-5.md)

## Listen and transcribe

- **Unquantized hip-hop & “drunk” feel.** In *Dilla Time*, Dan Charnas traces how J Dilla combined straight and swung subdivisions simultaneously—pushing snares slightly ahead of the beat while dragging kicks or hats behind it, rather than applying one uniform swing percentage to the whole kit. Rehearse `lofi-hiphop-standard` and `boom-bap`, then experiment with offsetting only one lane at a time. [Dan Charnas, *Dilla Time*](https://dillatime.com/) · [*Dilla Time* overview (Wikipedia)](https://en.wikipedia.org/wiki/Dilla_Time) · [Attack Magazine — DAW & Drum Machine Swing](https://www.attackmagazine.com/technique/passing-notes/daw-drum-machine-swing/) · [BeatForge internet-born studies](https://github.com/cemergin/beatforge/blob/main/app/src/patterns/seed/internet-born.json)
- **James Brown, “Funky Drummer” & Bernard Purdie, “The Purdie Shuffle.”** Before samplers existed, Clyde Stubblefield and Bernard Purdie built deep pocket from dynamic contrast (ultra-quiet ghost snares against firm backbeats) and subtle micro-rub between hat and snare.

Listen to `lofi-hiphop-standard` first (try **Hide grid** in the drum machine), then drag the Swing slider from `50%` up to `62%` while nodding your head to the snare. Notice the difference between *uniform swing* (where every even 16th moves together) and *per-voice friction* (where the hat drags while the snare stays dry and slightly early). Write a short first pass by ear before opening the study notes.

## Program the practice loop

**88 BPM, quarter-note pulse base · 4/4 · 16 steps of sixteenth notes**

This is an original exercise for practicing independent lane feel. Steps are counted across the whole loop. `!` is an accent and `g` is a ghost. [Practice setup and grid conversion](../practice/setup.md)

| Voice | Active steps |
| --- | --- |
| Kick | `1!`, `8g`, `10`, `11!` |
| Snare | `5!`, `13!` |
| Ghost snare | `8g`, `15g`, `16g` |
| Closed hat | `1`, `3g`, `5`, `7g`, `9`, `11g`, `13` |
| Open hat | `15` |

Program the grid straight first so you hear the bare architecture. Then on your hardware, nudge the Snare slightly *early* (`-2/384` to `-5/384` on Elektron), nudge the Kick on step `10` slightly *late* (`+4/384` to `+10/384`), and leave the Closed hat straight—or nudge only the offbeat hats late.

| Device | How to build it |
| --- | --- |
| Digitakt II | In Grid Recording mode, hold **`[TRIG] + [LEFT]/[RIGHT]`** (no `[FUNC]`) to adjust microtiming in `1/384`-bar ticks. Keep Pattern Swing (`[TEMPO]` menu, knob E) at `50%` and Live Recording `QUANTIZE` off so you control push-pull per voice: Snare early (`-2/384` to `-5/384`), syncopated Kicks late (`+4/384` to `+10/384`), and ghost snares at low velocity. |
| Syntakt | Same `[TRIG] + [LEFT]/[RIGHT]` microtiming workflow (`1/384` ticks) with Pattern Swing at `50%`. Shorten the closed hat decay on steps `3, 7, 11` with parameter locks so the unaccented hats sit behind the snare transient. |
| Ableton Move | Move records live pad input **unquantized by default** (there is no Record Quantize switch to turn off; simply avoid pressing `Shift + Step 16` after recording). Play the Closed hat straight first, then overdub Kick and Snare live slightly behind or ahead—or refine individual steps with **Note Nudge** (`hold step + Left/Right Arrow`). |

## Check by ear

Record four bars, then enable the straight quarter-note **Click** (or clap a strict metronome) on playback: verify that the Snare lands consistently ahead of beats 2 and 4 without the downbeat of bar 2 or bar 5 ever drifting.

## Make a variation

Flip the tension: push the Kick slightly early on steps `10` and `11` while dragging the Snare slightly late on `5` and `13`. Notice how pushing the kick creates urgency while dragging the snare creates heavy, laid-back weight. [Practice log](../practice/session-log.md)

**Connected groove labs:** [81. James Brown (“Funky Drummer”)](../labs/volume-5.md#lab-81) · [82. Bernard Purdie (“The Purdie Shuffle”)](../labs/volume-5.md#lab-82) · [85. Daft Punk (“Revolution 909”)](../labs/volume-5.md#lab-85)
