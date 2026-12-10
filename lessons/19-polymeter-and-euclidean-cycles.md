# 19. Build evolving grooves with polymeter and Euclidean cycles

[Workbook home](../README.md) · [Volume 5 classic groove labs](../labs/volume-5.md)

## Listen and transcribe

- **Euclidean timelines & polymeter.** In his landmark 2005 paper, Godfried Toussaint showed that distributing $k$ hits as evenly as possible across $n$ steps generates traditional timelines across the world—`E(3,8)` is Cuban tresillo, `E(5,8)` is cinquillo, `E(5,12)` is the West African bell, and `E(7,12)` spans Mediterranean and West African cycles. When you run tracks of *different step lengths* (polymeter, such as a 5-step percussion loop against a 16-step kick), the phase rotates every bar for 80 steps before repeating. Rehearse `rupak` (7-beat Hindustani cycle starting on the *empty* beat) and `five-over-four` to train your ear to hold two cycle lengths at once. [Godfried Toussaint, *The Euclidean Algorithm Generates Traditional Musical Rhythms* (PDF)](https://www.bridgesmathart.org/2005/bridges2005-47.pdf) · [Euclidean rhythm reference](https://en.wikipedia.org/wiki/Euclidean_rhythm) · [BeatForge exercise studies](/Users/cemergin/lab/beatforge/app/src/patterns/seed/exercise.json)
- **Jeff Mills, “The Bells” & Four Tet, “Love Cry.”** Study how hypnotic club tracks sustain tension over minutes using minimal drum parts, short repeating percussion cells, and subtle pitch/accent shifts against a steady 4/4 floor. [The Bells — Pikant PDF](</Users/cemergin/Desktop/Pikant/Jeff Mills - The Bells (Drum Pattern).pdf>) · [Love Cry — Pikant No. 88](</Users/cemergin/Desktop/Pikant/Four Tet - Love Cry (Drum Pattern No. 88).pdf>)

Listen to `five-over-four` and tap the 4-pulse kick with your foot until the 5-pulse upper line stops pulling your foot off the downbeat. Then open `rupak` and feel how starting a 7-beat cycle on an unaccented beat (*khali*) flips your sense of gravity. Write a short first pass from memory before opening the Pikant charts.

## Program the practice loop

**132 BPM, quarter-note pulse base · 4/4 · 16 steps of sixteenth notes**

This 16-step snapshot models a 3-step and 5-step Euclidean percussion conversation over a steady 4/4 techno floor. Steps are counted across the whole loop. `!` is an accent and `g` is a ghost. [Practice setup and grid conversion](../practice/setup.md)

| Voice | Active steps |
| --- | --- |
| Kick | `1!`, `5`, `9!`, `13` |
| Open hat | `3`, `7`, `11`, `15` |
| Cowbell | `1!`, `4`, `7`, `10!`, `13`, `16g` |
| Rim | `1`, `6g`, `11!`, `16g` |
| Low tom | `4g`, `9`, `14!` |

Hear how the Cowbell (`1, 4, 7, 10, 13, 16` — every 3 steps) and Rim (`1, 6, 11, 16` — every 5 steps) constantly cross the 4-step Kick anchor. On hardware, unlock true polymeter by setting those tracks to shorter step lengths!

| Device | How to build it |
| --- | --- |
| Digitakt II | Open **Page Setup (`[FUNC] + [PAGE]`) → Per Track**: leave Kick and Open hat at `16`, set Cowbell to `12`, and Rim to `5`. Set Master Length (`M.LEN`) to **`80`** ($\text{LCM}(5,16) = 80$) or `INF`—and whenever `M.LEN = INF`, set **`CH.LEN`** (e.g., `16` or `32`) so pattern changes still execute. To use the built-in Euclidean generator, **double-press `[TRIG]`**, toggle **`EUC` ON**, and set `PL1`, `RO1`, and `LEN` (bake to manual trigs via `[FUNC]` + `EUC` OFF). |
| Syntakt | Use **Per Track Scale** (`[FUNC] + [PAGE]`): Kick `16`, Open hat `16`, FM/percussion track `5` steps (trigs on `1, 3`), Rim `7` steps (trigs on `1, 4, 6`). Set `M.LEN` to `INF` with a finite `CH.LEN` (e.g., `32`) so the pattern evolves without locking out pattern changes. |
| Ableton Move | Put Kick/Hat in a 1-bar clip, and on a second track hold **`Loop` + `Shift` and turn the Wheel** to set a polymetric clip length in **1/16th-note increments** (e.g., `5/16` or `7/16`) directly on-device so it continuously rotates against the 4/4 floor. |

## Check by ear

Mute the Kick for two full bars and keep tapping quarter notes. When you unmute, check whether the rotating 3-step or 5-step percussion fooled your ear into shifting beat 1.

## Make a variation

Keep the exact same Kick and Open hat, but rotate the Cowbell by one step (`2!, 5, 8, 11!, 14`) and add a `1:4` or `4:4` conditional fill on the Low tom so a 1-bar pattern behaves like a 4-bar arrangement. [Practice log](../practice/session-log.md)
