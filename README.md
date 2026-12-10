# DM Bible

A private drum-machine workbook for Digitakt II, Syntakt, and Ableton Move, with 20 lessons and [90 groove labs](labs/README.md). Each lesson pairs a BeatForge rhythm tradition with a classic recording studied by Captain Pikant, then gives you an original practice grid, three hardware routes, a listening check, and a variation to write.

## Open the local workbook

[Open the website](dist/index.html) in a browser. The website runs from this folder and keeps practice completion in that browser. YouTube links open when you choose them. The workbook also links to your original Pikant files in their existing folder.

Every groove lab comes with an original, editable A/B practice pattern. Start from the recording and try to echo one voice, then open the configured groove and compare. The [drum machine](dist/index.html#drum-machine) can load all 551 patterns from the local BeatForge library, including separate subdivisions where the source defines them. Use **Sound kit** to audition the same sequence with BeatForge synthesis or a kit built from your local Captain Pikant WAVs. Labs with a matching pack start with that kit. Tracks with no matching sample use BeatForge voices. Each voice has **Mute** and **Solo** buttons. During playback, **Load A** and **Load B** switch at the next available loop boundary while keeping the tempo and channel settings.

To rebuild the website from the repository, use Python 3.9+, Bun, and the local BeatForge checkout at `~/lab/beatforge` with its app dependencies installed.

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r site/requirements.txt
.venv/bin/python site/build.py
```

Set `BEATFORGE_ROOT` before building if the checkout lives elsewhere. The build reads selected WAVs from your ZIPs in `~/Desktop/Pikant` or the folder set by `PIKANT_ROOT`. It writes the offline kit assets to the Git-ignored `dist/` folder. With no ZIPs present, the synth remains available. [How the workbook teaches and credits its sources](reference/learning-design.md).

## Start here

1. [Listen, echo, and rebuild](practice/listen-and-rebuild.md). Hear and reproduce a short phrase before opening the chart.
2. [Learn to read a Pikant chart](practice/pikant-legend.md). Keep the original legend open when following a transcription.
3. [Set up the same musical grid on each device](practice/setup.md).
4. Try the pilot in this order: [Pulse and layers](lessons/01-pulse-and-layers.md), [Ghost notes and hat closure](lessons/03-ghost-notes-and-hats.md), and [Karşılama and additive meter](lessons/07-additive-meter.md).
5. Keep a [practice log](practice/session-log.md) and compare recordings by ear.

Read the [curriculum and volume assignments](CURRICULUM.md) for the complete route. The [local reference library](/Users/cemergin/Documents/ChatGPT/rhythm-workbook-references/index.html) contains offline manuals and research, while source links open Pikant and BeatForge materials in their existing folders.

## Lessons

### Volume 1 · Pulse, phrasing, and dynamics

1. [Keep the pulse through a change](lessons/01-pulse-and-layers.md)
2. [Hear the whole phrase](lessons/02-two-bar-phrasing.md)
3. [Make quiet notes do work](lessons/03-ghost-notes-and-hats.md)
4. [Build a groove one layer at a time](lessons/04-layer-entrances.md)

[19 classic groove labs](labs/volume-1.md)

### Volume 2 · Subdivision, swing, and meter

5. [Find all three positions](lessons/05-triplet-positions.md)
6. [Keep one layer steady while another shifts](lessons/06-cross-rhythm-and-anchor.md)
7. [Feel the long group and the loop boundary](lessons/07-additive-meter.md)
8. [Tell grouping from subdivision](lessons/08-grouping-and-substeps.md)

[20 classic groove labs](labs/volume-2.md)

### Volume 3 · Touch, space, and arrangement

9. [Put accents and sound length to work](lessons/09-accents-and-tails.md)
10. [Give a cycle a clear ending](lessons/10-phrase-endings.md)
11. [Hear a composite line and a section change](lessons/11-interlocking-parts.md)
12. [Let an echo become a rhythmic part](lessons/12-delay-and-space.md)

[20 classic groove labs](labs/volume-3.md)

### Volume 4 · Machine character and live sequencing

13. [Make a backbeat from layered voices](lessons/13-layered-backbeat.md)
14. [Keep the floor while changing the texture](lessons/14-techno-floor.md)
15. [Make a rapid figure into a phrase](lessons/15-rapid-figures.md)
16. [Respond live and come back together](lessons/16-live-response.md)

[21 classic groove labs](labs/volume-4.md)

### Volume 5 · Global club, microtiming, and polymeter

17. [Ride the 3+3+2 tresillo across global club music](lessons/17-tresillo-and-dembow.md)
18. [Feel Dilla time and unquantized microtiming](lessons/18-dilla-time-and-microtiming.md)
19. [Build evolving grooves with polymeter and Euclidean cycles](lessons/19-polymeter-and-euclidean-cycles.md)
20. [Open up space with 2-step, broken beat, and half-time tension](lessons/20-two-step-and-half-time.md)

[10 classic groove labs](labs/volume-5.md)
