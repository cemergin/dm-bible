# Practice setup

Keep one untouched practice pattern and record your comparisons in a copy.

## Read the workbook’s practice grids

- Numbers are one-based positions in the whole loop. On a 16-button page, global step 17 is button 1 on page 2.
- A plain number is a normal hit, `!` is an accent, and `g` is a ghost. Start near velocities 78, 108, and 35 respectively, then adjust to the sound and playback level. A blank position is silent.
- The recipe always states the quarter-note tempo and length of one grid step. At 120 BPM a sixteenth is 125 ms, a thirty-second is 62.5 ms, and an eighth-note triplet is about 166.7 ms.
- The exercises are original practice patterns; the study notes supply the rhythmic breakdown for the recording. Keep your own pattern, the workbook grid, and the recording version distinct in your notes.

## Set up the three machines

| Grid | Digitakt II (OS 1.17) and Syntakt (OS 1.42) | Ableton Move (2.1+ standalone) |
| --- | --- | --- |
| Sixteenth notes | Use `1X` speed. In Per Pattern mode set the stated step length (`Page Setup` on Digitakt II; `Scale` on Syntakt). | Select `1/16` Step Grid. When a chapter uses an odd meter, set the Set meter before creating the clip on Move 2.1 or later. |
| Eighth notes | Use `1/2X` with the same project tempo. | Select `1/8` or program every other position on a `1/16` grid. |
| Eighth-note triplets | Use `3/4X`. One 4/4 bar has 12 steps. | Select `1/8t`. Count active positions in order, since some step buttons are skipped in a triplet grid. |
| Thirty-second notes | Use `2X`. One 4/4 bar has 32 steps. | Select `1/32` and navigate the two pages of the bar. |
| Individual cycles | Use Per Track mode. Log each track’s length and speed, plus `M.LEN` (Master Length) — note that `M.LEN` and `CH.LEN` always count in `1X` sixteenth-note steps regardless of individual track speed multipliers. **Important:** whenever `M.LEN = INF`, set `CH.LEN` (e.g., `16`, `32`, or `64`) to a finite value so queued pattern changes still execute. | Hold **`Loop` + `Shift` and turn the Wheel** to set polymetric clip lengths in `1/16` increments (e.g., `5/16` or `7/16`) directly on-device, or write out one shared cycle. |

**Microtiming, swing, and device rules:**
- **Elektron microtiming:** In Grid Recording mode, hold **`[TRIG]` + `[LEFT]`/`[RIGHT]`** (no `[FUNC]`). Resolution is **`1/384` of a bar** (24 ticks per 16th-note step; range `-23/384` to `+23/384`). Keep real-time Live Recording quantization (`QUANTIZE`) OFF when playing unquantized parts.
- **Move Note Nudge & velocity:** Hold a step button and press **`Left`/`Right Arrow`** (`10%` of a step; hold **`Shift` + Arrow** for `1%`) to shift note timing — distinct from Drum Sampler’s **`Sample Start`**, which trims audio. Hold a step button and turn the **Volume encoder** for per-step velocity. Move does **not** auto-quantize live pad recording; post-recording quantization uses **`Shift + Step 16`**.
- **Swing equivalence:** Digitakt II and Syntakt Pattern Swing (`[TEMPO]` menu, knob E) delays even-numbered steps on a **`50%–80%`** scale (`50%` = straight, `66.7%` = full triplet; to swing 8th notes with Pattern Swing, run at `1/2X`!). Ableton Move’s **Set Groove (`Shift + Step 7`)** is global to the Set and applies **16th-note swing only**: `0%` = straight, `100%` = full 16th-note triplet, and values **above `100%`** exaggerate timing further (`Elektron 60–64%` ≈ `Move 60–84%`). To swing 8th notes on Move, use **Note Nudge** on steps `3, 7, 11, 15` (`+67%` of a 16th) or halve tempo.
- **Mutes, choking & resampling:**
  - **Ableton Move (4 tracks max):** Mute individual pads inside a Drum Rack with **`Hold Mute + press Pad`**. Enable Move’s single Drum Rack choke group per pad inside Drum Sampler’s **`Filter & Setup`** bank (select pad → highlight Drum Sampler icon with Wheel → hold **`Shift` + press/turn Wheel** to switch to `Filter & Setup` → turn **`Choke`** ON, or start from the built-in **`Choke Kit`** template). Move 2.1+ bounces a MIDI clip to an audio slot or Drum Rack pad via **`Copy` clip in Session Mode → `Paste`** (`Shift + Paste` for audio-to-audio).
  - **Syntakt (OS 1.42):** Analog drum machines (including `CP VINTAGE` clap) run on Tracks `9–11`; analog hi-hats (`HH BASIC`/`HH LAB`) run on Track `12`. Use **`PATTERN → TRACK RELATIONS`** (OS 1.40+) for both **Track Choking** (e.g. Track 12 + a digital track `1–8`) and **Track Layering**. Syntakt cannot record or resample audio on-device (use Digitakt II internal resampling, Move 2.1 bounce, or an external recorder/DAW).

Use the official references for controls and firmware. [Digitakt II OS 1.17](https://www.elektron.se/media/2026/10/Digitakt-2-User-Manual_ENG_OS1.17_260930.pdf) · [Syntakt OS 1.42](https://www.elektron.se/media/2026/10/Syntakt-User-Manual_ENG_OS1.42_260930.pdf) · [Move manual](https://www.ableton.com/en/move/manual/) · [Move release notes](https://www.ableton.com/en/release-notes/move-1/)

## Save a practice take

Keep a dry playback, a variation, and a short spoken or clapped pass. Name the device, OS, tempo and beat unit, loop length, and one thing you changed. Record actual playback from your device when comparing timing. The [practice log](session-log.md) has a repeatable form.
