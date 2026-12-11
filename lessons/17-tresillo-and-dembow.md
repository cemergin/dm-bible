# 17. Ride the 3+3+2 tresillo across global club music

[Workbook home](../README.md) · [Volume 5 classic groove labs](../labs/volume-5.md)

## Listen and transcribe

- **The 3+3+2 tresillo family.** From Cuban habanera and West African timelines to Jamaican dancehall, reggaetón, Brazilian baile funk, West African Afrobeats, and South African Amapiano, the `3+3+2` grouping (`E(3,8)` in Euclidean notation) and its syncopated cousins drive global club music. Rehearse `reggaeton-dembow`, `baile-funk-tamborzao`, `afrobeats-naija` (West African `3+3+2`), and `amapiano-groove` (South African syncopated log-drum shuffle) in the drum machine, noticing how the feel shifts depending on which voice carries the accent. [Tresillo rhythm overview](https://en.wikipedia.org/wiki/Tresillo_(rhythm)) · [Godfried Toussaint, *The Euclidean Algorithm Generates Traditional Musical Rhythms* (PDF)](https://www.bridgesmathart.org/2005/bridges2005-47.pdf) · [BeatForge Caribbean studies](https://github.com/cemergin/beatforge/blob/main/app/src/patterns/seed/caribbean.json)
- **Marvin Gaye, “Sexual Healing.”** Study how a sparse Roland TR-808 clave, rim, and kick carve out a hypnotic tresillo-inflected pocket without ever rushing the tempo. [Recording](https://www.youtube.com/watch?v=rjlSiASsUIs)

Tap a steady four-on-the-floor quarter note with your foot while clapping `1 · · 4 · · 7 ·` across every eight steps (`1, 4, 7` and `9, 12, 15` in a 16-step bar). Compare `reggaeton-dembow` (where the snare answers the kick on `4, 7, 12, 15`) with `baile-funk-tamborzao` (where the low tom/kick drives the 3+3+2 contour).

Write a short first pass by ear before checking the worked grid. Notice how little is actually playing on beats 2 and 4 in Marvin Gaye’s 808 groove compared to a standard rock backbeat.

## Program the practice loop

**102 BPM, quarter-note pulse base · 4/4 · 16 steps of sixteenth notes**

This is an original exercise built on the `3+3+2` tresillo engine. Steps are counted across the whole loop. `!` is an accent and `g` is a ghost. [Practice setup and grid conversion](../practice/setup.md)

| Voice | Active steps |
| --- | --- |
| Kick | `1!`, `5`, `9!`, `13` |
| Snare | `4!`, `7`, `12!`, `15` |
| Rim | `1`, `4g`, `7`, `9`, `12g`, `15` |
| Shaker | `1`, `3g`, `5`, `7g`, `9`, `11g`, `13`, `15g` |
| Low tom | `7`, `14g`, `15!` |

Start with only Kick and Snare so you feel the dembow push-pull against a steady quarter-note anchor. Bring in the Rim to double the `3+3+2` cell, then mute the Kick for one bar and keep stepping quarters.

| Device | How to build it |
| --- | --- |
| Digitakt II | Put Kick, Snare, Rim, Shaker, and Low tom on separate tracks. Use velocity locks on the ghost shaker steps (`3, 7, 11, 15`) and a gentle high-pass filter on the rim so it cuts cleanly through the snare. |
| Syntakt | Pair an analog BD with a snappy SD and short metallic shaker. Hold `[TRIG] + [RIGHT]` on Snare steps `4` and `12` to nudge them slightly late (`+2/384` to `+4/384` microtiming) and hear the groove lean back like dancehall. |
| Ableton Move | Program Kick and Snare in one Drum Rack clip, then duplicate the clip and **clear (toggle off) Kick steps `5` and `13`** to turn the dembow skeleton into a stripped Afrobeats/clave pocket. |

## Check by ear

When you mute the Kick, the Snare on `4, 7, 12, 15` should still imply the missing downbeats without your foot drifting onto step `4` as a new beat 1.

## Make a variation

Move the Kick off the quarter notes to `1!, 4, 7, 11, 15` (a full baile-funk / tresillo low-end contour) while keeping the Shaker steady. Compare how the center of gravity shifts when the low end joins the syncopation. [Practice log](../practice/session-log.md)

**Connected groove labs:** [83. Marvin Gaye (“Sexual Healing”)](../labs/volume-5.md#lab-83) · [84. Daft Punk (“Da Funk”)](../labs/volume-5.md#lab-84)
