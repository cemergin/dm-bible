import json
import os
import re
import shutil
import subprocess
import tempfile
from html import escape
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlsplit

from markdown import Markdown

from beatforge_overrides import apply_beatforge_overrides
from pikant_kits import build_pikant_kits

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "dist"
VOLUMES = (
    "Pulse and phrasing",
    "Subdivision and swing",
    "Touch and arrangement",
    "Machine performance",
    "Global club and microtiming",
    "Interlocking Latin and club",
)
LESSON = re.compile(r"^# (\d+)\. (.+)$", re.M)
LAB = re.compile(r'^<a id="(lab-\d+)"></a>\s+## \d+\. (.+)$', re.M)
STEP = re.compile(r"`(\d+)([!g]?)`")
STATIC_ASSETS = {"BEATFORGE-LICENSE.txt", "ZOD-LICENSE.txt"}


def link(label, href, css=""):
    redirection = ' target="_blank" rel="noopener noreferrer"' if href.startswith("https://") else ""
    return f'<a class="{escape(css)}" href="{escape(href)}"{redirection}>{escape(label)}</a>'


def markdown(text, source, routes):
    html = Markdown(extensions=["tables", "fenced_code"]).convert(text)

    def resolve(match):
        raw = unquote(match[1].replace("&amp;", "&"))
        location = urlsplit(raw)
        if location.scheme:
            if location.scheme in ("http", "https"):
                return f'href="{match[1]}" target="_blank" rel="noopener noreferrer"'
            return match[0]
        if not location.path:
            return match[0]
        path = (source.parent / location.path).resolve()
        if path in routes:
            anchor = location.fragment or routes[path]
            return f'href="#{escape(anchor)}"'
        if path.parent == ROOT / "site" and path.name in STATIC_ASSETS:
            return f'href="{escape(path.name)}" target="_blank" rel="noopener noreferrer"'
        return match[0]

    return re.sub(r'href="([^"]+)"', resolve, html)


def view(key, title, content, css="prose", visible=False):
    hide = "" if visible else " hidden"
    return f'<section id="{key}" class="view {css}" data-view data-title="{escape(title)}"{hide}>{content}</section>'


VOICE_LABELS = {
    "K": "Kick",
    "S": "Snare",
    "H": "Closed hat",
    "O": "Open hat",
    "C": "Clap",
    "R": "Rim",
    "T": "Tom",
    "P": "High conga",
    "G": "Ghost snare",
    "B": "Cowbell",
    "Q": "Shaker",
}


def voice_for(label):
    low = label.lower()
    for token, voice in (
        ("ghost", "G"),
        ("open hat", "O"),
        ("hat", "H"),
        ("shaker", "Q"),
        ("clap", "C"),
        ("slap", "C"),
        ("snare", "S"),
        ("backbeat", "S"),
        ("main drum", "S"),
        ("kick", "K"),
        ("foot", "K"),
        ("low pulse", "K"),
        ("high conga", "P"),
        ("high three", "P"),
        ("open tone", "P"),
        ("call", "P"),
        ("ending tone", "B"),
        ("interlock a", "B"),
        ("cowbell", "B"),
        ("section marker", "C"),
        ("tom", "T"),
        ("conga", "T"),
        ("low", "T"),
        ("reply", "T"),
        ("tick", "H"),
        ("click", "H"),
    ):
        if token in low:
            return voice
    return "R"


def player(config=None):
    data = json.dumps(config, ensure_ascii=False).replace("<", r"\u003c") if config else "null"
    return '<div class="loop" data-drum><script type="application/json">' + data + "</script></div>"


def parse_lanes(text, length, *, variant=False):
    records = {}
    for token in text.split(";"):
        line, *delays = token.split("=", 1)
        if not delays:
            if not (variant and "~" in line):
                raise ValueError(f"Invalid lane syntax: {line}")
            voice, offset = line.split("~")
            records[voice] = {"offset": float(offset)}
            continue
        voice = line
        hits = [0] * length
        timing = {}
        for occurrence in ([] if delays[0] == "-" else delays[0].split(",")):
            event, _, placement = occurrence.partition("~")
            hit = re.fullmatch(r"(\d+)([g!]?)", event)
            if hit is None or not 1 <= int(hit[1]) <= length:
                raise ValueError(f"{voice} has an invalid step: {event}")
            count = int(hit[1]) - 1
            hits[count] = {"": 3, "g": 1, "!": 2}[hit[2]]
            if placement:
                timing[count] = float(placement)
        records[voice] = {"hits": hits, "timing": timing}
    return records


LAB_SAMPLE_KITS = {
    "09": "idioteque",
    "12": "blue",
    "40": "spin",
    "51": "closer",
    "54": "depeche",
    "57": "kraft",
    "60": "sweet",
    "83": "rd8",
    "84": "dafx",
    "86": "rd8",
}
LAB_DEFAULT_SWING = {"85": 0.66, "98": 0.56, "108": 0.55}
LAB_VARIATION_SWING = {"103": 0.57}
LAB_SWING_GRID = {"98": 8, "103": 8, "108": 8}
LAB_DEFAULT_CHANCE = {"104": 0.55}


def grid_category(count, subdivisions):
    if count in (18, 22) or count % subdivisions != 0:
        return "odd"
    if subdivisions == 3:
        return "triplet"
    if count >= 32:
        return "32+"
    return "16-step"


def lab_grooves():
    known_kits = {pack["id"] for pack in json.loads((ROOT / "reference/pikant-kits.json").read_text())}
    unknown = set(LAB_SAMPLE_KITS.values()) - known_kits
    if unknown:
        raise ValueError(f"Unknown sample kits in LAB_SAMPLE_KITS: {sorted(unknown)}")
    grooves = {}
    for raw_line in (ROOT / "reference/lab-grooves.tsv").read_text().splitlines():
        line = raw_line.strip()
        if not line:
            continue
        number, tempo, count, subdivisions, base, variant, prompt = line.split("|")
        tempo, count, subdivisions = map(int, (tempo, count, subdivisions))
        if not 8 <= tempo <= 500 or count < 1 or subdivisions < 1 or count % subdivisions != 0:
            raise ValueError(f"Invalid groove grid in lab {number}")
        first = parse_lanes(base, count)
        second = parse_lanes(variant, count, variant=True)
        for voice, row in second.items():
            if "hits" not in row and voice not in first:
                raise ValueError(f"Lab {number} offset-only variation voice '{voice}' missing from base")
        for voice in second.keys() - first.keys():
            first[voice] = {"hits": [0] * count}
        preset = {
            "tempo": tempo,
            "duration": count / subdivisions,
            "mainSteps": count,
            "group": [subdivisions] * (count // subdivisions),
            "sampleKit": LAB_SAMPLE_KITS.get(number),
            "swing": LAB_DEFAULT_SWING.get(number, 0.5),
            "swingGrid": LAB_SWING_GRID.get(number, 16),
            "ghostChance": LAB_DEFAULT_CHANCE.get(number, 1.0),
            "startBlind": True,
            "tracks": [
                {"id": voice, "label": VOICE_LABELS[voice], "subdivisions": count, **row}
                for voice, row in first.items()
            ],
            "variation": second,
            "prompt": prompt,
        }
        if number in LAB_VARIATION_SWING:
            preset["variationSwing"] = LAB_VARIATION_SWING[number]
        grooves[f"lab-{number}"] = preset
    return grooves


def parse_lesson_grid(text):
    recipe = re.search(r"\*\*(\d+) BPM.*? · (\d+) steps of ([^*]+)\*\*", text)
    table = re.search(r"\| Voice \| Active steps \|\n\| --- \| --- \|\n((?:\|[^\n]+\n)+)", text)
    if not recipe or not table:
        raise ValueError("Lesson is missing its practice grid")
    tempo, length, grid_type = recipe.groups()
    counts = {"sixteenth notes": 4, "thirty-second notes": 8, "eighth-note triplets": 3}
    subdivisions = counts[grid_type]
    tempo = int(tempo)
    length = int(length)
    lanes = []
    for row in table[1].strip().splitlines():
        _, voice, hits, _ = row.split("|")
        label = voice.strip()
        steps_csv = ",".join(step + suffix for step, suffix in STEP.findall(hits)) or "-"
        parsed = parse_lanes(label + "=" + steps_csv, length)
        lane = {
            "id": voice_for(label),
            "label": label,
            "subdivisions": length,
            **parsed[label],
        }
        low = label.lower()
        if low == "dry rim":
            lane["pan"] = 0.0
        elif low == "echo a":
            lane["pan"] = -0.34
            lane["tone"] = 3200
        elif low == "echo b":
            lane["pan"] = 0.34
            lane["tone"] = 2200
        lanes.append(lane)
    groups = {18: [4, 4, 4, 6], 22: [4, 4, 6, 4, 4]}.get(length, [subdivisions] * (length // subdivisions))
    config = {
        "tempo": tempo,
        "duration": length / subdivisions,
        "mainSteps": length,
        "group": groups,
        "startBlind": True,
        "tracks": lanes,
        "prompt": "Listen blind first: solo or audition one voice, tap the pulse, then reveal the grid when ready.",
    }
    return config, tempo, length, subdivisions


def progression(key, kind):
    return (
        f'<p class="progress-actions"><button type="button" class="button" data-mark="{key}" '
        f'data-kind="{kind}" aria-pressed="false">Mark practiced from memory</button>'
        f'<span class="recall-cue" data-recall-cue></span></p>'
        f'<details class="session-note"><summary>Session note</summary>'
        f'<textarea data-note="{key}" placeholder="What drifted, what locked in, and what to recall tomorrow…"></textarea>'
        f"</details>"
    )


def after_opening(text, marker):
    index = text.find(marker)
    if index < 0:
        raise ValueError(f"Missing section {marker}")
    return text[:index], text[index:]


def link_beatforge_seeds(html, seed_ids, from_key=""):
    if not seed_ids:
        return html
    suffix = f"&from={escape(from_key)}" if from_key else ""

    def replace(match):
        token = match[1]
        if token in seed_ids:
            return (
                f'<a class="seed-link" href="#drum-machine?pattern={escape(token)}{suffix}" '
                f'title="Open {escape(token)} in Drum Machine"><code>{escape(token)}</code></a>'
            )
        return match[0]

    return re.sub(r"<code>([a-z0-9-]+)</code>", replace, html)


def pager(records, index, label_prefix):
    prev_link = ""
    next_link = ""
    if index > 0:
        pkey, ptitle = records[index - 1][0], records[index - 1][1]
        prev_link = f'<a class="button pager-prev" href="#{pkey}">← {label_prefix} {int(pkey.split("-")[1])}: {escape(ptitle)}</a>'
    if index + 1 < len(records):
        nkey, ntitle = records[index + 1][0], records[index + 1][1]
        next_link = f'<a class="button pager-next" href="#{nkey}">{label_prefix} {int(nkey.split("-")[1])}: {escape(ntitle)} →</a>'
    return f'<nav class="pager" aria-label="{label_prefix} navigation">{prev_link}{next_link}</nav>'


def lesson_html(record, routes, seed_ids=(), nav_html=""):
    key, title, path, text, volume = record
    start, remainder = after_opening(text, "## Program the practice loop")
    setup, check = after_opening(remainder, "## Check by ear")
    ear_check, variation = after_opening(check, "## Make a variation")
    config, _, _, _ = parse_lesson_grid(text)
    crumb = (
        f'<nav class="crumb" aria-label="Breadcrumb"><a href="#lessons">Lessons</a>'
        f" / Volume {volume} · {escape(VOLUMES[volume - 1])}</nav>"
    )
    rendering = (
        crumb
        + link_beatforge_seeds(markdown(start, path, routes), seed_ids, key)
        + player(config)
        + '<details class="answer"><summary>Open the worked grid and device recipes</summary>'
        + link_beatforge_seeds(markdown(setup, path, routes), seed_ids, key)
        + "</details>"
        + '<details class="answer"><summary>Reveal the listening check</summary>'
        + link_beatforge_seeds(markdown(ear_check, path, routes), seed_ids, key)
        + "</details>"
        + link_beatforge_seeds(markdown(variation, path, routes), seed_ids, key)
        + progression(key, "lesson")
        + nav_html
    )
    return view(key, title, rendering)


def lab_html(record, routes, groove, nav_html=""):
    key, title, path, text, volume = record
    text = text.replace(f'<a id="{key}"></a>', "", 1).lstrip()
    text = re.sub(r"^## \d+\. ", "# ", text, count=1)
    first, rest = after_opening(text, "<details>")
    answer = rest.split("</summary>", 1)[1].rsplit("</details>", 1)[0].strip()
    source, check = after_opening(answer, "**Check your result.**")
    crumb = (
        f'<nav class="crumb" aria-label="Breadcrumb"><a href="#labs">Groove labs</a>'
        f' / <a href="#labs-volume-{volume}">Volume {volume}</a></nav>'
    )
    rendering = (
        crumb
        + markdown(first, path, routes)
        + player(groove)
        + '<details class="answer"><summary>Open the study notes and second take</summary>'
        + markdown(source, path, routes)
        + "</details>"
        + '<details class="answer"><summary>Reveal the listening check</summary>'
        + markdown(check, path, routes)
        + "</details>"
        + progression(key, "lab")
        + nav_html
    )
    return view(key, title, rendering)


def cards(records, title, ident, *, complete=False, topics=None, meta=None, show_volume=True, crumb=""):
    parts = []
    if crumb:
        parts.append(crumb)
    parts.append(f"<h1>{title}</h1>")
    if complete:
        parts.append(
            "<p>Listen blind first, echo one voice, build a first take, then reveal the grid and change one thing.</p>"
        )
    vol_html = ""
    if show_volume:
        select = "".join(f'<option value="{i}">{escape(name)}</option>' for i, name in enumerate(VOLUMES, 1))
        vol_html = f'<label>Volume <select data-filter-volume><option value="">All volumes</option>{select}</select></label>'
    parts.append(
        '<div class="filters" data-filter>'
        '<label>Find a study <input type="search" placeholder="Track, seed, BPM, or technique"></label>'
        + vol_html
        + '<label>Status <select data-filter-status><option value="">All</option><option value="unpracticed">Unpracticed</option><option value="practiced">Practiced</option></select></label>'
        + '<label>BPM <select data-filter-bpm><option value="">Any BPM</option><option value="<90">Under 90</option><option value="90-115">90–115</option><option value="116-135">116–135</option><option value="136+">136+</option></select></label>'
        + '<label>Grid <select data-filter-grid><option value="">Any grid</option><option value="16-step">16-step</option><option value="32+">32+ steps</option><option value="triplet">Triplet</option><option value="odd">Odd / additive</option></select></label>'
        + '<button type="button" class="button" data-filter-clear hidden>Clear filters</button>'
        + '<p role="status" data-results></p></div>'
        + '<div class="empty-state" data-empty-state hidden><p>No studies match the current filters.</p>'
        + '<button type="button" class="button" data-empty-reset>Clear filters</button></div>'
        + '<div class="cards">'
    )
    for key, name, _, _, volume in records:
        number = key.split("-")[1]
        focus = (topics or {}).get(key, "")
        info = (meta or {}).get(key, {})
        bpm = info.get("bpm", "")
        grid_kind = info.get("grid", "")
        search_text = info.get("search", f"{number} {name} {focus} {VOLUMES[volume - 1]}")
        bpm_tag = f" · {bpm} BPM" if bpm else ""
        details = f'<span class="muted">{escape(focus)}</span>' if focus else ""
        parts.append(
            f'<a data-card data-key="{key}" data-volume="{volume}" data-bpm="{bpm}" '
            f'data-grid="{grid_kind}" data-search="{escape(search_text)}" href="#{key}" class="card">'
            f'<span class="tag">{number} · {escape(VOLUMES[volume - 1])}{bpm_tag}</span>'
            f"<strong>{escape(name)}</strong>"
            + details
            + f'<span class="completion-badge" data-completion="{key}"></span></a>'
        )
    return view(ident, title, "".join(parts) + "</div>", "library")


def extras():
    rows = json.loads((ROOT / "reference/extra-studies.json").read_text())
    categories = sorted({r["focus"] for r in rows})
    options = "".join(f"<option>{escape(c)}</option>" for c in categories)
    parts = [
        "<h1>Extra listening studies</h1><p>Choose a short passage, echo one voice by ear, and rebuild it on your drum machine. "
        "YouTube search links open in a new tab.</p>",
        '<div class="filters" data-filter><label>Find a track <input type="search" placeholder="Artist, title, or technique"></label>'
        f'<label>Focus <select><option value="">All techniques</option>{options}</select></label>'
        '<button type="button" class="button" data-filter-clear hidden>Clear filters</button>'
        '<p role="status" data-results></p></div>'
        '<div class="empty-state" data-empty-state hidden><p>No listening studies match the current filters.</p>'
        '<button type="button" class="button" data-empty-reset>Clear filters</button></div>'
        '<div class="cards">',
    ]
    for index, row in enumerate(rows, 1):
        bpm = f' · {escape(row["bpm"])} BPM' if row.get("bpm") else ""
        search_text = f'{row["title"]} {row["focus"]} {row.get("bpm", "")} {row["prompt"]}'
        parts.append(
            f'<article class="card" id="extra-{index}" data-card data-volume="{escape(row["focus"])}" '
            f'data-search="{escape(search_text)}">'
            f'<p class="tag">{escape(row["focus"])}{bpm}</p><h2>{escape(row["title"])}</h2>'
            f'<p>{escape(row["prompt"])}</p><div class="actions">{link("Search YouTube", row["youtube"], "button")}</div>'
            f"</article>"
        )
    return view("extras", "Extra listening studies", "".join(parts) + "</div>", "library"), len(rows)


def live_beatforge_source():
    checkout = Path(os.environ.get("BEATFORGE_ROOT", "~/lab/beatforge")).expanduser().resolve()
    source = checkout / "app/src"
    if (source / "patterns/seed").is_dir() and shutil.which("bun"):
        return source
    return None


def bundle_beatforge():
    source = live_beatforge_source()
    vendor = ROOT / "site/vendor"
    keys = (
        "id", "name", "origin", "tradition", "timeSig", "grouping", "steps", "stepUnit",
        "bpm", "tracks", "mnemonics", "defaultKit", "swingable", "swingDefault",
        "swingGrid", "grooveOffsets", "story", "sources",
    )
    if source is not None:
        paths = sorted((source / "patterns/seed").glob("*.json"))
        patterns = [row for path in paths for row in json.loads(path.read_text())]
        patterns = apply_beatforge_overrides(patterns)
        library = [{key: row[key] for key in keys if key in row} for row in patterns]
        library.sort(key=lambda row: row["name"].casefold())
        patterns_js = "window.dmBeatForgePatterns = " + json.dumps(library, ensure_ascii=False) + ";\n"
        (OUT / "beatforge-patterns.js").write_text(patterns_js)
        entry = (ROOT / "site/beatforge.ts").read_text().replace("@beatforge/", source.as_posix() + "/")
        with tempfile.TemporaryDirectory(prefix="dm-beatforge-") as temporary:
            path = Path(temporary) / "beatforge.ts"
            path.write_text(entry)
            subprocess.run(
                ["bun", "build", str(path), "--target=browser", "--minify", "--outfile", str(OUT / "beatforge.js")],
                check=True,
            )
        vendor.mkdir(exist_ok=True)
        shutil.copyfile(OUT / "beatforge.js", vendor / "beatforge.js")
        shutil.copyfile(OUT / "beatforge-patterns.js", vendor / "beatforge-patterns.js")
        print(f"Bundled BeatForge drum voices and {len(library)} source patterns (synced site/vendor/).")
    elif (vendor / "beatforge.js").is_file() and (vendor / "beatforge-patterns.js").is_file():
        raw = (vendor / "beatforge-patterns.js").read_text().removeprefix("window.dmBeatForgePatterns = ").strip().rstrip(";")
        library = apply_beatforge_overrides(json.loads(raw))
        library.sort(key=lambda row: row["name"].casefold())
        (OUT / "beatforge-patterns.js").write_text("window.dmBeatForgePatterns = " + json.dumps(library, ensure_ascii=False) + ";\n")
        shutil.copyfile(vendor / "beatforge.js", OUT / "beatforge.js")
        print(f"Copied pre-bundled BeatForge assets from site/vendor/ ({len(library)} patterns).")
    else:
        raise FileNotFoundError("Set BEATFORGE_ROOT to your local BeatForge checkout or commit site/vendor/ assets.")
    for name in ("BEATFORGE-LICENSE.txt", "ZOD-LICENSE.txt"):
        shutil.copyfile(ROOT / "site" / name, OUT / name)
    return {row["id"] for row in library}


PRACTICE_SUBNAV = (
    '<nav class="subnav" aria-label="Practice guides">'
    '<a href="#practice-listen-and-rebuild">Listen &amp; rebuild</a>'
    '<a href="#practice-setup">Hardware setup</a>'
    '<a href="#practice-session-log">Session log</a>'
    "</nav>"
)

SESSION_LOG_IO = (
    '<section class="progress-io" data-progress-io>'
    "<h2>Spaced recall &amp; backup</h2>"
    '<div data-recall-list></div>'
    '<div class="io-actions">'
    '<button type="button" class="button accent" data-export-json>Export JSON backup</button>'
    '<label class="button file-label">Import JSON<input type="file" accept="application/json" data-import-json></label>'
    '<button type="button" class="button" data-copy-markdown>Copy Markdown log</button>'
    '<span class="muted mono" role="status" data-io-status></span>'
    "</div></section>"
)


def clean_out_dir():
    OUT.mkdir(exist_ok=True)
    for child in list(OUT.iterdir()):
        if child.is_dir():
            shutil.rmtree(child)
        else:
            child.unlink()


def build():
    clean_out_dir()
    seed_ids = bundle_beatforge()
    build_pikant_kits(ROOT, OUT)
    for name in ("workbook.css", "workbook.js", "drum-machine.js", "local-samples.js"):
        shutil.copyfile(ROOT / "site" / name, OUT / name)

    routes = {}
    lessons = []
    labs = []
    for path in sorted((ROOT / "lessons").glob("*.md")):
        text = path.read_text()
        number, title = LESSON.search(text).groups()
        key = f"lesson-{int(number):02}"
        routes[path] = key
        lessons.append((key, title, path, text, min(len(VOLUMES), (int(number) - 1) // 4 + 1)))
    lessons.sort(key=lambda r: int(r[0].split("-")[1]))

    index_path = ROOT / "labs/README.md"
    routes[index_path] = "labs"
    vol_paths = sorted((ROOT / "labs").glob("volume-*.md"), key=lambda p: int(p.stem.split("-")[1]))
    for v, path in enumerate(vol_paths, 1):
        text = path.read_text()
        routes[path] = f"labs-volume-{v}"
        matches = list(LAB.finditer(text))
        for index, match in enumerate(matches):
            end = matches[index + 1].start() if index + 1 < len(matches) else len(text)
            key, title = match.groups()
            labs.append((key, title.rstrip("."), path, text[match.start():end], v))
    labs.sort(key=lambda r: int(r[0].split("-")[1]))

    presets = lab_grooves()
    if set(presets) != {record[0] for record in labs}:
        raise ValueError("Each groove lab needs exactly one A/B practice pattern.")
    topics = {}
    for line in index_path.read_text().splitlines():
        if match := re.search(r"#(lab-\d+)\)\s*\|[^|]+\|([^|]+)\|", line):
            topics[match[1]] = match[2].strip()

    lesson_meta = {}
    for key, title, _, text, volume in lessons:
        _, tempo, length, subdivisions = parse_lesson_grid(text)
        seeds = sorted(set(re.findall(r"`([a-z0-9-]+)`", text)) & seed_ids)
        lesson_meta[key] = {
            "bpm": tempo,
            "grid": grid_category(length, subdivisions),
            "search": f"{key.split('-')[1]} {title} {VOLUMES[volume - 1]} {tempo} bpm {' '.join(seeds)}",
        }
    lab_meta = {}
    for key, title, _, _, volume in labs:
        p = presets[key]
        subdiv = p["group"][0] if p["group"] else 4
        focus = topics.get(key, "")
        lab_meta[key] = {
            "bpm": p["tempo"],
            "grid": grid_category(p["mainSteps"], subdiv),
            "search": f"{key.split('-')[1]} {title} {focus} {VOLUMES[volume - 1]} {p['tempo']} bpm {p['prompt']}",
        }

    documents = {
        ROOT / "CURRICULUM.md": "curriculum",
        ROOT / "README.md": "home",
        ROOT / "reference/learning-design.md": "learning-design",
        **{path: f"practice-{path.stem}" for path in sorted((ROOT / "practice").glob("*.md"))},
    }
    routes.update(documents)
    extras_page, extra_count = extras()

    home = f'''
      <div class="hero"><div><h1>DM Bible</h1><p class="subtitle">Build grooves by ear.</p>
      <p>Hear a phrase, echo one voice, and rebuild it on Digitakt II, Syntakt, or Move.</p>
      <div class="actions"><a class="button accent" href="#lesson-01" data-resume>Start the pilot</a>
      <a class="button" href="#labs">Find a groove</a>
      <a class="button" href="#drum-machine">Open the drum machine</a></div></div>
      <div class="home-map">
        <a href="#lessons"><strong>{len(lessons)} lessons</strong><span>BeatForge rhythms and classic tracks side by side</span></a>
        <a href="#labs"><strong>{len(labs)} groove labs</strong><span>Listen blind, rebuild, and check your take</span></a>
        <a href="#extras"><strong>{extra_count} extra listening studies</strong><span>Pick a track and build a short excerpt</span></a>
        <p aria-live="polite" data-total-progress>0 practiced from memory</p>
      </div></div>
      <div class="quick-start"><h2>Three ways to start</h2><ul><li><a href="#lesson-01">Keep a pulse through a change</a></li>
      <li><a href="#lesson-03">Make ghost notes audible</a></li>
      <li><a href="#lesson-07">Feel the long group in 9/8</a></li></ul>
      <a href="#learning-design">How the workbook teaches groove</a></div>'''

    drum_machine_view = view(
        "drum-machine",
        "Drum machine",
        '<h1>Drum machine</h1><p>Load a BeatForge study or start with an empty 16-step kit.</p>'
        '<div class="pattern-picker" data-pattern-picker>'
        '<label>Find a BeatForge pattern <input type="search" placeholder="karsilama, gahu, son-clave, dembow"></label>'
        '<label>Meter <select data-meter-filter><option value="">All meters</option><option value="4/4">4/4</option>'
        '<option value="12/8">12/8</option><option value="6/8">6/8</option><option value="3/4">3/4</option>'
        '<option value="2/4">2/4</option><option value="odd">Odd / additive</option></select></label>'
        '<label>Pattern <select data-pattern-select></select></label>'
        '<div class="actions"><button type="button" class="button accent" data-load-pattern>Load pattern</button>'
        '<button type="button" class="button" data-blank-pattern>Empty 16-step kit</button></div>'
        '<p role="status" data-pattern-results></p></div>'
        + player(),
        "library",
    )

    pages = [
        view("home", "Workbook", home, "home", visible=True),
        cards(lessons, "Lessons", "lessons", meta=lesson_meta),
        cards(labs, "Groove labs", "labs", complete=True, topics=topics, meta=lab_meta),
        extras_page,
        drum_machine_view,
    ]
    for v in range(1, len(VOLUMES) + 1):
        crumb = f'<nav class="crumb" aria-label="Breadcrumb"><a href="#labs">Groove labs</a> / Volume {v} · {escape(VOLUMES[v - 1])}</nav>'
        pages.append(
            cards(
                [r for r in labs if r[-1] == v],
                f"Volume {v} groove labs",
                f"labs-volume-{v}",
                topics=topics,
                meta=lab_meta,
                show_volume=False,
                crumb=crumb,
            )
        )
    pages += [lesson_html(r, routes, seed_ids, pager(lessons, i, "Lesson")) for i, r in enumerate(lessons)]
    pages += [lab_html(r, routes, presets[r[0]], pager(labs, i, "Lab")) for i, r in enumerate(labs)]
    for path, key in documents.items():
        if key == "home":
            continue
        body = path.read_text()
        title = body.splitlines()[0].removeprefix("# ")
        rendered = markdown(body, path, routes)
        if key == "curriculum":
            rendered = link_beatforge_seeds(rendered, seed_ids)
        if key.startswith("practice-"):
            rendered = PRACTICE_SUBNAV + rendered
        if key == "practice-session-log":
            rendered = rendered.replace("</h1>", "</h1>" + SESSION_LOG_IO, 1)
        pages.append(view(key, title, rendered))

    document = f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>DM Bible</title><link rel="stylesheet" href="workbook.css">
<script defer src="beatforge.js"></script><script defer src="beatforge-patterns.js"></script>
<script defer src="local-kits.js"></script><script defer src="local-samples.js"></script>
<script defer src="drum-machine.js"></script><script defer src="workbook.js"></script></head>
<body><a class="skip" href="#main">Skip to content</a><header><div class="shell top"><a class="brand" href="#home">DM BIBLE</a>
<nav aria-label="Workbook"><a href="#lessons">Lessons</a><a href="#labs">Groove labs</a><a href="#extras">Extras</a><a href="#drum-machine">Drum machine</a>
<a href="#practice-listen-and-rebuild">Practice guide</a><a href="#curriculum">Curriculum</a></nav></div></header>
<main class="shell" id="main" tabindex="-1">{''.join(pages)}</main></body></html>'''

    validate(document, seed_ids, OUT, [r[0] for r in labs])
    (OUT / "index.html").write_text(document)
    print(f"Built {len(lessons)} lessons, {len(labs)} groove labs, and {extra_count} extra studies in {OUT}.")


def validate(document, seed_ids, out_dir, lab_keys):
    expected_lab_order = [f"lab-{i:02}" for i in range(1, len(lab_keys) + 1)]
    if lab_keys != expected_lab_order:
        raise ValueError(f"Groove labs out of numeric order: first mismatch near {lab_keys[:15]}")

    class Auditor(HTMLParser):
        def __init__(self):
            super().__init__()
            self.ids = set()
            self.fragments = []
            self.queries = []
            self.external_or_rel_hrefs = []
            self.assets = []
            self.current_view = None
            self.view_depth = 0
            self.views_with_h1 = set()
            self.all_views = set()

        def handle_starttag(self, tag, attributes):
            attrs = dict(attributes)
            if ident := attrs.get("id"):
                if ident in self.ids:
                    raise ValueError(f"Duplicate id: {ident}")
                self.ids.add(ident)
            if tag == "section" and "data-view" in attrs and attrs.get("id"):
                self.current_view = attrs["id"]
                self.all_views.add(self.current_view)
                self.view_depth = 1
            elif self.current_view and tag == "section":
                self.view_depth += 1
            if self.current_view and tag == "h1":
                self.views_with_h1.add(self.current_view)

            for attr in ("href", "src"):
                val = attrs.get(attr, "")
                if not val:
                    continue
                low = val.strip().lower()
                if low.startswith("file:") or low.startswith("javascript:"):
                    raise ValueError(f"Forbidden {attr} scheme in public site: {val}")
                if attr == "href":
                    if val.startswith("#"):
                        frag, _, qs = val[1:].partition("?")
                        self.fragments.append(frag)
                        if qs:
                            self.queries.append(qs)
                    elif not low.startswith(("http://", "https://", "mailto:")):
                        self.external_or_rel_hrefs.append(val)
                elif attr == "src" and not low.startswith(("http://", "https://")):
                    self.assets.append(val)

        def handle_endtag(self, tag):
            if self.current_view and tag == "section":
                self.view_depth -= 1
                if self.view_depth <= 0:
                    self.current_view = None

    parser = Auditor()
    parser.feed(document)

    if missing := set(parser.fragments) - parser.ids:
        raise ValueError(f"Missing workbook targets: {sorted(missing)}")
    if missing_h1 := parser.all_views - parser.views_with_h1:
        raise ValueError(f"Views missing <h1>: {sorted(missing_h1)}")
    for rel in parser.external_or_rel_hrefs + parser.assets:
        if not (out_dir / rel).is_file():
            raise ValueError(f"Missing referenced local asset or unresolved link: {rel}")
    for qs in parser.queries:
        params = parse_qs(qs)
        for pat in params.get("pattern", []):
            if pat not in seed_ids:
                raise ValueError(f"Unknown BeatForge pattern link: {pat}")
        for src_id in params.get("from", []):
            if src_id not in parser.ids:
                raise ValueError(f"Unknown back-link target: {src_id}")

    if "<p><strong>Chart.</strong></p>" in document:
        raise ValueError("Orphan empty **Chart.** line found in rendered HTML")
    if re.search(r"\$(?:k|n|\\text\{)", document):
        raise ValueError("Raw unrendered LaTeX found in rendered HTML")


if __name__ == "__main__":
    build()
