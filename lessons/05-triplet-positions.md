# 5. Find all three positions

[Workbook home](../README.md) · [Volume 2 classic groove labs](../labs/volume-2.md)

## Listen and transcribe

- **Afro-Cuban compound-time bell practice.** Play a bell part from the Cuban lesson in *Braiding Rhythms*, with a separate foot pulse. Use `bembe` as another compound-time practice loop. [Folkways lessons](https://folkways.si.edu/braiding-rhythms-the-role-of-bell-patterns-in-west-african-and-afro-caribbean-music/tools-for-teaching/smithsonian) · [BeatForge Cuba studies](https://github.com/cemergin/beatforge/blob/main/app/src/patterns/seed/cuba-afrocaribbean.json)
- **Bernard Purdie, “The Purdie Shuffle,”** followed by **Daft Punk, “Revolution 909.”** Find which Purdie ghost notes require the full triplet grid. Then hear how the 909 study uses shuffle and accents.

Maintain quarters while clapping the selected compound-time bell part. In the Purdie example, listen for the missing middle positions when you reduce the phrase to a shuffle. Compare Load A and Load B in [Lab 82 (“The Purdie Shuffle”)](../labs/volume-5.md#lab-82), then hear the lopsided hi-hat spacing in [Lab 85 (“Revolution 909”)](../labs/volume-5.md#lab-85). Count “one-trip-let” while stepping.

Write a short first pass by ear before checking the worked grid. Note the part, the first hit you could follow, and any detail that changes your interpretation.

## Program the practice loop

**72 BPM, quarter-note pulse base · 4/4 · 12 steps of eighth-note triplets**

This is an original exercise. Steps are counted across the whole loop. `!` is an accent and `g` is a ghost. [Practice setup and grid conversion](../practice/setup.md)

| Voice | Active steps |
| --- | --- |
| Kick | `1!`, `7` |
| Backbeat | `4!`, `10!` |
| Shuffled hat | `1`, `3g`, `4`, `6g`, `7`, `9g`, `10`, `12g` |
| Middle ghosts | `5g`, `11g` |

On the triplet grid play only the kick, backbeat, and hat. Add the middle ghosts, then mute them. For the swing comparison watch out for the **eighth-note swing trap**: Elektron Pattern Swing delays even-numbered steps (so swinging 8th-note offbeats requires `1/2X` with 8 steps at `67%`, or manual `+16/384` microtiming on steps `3, 7, 11, 15` at `1X`), and Ableton Move’s Set Groove swings **16th notes only** (so swinging 8th offbeats at 72 BPM requires Note Nudge `+67%` on steps `3, 7, 11, 15` or halving tempo to `36 BPM` on `1/16`).

| Device | How to build it |
| --- | --- |
| Digitakt II | For the explicit triplet grid set 12 steps and speed `3/4X`. For a straight-grid 8th-note swing comparison, either set 8 steps at `1/2X` with `67%` Pattern Swing (`[TEMPO]` menu, knob E), or stay at `1X` (16 steps) and nudge steps `3, 7, 11, 15` by `+16/384`. |
| Syntakt | Set length 12 and speed `3/4X`. Start with short sounds so closely spaced hits remain distinct, and use the same `1/2X` (`67%` Pattern Swing) or `+16/384` microtiming trick for the 8th-note shuffle comparison. |
| Ableton Move | Choose the `1/8t` Step Grid for a one-bar 4/4 clip and program the twelve logical triplets. Because **Set Groove (`Shift + Step 7`) only swings 16th notes**, test 8th-note swing on a `1/16` clip by **Note Nudging** steps `3, 7, 11, 15` late by `+67%` (`6` Right Arrow + `7` `Shift + Right Arrow` presses) with Set Groove off. |

## Check by ear

There should be three equal intervals inside each quarter on the triplet version. The middle ghost comes one triplet after the backbeat. Count spoken syllables over the loop and identify which syllable disappears when that lane is muted.

## Make a variation

Keep the ghost on beat 2 and move only the other one to the last triplet of beat 4. Record both and describe whether the pickup pulls into the new bar. [Practice log](../practice/session-log.md)

**Connected groove labs:** [06. Tears for Fears](../labs/volume-2.md#lab-06) · [07. 808 State](../labs/volume-2.md#lab-07) · [36. Kraftwerk](../labs/volume-2.md#lab-36) · [37. Josh Wink](../labs/volume-2.md#lab-37) · [38. Fcukers](../labs/volume-2.md#lab-38) · [39. The Champs](../labs/volume-2.md#lab-39) · [82. Bernard Purdie](../labs/volume-5.md#lab-82) · [85. Daft Punk (“Revolution 909”)](../labs/volume-5.md#lab-85)
