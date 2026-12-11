# 19. Build evolving grooves with polymeter and Euclidean cycles

[Workbook home](../README.md) · [Volume 5 classic groove labs](../labs/volume-5.md)

## Listen and transcribe

- **Euclidean timelines & polymeter.** In his landmark 2005 paper, Godfried Toussaint showed that distributing `k` hits as evenly as possible across `n` steps generates traditional timelines across the world—`E(3,8)` is Cuban tresillo, `E(5,8)` is cinquillo, `E(5,12)` is the South African Venda / Central African Aka / Cuban *Abakuá* 5-stroke bell (`1, 4, 6, 9, 11`), and `E(7,12)` is the West African standard bell (*Agbekor / Bembé*). When you run tracks of *different step lengths* (polymeter, such as a 5-step percussion loop against a 16-step kick), the phase rotates every bar for 80 steps (`LCM(5, 16) = 80`) before repeating. Rehearse `rupak` (7-beat Hindustani cycle starting on the *empty* beat *khali*) and `five-over-four` to train your ear to hold two cycle lengths at once. [Godfried Toussaint, *The Euclidean Algorithm Generates Traditional Musical Rhythms* (PDF)](https://www.bridgesmathart.org/2005/bridges2005-47.pdf) · [Euclidean rhythm reference](https://en.wikipedia.org/wiki/Euclidean_rhythm) · [BeatForge exercise studies](https://github.com/cemergin/beatforge/blob/main/app/src/patterns/seed/exercise.json)
- **Jeff Mills, “The Bells” & Four Tet, “Love Cry.”** Study how hypnotic club tracks sustain tension over minutes using minimal drum parts, short repeating percussion cells, and subtle pitch/accent shifts against a steady 4/4 floor.

Listen to `five-over-four` and tap the 4-pulse kick with your foot until the 5-pulse upper line stops pulling your foot off the downbeat. Then open `rupak` and feel how starting a 7-beat cycle on an unaccented beat (*khali*) flips your sense of gravity. Write a short first pass from memory before opening the study notes.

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
| Digitakt II | Open **Page Setup (`[FUNC] + [PAGE]`) → Per Track**: leave Kick and Open hat at `16`, set Cowbell to `12`, and Rim to `5`. Because `LCM(16, 12, 5) = 240` (15 bars), set Master Length (`M.LEN`) to **`240`** (or `INF` with a finite **`CH.LEN`** such as `16` or `32` so pattern changes still execute; if you keep Cowbell at `16` instead of `12`, `LCM(16, 5) = 80`). To use the built-in Euclidean generator, **double-press the `[TRIG]` parameter page key**, toggle **`EUC` ON**, and set `PL1`, `RO1`, and `LEN` (editable on the Euclidean page in Per Track mode; bake to manual trigs via `[FUNC]` + `EUC` OFF). |
| Syntakt | Syntakt (OS 1.30+) includes the exact same **Euclidean Sequence Generator**: set **Per Track Scale** (`[FUNC] + [PAGE]`), double-press the **`[TRIG]` parameter page key**, toggle **`EUC` ON**, and dial `PL1=2, LEN=5` (`1, 3`) on an FM/percussion track and `PL1=3, LEN=7` (`1, 4, 6`) on Rim (bake via `[FUNC]` + `EUC` OFF). Set `M.LEN = INF` with a finite `CH.LEN` (e.g., `32`). |
| Ableton Move | Put Kick/Hat in a 1-bar clip, and on a second track hold **`Loop` + `Shift` and turn the Wheel** to set a polymetric clip length in **1/16th-note increments** (e.g., `5/16` or `7/16`) directly on-device so it continuously rotates against the 4/4 floor. |

## Check by ear

Mute the Kick for two full bars and keep tapping quarter notes. When you unmute, check whether the rotating 3-step or 5-step percussion fooled your ear into shifting beat 1.

## Make a variation

Keep the exact same Kick and Open hat, but rotate the Cowbell right by one step—wrapping `16g → 1g` (`1g, 2!, 5, 8, 11!, 14`)—and add a `1:4` or `4:4` conditional fill on the Low tom so a 1-bar pattern behaves like a 4-bar arrangement. [Practice log](../practice/session-log.md)

**Connected groove labs:** [86. A Guy Called Gerald (“Voodoo Ray”)](../labs/volume-5.md#lab-86) · [87. Jeff Mills (“The Bells”)](../labs/volume-5.md#lab-87) · [90. Four Tet (“Love Cry”)](../labs/volume-5.md#lab-90)
