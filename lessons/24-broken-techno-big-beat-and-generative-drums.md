# 24. Program broken techno, big beat, and generative probability

[Workbook home](../README.md) · [Volume 6 classic groove labs](../labs/volume-6.md)

## Listen and transcribe

- **Modern electronic beat architecture (MusicRadar *Beat Building* series).** Compare how seven distinct club idioms bend the same 16-step drum machine grid:
  - **Broken UK Techno** (removing the 4/4 kick for off-grid industrial tension): [How to make broken UK techno](https://www.musicradar.com/news/beat-building-how-to-make-broken-UK-techno)
  - **Berlin Techno & Classic House** (909 dynamics, rolling sub-rumble, offbeat hat decay): [Berlin techno](https://www.musicradar.com/news/beat-building-how-to-make-berlin-techno-beat) · [Classic house](https://www.musicradar.com/news/beat-building-how-to-make-classic-house)
  - **Electro & Big Beat** (808 syncopation vs. heavily compressed acoustic breakbeat hybrids): [Electro](https://www.musicradar.com/news/beat-building-how-to-make-an-electro-beat) · [Big beat](https://www.musicradar.com/news/beat-building-how-to-build-a-big-beat-beat)
  - **Reggaeton & Lo-Fi Hip-Hop** (3+3+2 club propulsion vs. dusty unquantized swing): [Reggaeton](https://www.musicradar.com/news/beat-building-how-to-produce-a-reggaeton-beat) · [Lo-fi hip-hop](https://www.musicradar.com/news/beat-building-how-to-make-lo-fi-hip-hop-beat)
- **Generative & probabilistic drum programming (Ned Rush / Ableton).** Instead of manually micro-editing 64 bars of IDM fills, write a tight 1-bar core, assign **Chance / Probability** to ghost notes and rapid stutters, add **random per-hit modulation** (pitch, decay, filter), and curate the best evolving bars. [Complex drum programming with Ned Rush (Ableton)](https://www.ableton.com/en/blog/complex-drum-programming-with-ned-rush/)

Audition `uk-garage-2step` or `boom-bap` in the drum machine, then experiment with the **Ghost chance** slider in the player below to hear how probabilistic ghost hits turn a static 1-bar loop into a living, non-repeating groove. Write a short first pass by ear before checking the worked grid.

## Program the practice loop

**132 BPM, quarter-note pulse base · 4/4 · 16 steps of sixteenth notes**

This original **Broken UK Techno** exercise drops the four-on-the-floor kick in favor of a heavy syncopated low-end anchor (`1!, 7!, 11`) under industrial metallic hats and probabilistic ghost percussion. Steps are counted across the whole loop. `!` is an accent and `g` is a ghost. [Practice setup and grid conversion](../practice/setup.md)

| Voice | Active steps |
| --- | --- |
| Kick | `1!`, `7!`, `11` |
| Snare | `5!`, `13` |
| Ghost snare | `4g`, `8g`, `10g`, `15g`, `16g` |
| Closed hat | `1`, `3`, `6g`, `7`, `9`, `11`, `14g`, `15` |
| Open hat | `3`, `11` |
| Low tom | `4g`, `12!`, `16g` |

Start with **Ghost chance** at `100%` (deterministic) to hear the full written density. Then lower **Ghost chance** to `45–65%` in the drum machine so the core Kick (`1, 7, 11`) and Snare (`5, 13`) stay locked while the ghost snares and offbeat fills mutate organically every bar.

| Device | How to build it |
| --- | --- |
| Digitakt II | Lock the core Kick (`1, 7, 11`) and Snare (`5, 13`) at `100%` probability. Set Ghost snare and Low tom trigs to `35–60%` `PROB` (or `PRE` / `/PRE` trig conditions) and route a **Random LFO in `HOLD` mode** to Filter Cutoff or Decay so every hit shifts timbre. Resample 16 bars and keep the best 2-bar accidents. |
| Syntakt | Same `PROB` + `Random HOLD LFO` workflow mapped directly to analog/digital synth parameters (Snare Snap, Decay, FM Mod). Use the analog FX track's drive and resonant filter to glue the broken-techno kit together. |
| Ableton Move | Program the dry core in Clip 1, duplicate into Clips 2 and 3 with alternate ghost/tom fills, and transfer the Set into Live (via Ableton Cloud or Move Manager) to add MIDI Chance and Expression Control modulation (Ned Rush's workflow). |

## Check by ear

Enable the quarter-note **Click** while running the pattern with probabilistic ghosts active. Even as the ghost snares and toms mutate randomly from bar to bar, the syncopated Kick (`1, 7, 11`) and Snare (`5, 13`) should keep your downbeat rock solid across 8 unbroken bars.

## Make a variation

Flip the broken-techno skeleton into **Big Beat** at 112 BPM: move the Kick to `1!, 3, 11!, 14g`, accent the Snare heavily on `5!, 13!`, push Swing to `58%`, and add a 16th-note Ghost snare roll on `15g, 16g` set to `50%` probability. [Practice log](../practice/session-log.md)
