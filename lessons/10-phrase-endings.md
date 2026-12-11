# 10. Give a cycle a clear ending

[Workbook home](../README.md) · [Volume 3 classic groove labs](../labs/volume-3.md)

## Listen and transcribe

- **Central Javanese ketawang.** Follow the phrase punctuation in “Puspawarna,” then rehearse with BeatForge’s `ketawang` sketch. Track the gong’s return before assigning a machine voice to each role. [University of Michigan study and performance](https://ii.umich.edu/cseas/news-events/news/search-news/vanderbeek-on-ketawang-puspawarma.html) · [BeatForge Southeast Asian studies](https://github.com/cemergin/beatforge/blob/main/app/src/patterns/seed/gamelan-southeast-asia.json)
- **Kraftwerk, “Spacelab.”** Build a plain phrase followed by one of the alternate conclusions. Compare a recurring ending with the change into the middle section.

In “Puspawarna,” notice that Javanese *ketawang* is **end-weighted (*gongan*)**: the deep *gong ageng* closes the cycle on beat 16 rather than opening on beat 1. Tap through a full phrase without forcing Western beat-1 barlines over the performance, separating sound length from placement. In Kraftwerk’s “Spacelab,” identify the base and alternate endings, then listen through one ending into the middle section.

Write a short first pass by ear before checking the worked grid. Note the part, the first hit you could follow, and any detail that changes your interpretation.

## Program the practice loop

**100 BPM, quarter-note pulse base · 4/4 · 64 steps of sixteenth notes**

This is an original exercise. Steps are counted across the whole loop. `!` is an accent and `g` is a ghost. [Practice setup and grid conversion](../practice/setup.md)

| Voice | Active steps |
| --- | --- |
| Low marker | `1!`, `25`, `49` |
| Tick | `3g`, `7g`, `11g`, `15g`, `19g`, `23g`, `27g`, `31g`, `35g`, `39g`, `43g`, `47g`, `51g`, `55g`, `59g`, `63g` |
| Main drum | `5`, `13`, `21`, `29`, `37`, `45`, `53`, `61` |
| Ending tone | `59`, `62g`, `64!` |

Play three plain bars and one ending bar. In the plain version mute the ending tone. In the second version let it enter only on the fourth bar. Make a third version that removes the main drum at step 61. Listen for whether anticipation or the final event makes the boundary legible.

| Device | How to build it |
| --- | --- |
| Digitakt II | Set 64 steps for the explicit version. For a compact conditional version, put the Ending tone (`59→11, 62g→14g, 64!→16!`) on a 16-step track with **`4:4`** trig conditions and put **`4̅:̅4̅` (`NOT 4:4`)** on Main drum step `13` for version 3. Because `Low marker` (`1!, 25, 49`) hits both Bar 1 and Bar 4 on step `1`, keep `Low marker` at **64 steps in Per Track mode** (or simplify it to `1!, 33` using `1:2` on a 16-step track). |
| Syntakt | Same Per-Track hybrid (`Low marker` at 64 steps, Ending tone at 16 steps with `4:4`, Main drum step `13` with `4̅:̅4̅` on OS 1.40+) compared against a written-out 64-step pattern. Let the ending tone have enough decay to cut over the drums. |
| Ableton Move | Make a four-bar clip. Keep the ending tones inside bar 4 for the written-out version. Save a plain four-bar clip and launch each version from the same scene boundary. |

## Check by ear

Without seeing the playhead, indicate when the phrase is about to turn. Check each version twice. If the cue only works when exaggerated, bring the level back down and try giving it space by removing a nearby hit.

## Make a variation

Make an ending that sounds conclusive and another that invites the next section. Limit the changes to the final bar and retain the first three bars. [Practice log](../practice/session-log.md)

**Connected groove labs:** [14. YMO (“1000 Knives”)](../labs/volume-3.md#lab-14) · [55. Kraftwerk (“Radioactivity”)](../labs/volume-3.md#lab-55) · [56. Loose Ends](../labs/volume-3.md#lab-56)
