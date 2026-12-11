# 13. Make a backbeat from layered voices

[Workbook home](../README.md) · [Volume 4 classic groove labs](../labs/volume-4.md)

## Listen and transcribe

- **Iqa‘ maqsum.** Say and play the low and high strokes, leaving space for optional embellishment. Use `maqsoum` as the BeatForge practice version. [MaqamWorld audio and notation](https://maqamworld.com/en/iqaa/maqsum.php) · [BeatForge Arabic rhythm studies](https://github.com/cemergin/beatforge/blob/main/app/src/patterns/seed/arabic-swana.json)
- **Frankie Knuckles, “The Whistle Song.”** Transcribe the house pulse and the snare/clap roles separately. Hear what the two layers do together and how the shuffle sits against the kick. [Released recording](https://www.youtube.com/watch?v=jH2nU1spf_g)

Recite the structural skeleton (*asas* in Arabic *iqa‘* terminology; *sade* in Ottoman *usûl*) of *iqa‘ maqsum* aloud using **`Dum · Tak · · · Tak · Dum · · · Tak · · ·`** (using bilateral *usûl vurma* knee-tapping: **right knee on *Dum*, left knee on *Tak*, lifted hand on *sakta*/*es* silences** — note that on a darbuka both *Dum* and *Tak* are right-hand strokes while *Ka* is left-hand). Then hear how adding embellishment (*tazyin* / *velvele* ghost strokes in the gaps) increases density without moving the structural pillars. Open `maqsoum` in the drum machine to practice with the recited syllable lane before moving to Frankie Knuckles’ “The Whistle Song,” comparing the kick first and then the layered snare and clap in the recorded mix.

Write a short first pass by ear before checking the worked grid. Note the part, the first hit you could follow, and any detail that changes your interpretation.

## Program the practice loop

**116 BPM, quarter-note pulse base · 4/4 · 16 steps of sixteenth notes**

This is an original exercise. Steps are counted across the whole loop. `!` is an accent and `g` is a ghost. [Practice setup and grid conversion](../practice/setup.md)

| Voice | Active steps |
| --- | --- |
| Kick | `1!`, `5`, `9`, `13` |
| Snare | `5!`, `13!` |
| Clap | `5`, `13` |
| Hat | `3`, `7`, `11`, `15` |
| Quiet rim | `12g` |

Record snare only, clap only, and both layers. Keep the kick and hat the same. In a fourth pass move only the clap slightly late and compare the shape of the combined attack. Because none of these three boxes has a built-in polarity-invert switch, test phase cancellation by loading an externally phase-inverted copy of one sample (or comparing two contrasting snare/clap samples) with placement held steady.

| Device | How to build it |
| --- | --- |
| Digitakt II | Put snare and clap on separate tracks. Nudge the clap trigs together by the same small amount, then reset them before comparing an externally phase-inverted sample copy or alternate clap sample (Digitakt II has no on-device polarity invert switch). |
| Syntakt | Place snare and `CP VINTAGE` clap on separate analog drum tracks (`9–11`), or trigger both cleanly together via `PATTERN → TRACK RELATIONS` **Track Layering** (OS 1.40+). Start with matched timing and change only clap envelope or microtiming in the copy. |
| Ableton Move | Use separate Drum Rack pads. Use **Note Nudge** (`hold step + Left/Right Arrow`) on the two clap steps with Set Groove off — distinct from Drum Sampler’s `Sample Start` — and leave kick and snare untouched. |

## Check by ear

A good layer should still sound on the intended backbeat. If you hear a flam, the time offset has become a second attack. If the transient gets weaker when the layers are stacked, compare their levels or polarity before increasing volume.

## Make a variation

Make an alternate sequence where only the second backbeat has a layered clap and explain whether that changes the direction of the phrase. [Practice log](../practice/session-log.md)

**Connected groove labs:** [17. Planet Rock / Clear / Lose Control](../labs/volume-4.md#lab-17) · [18. Joe Smooth / Hardrive](../labs/volume-4.md#lab-18) · [65. Logic](../labs/volume-4.md#lab-65) · [66. Mantronix](../labs/volume-4.md#lab-66) · [67. Newcleus](../labs/volume-4.md#lab-67) · [68. Bronski Beat](../labs/volume-4.md#lab-68) · [69. The Controllers](../labs/volume-4.md#lab-69)
