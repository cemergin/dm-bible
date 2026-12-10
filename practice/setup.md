# Practice setup

Open the [Pikant legend guide](pikant-legend.md) before using a song chart. Keep one untouched practice pattern and record your comparisons in a copy.

## Read the workbook’s practice grids

- Numbers are one-based positions in the whole loop. On a 16-button page, global step 17 is button 1 on page 2.
- A plain number is a normal hit, `!` is an accent and `g` is a ghost. Start near velocities 78, 108 and 35 respectively, then adjust to the sound and playback level. A blank position is silent.
- The recipe always states the quarter-note tempo and length of one grid step. At 120 BPM a sixteenth is 125 ms, a thirty-second is 62.5 ms, and an eighth-note triplet is about 166.7 ms.
- The exercises are original practice patterns. The linked Pikant chart supplies the transcribed or adapted recording study. Keep your own pattern, the chart version, and the recording version in your notes.

## Set up the three machines

| Grid | Digitakt II and Syntakt | Move in standalone mode |
| --- | --- | --- |
| Sixteenth notes | Use 1X speed. In Per Pattern mode set the stated step length. Digitakt II calls the menu Page Setup and Syntakt calls it Scale. | Select 1/16 Step Grid. When a chapter uses an odd meter, set the Set meter before creating the clip on Move 2.1 or later. |
| Eighth notes | Use 1/2X with the same project tempo. | Select 1/8 or program every other position on a 1/16 grid. |
| Eighth-note triplets | Use 3/4X. One 4/4 bar has 12 steps. | Select 1/8t. Count active positions in order, since some step buttons are skipped in a triplet grid. |
| Thirty-second notes | Use 2X. One 4/4 bar has 32 steps. | Select 1/32 and navigate the two pages of the bar. |
| Individual cycles | Use Per Track mode. Log each track’s length and speed, plus `M.LEN` (Master Length). **Important:** whenever `M.LEN = INF`, set `CH.LEN` (Change Length, e.g., `16`, `32`, or `64`) to a finite value so queued pattern changes still execute. | Hold **`Loop` + `Shift` and turn the Wheel** to set polymetric clip lengths in 1/16th-note increments (e.g., `5/16` or `7/16`) directly on-device, or write out one shared cycle. |

**Microtiming & swing equivalence:**
- **Elektron microtiming:** Hold **`[TRIG]` + `[LEFT]`/`[RIGHT]`** (no `[FUNC]`). Resolution is **`1/384` of a bar** (24 ticks per 16th-note step; range `-23/384` to `+23/384`).
- **Swing scale:** Digitakt II and Syntakt use MPC-style **`50%–80%`** (`50%` = straight, `66.7%` = full 16th triplet). Ableton Move’s Set Groove (`Shift + Step 7`) is **global to the Set** and uses **`0%–100%`** (`0%` = straight, `100%` = full triplet; so Elektron `60–64%` ≈ Move `60–84%`).

Start with swing or Groove off and avoid real-time quantization for notes you deliberately nudge. If copying patterns adds duplicate notes, listen through the whole loop before entering the variations. On Syntakt use only the analog or digital tracks that support the selected Machine, and use `PATTERN → TRACK RELATIONS` (OS 1.40+) for track choking. On Move each Drum Rack supports **one choke group** (`Shift` + Pad → `Choke`); use additional tracks for roles you need to mute independently.

Use the official references for controls and firmware. [Digitakt II OS 1.17](https://www.elektron.se/media/2026/10/Digitakt-2-User-Manual_ENG_OS1.17_260930.pdf) · [Syntakt OS 1.42](https://www.elektron.se/media/2026/10/Syntakt-User-Manual_ENG_OS1.42_260930.pdf) · [Move manual](https://www.ableton.com/en/move/manual/) · [Move release notes](https://www.ableton.com/en/release-notes/move-1/)

## Save a practice take

Keep a dry playback, a variation, and a short spoken or clapped pass. Name the device, OS, tempo and beat unit, loop length, and one thing you changed. Record actual playback from your device when comparing timing. The [practice log](session-log.md) has a repeatable form.
