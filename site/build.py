import json
import os
import subprocess
import tempfile
import re
import shutil
from html import escape
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit

from markdown import Markdown

from pikant_kits import build_pikant_kits

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "dist"
VOLUMES = ("Pulse and phrasing", "Subdivision and swing", "Touch and arrangement", "Machine performance", "Global club and microtiming", "Interlocking Latin and club")
LESSON = re.compile(r"^# (\d+)\. (.+)$", re.M)
LAB = re.compile(r'^<a id="(lab-\d+)"></a>\s+## \d+\. (.+)$', re.M)
STEP = re.compile(r"`(\d+)([!g]?)`")


def link(label, href, css=""):
    redirection = ' target="_blank" rel="noopener noreferrer"' if href.startswith("https://") else ""
    return f'<a class="{escape(css)}" href="{escape(href)}"{redirection}>{escape(label)}</a>'


STATIC_ASSETS = {"BEATFORGE-LICENSE.txt", "ZOD-LICENSE.txt"}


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


VOICE_LABELS = {"K": "Kick", "S": "Snare", "H": "Closed hat", "O": "Open hat", "C": "Clap",
                "R": "Rim", "T": "Tom", "G": "Ghost snare", "B": "Cowbell", "Q": "Shaker"}


def voice_for(label):
    label = label.lower()
    for token, voice in (
        ("ghost", "G"), ("open hat", "O"), ("hat", "H"), ("shaker", "Q"),
        ("clap", "C"), ("slap", "C"), ("snare", "S"), ("backbeat", "S"), ("main drum", "S"),
        ("kick", "K"), ("foot", "K"), ("low pulse", "K"),
        ("high conga", "B"), ("high three", "B"), ("ending tone", "B"),
        ("interlock a", "B"), ("call", "B"), ("open tone", "B"), ("cowbell", "B"),
        ("section marker", "C"),
        ("tom", "T"), ("conga", "T"), ("low", "T"), ("reply", "T"),
        ("tick", "H"), ("click", "H"),
    ):
        if token in label:
            return voice
    return "R"


def player(config=None, *, expandable=False):
    data = json.dumps(config, ensure_ascii=False).replace("<", r"\u003c") if config else "null"
    stage = '<div class="loop" data-drum><script type="application/json">' + data + '</script></div>'
    if expandable:
        return '<details class="answer"><summary>Open the configured A/B groove</summary>' + stage + "</details>"
    return stage


def parse_lanes(text, length, *, variant=False):
    records = {}
    for token in text.split(";"):
        line, *delays = token.split("=", 1)
        if not delays:
            assert variant and "~" in line, line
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
    "09": "idioteque", "12": "blue", "40": "spin", "51": "closer",
    "54": "depeche", "57": "kraft", "60": "sweet",
    "83": "rd8", "84": "dafx", "86": "rd8",
}
LAB_DEFAULT_SWING = {"85": 0.66, "98": 0.56, "103": 0.57, "108": 0.55, "110": 0.60}
LAB_DEFAULT_CHANCE = {"104": 0.55}


def lab_grooves():
    grooves = {}
    for line in (ROOT / "reference/lab-grooves.tsv").read_text().splitlines():
        number, tempo, count, subdivisions, base, variant, prompt = line.split("|")
        tempo, count, subdivisions = map(int, (tempo, count, subdivisions))
        if not 8 <= tempo <= 500 or count < 1 or subdivisions < 1:
            raise ValueError(f"Invalid groove grid in lab {number}")
        first = parse_lanes(base, count)
        second = parse_lanes(variant, count, variant=True)
        for voice in second.keys() - first.keys():
            first[voice] = {"hits": [0] * count}
        grooves[f"lab-{number}"] = {
            "tempo": tempo, "duration": count / subdivisions, "mainSteps": count,
            "group": [subdivisions] * (count // subdivisions),
            "sampleKit": LAB_SAMPLE_KITS.get(number),
            "swing": LAB_DEFAULT_SWING.get(number, 0.5),
            "ghostChance": LAB_DEFAULT_CHANCE.get(number, 1.0),
            "tracks": [
                {"id": voice, "label": VOICE_LABELS[voice], "subdivisions": count, **row}
                for voice, row in first.items()
            ], "variation": second, "prompt": prompt,
        }
    return grooves


def grid(text):
    recipe = re.search(r"\*\*(\d+) BPM.*? · (\d+) steps of ([^*]+)\*\*", text)
    table = re.search(r"\| Voice \| Active steps \|\n\| --- \| --- \|\n((?:\|[^\n]+\n)+)", text)
    if not recipe or not table:
        raise ValueError("Lesson is missing its practice grid")
    tempo, length, grid_type = recipe.groups()
    counts = {"sixteenth notes": 4, "thirty-second notes": 8, "eighth-note triplets": 3}
    subdivisions = counts[grid_type]
    length = int(length)
    lanes = []
    for row in table[1].strip().splitlines():
        _, voice, hits, _ = row.split("|")
        parsed = parse_lanes(voice.strip() + "=" + ",".join(step + suffix for step, suffix in STEP.findall(hits)), length)
        lanes.append({"id": voice_for(voice.strip()), "label": voice.strip(),
                      "subdivisions": length, **parsed[voice.strip()]})
    groups = {18: [4, 4, 4, 6], 22: [4, 4, 6, 4, 4]}.get(length, [subdivisions] * (length // subdivisions))
    return player({"tempo": int(tempo), "duration": length / subdivisions, "mainSteps": length,
                   "group": groups, "tracks": lanes,
                   "prompt": "Tap the pulse first. Predict what will still feel steady when you solo one voice."})


def progression(key, kind):
    return (f'<p class="progress-actions"><button type="button" class="button" data-mark="{key}" '
            f'data-kind="{kind}" aria-pressed="false">Mark practiced from memory</button></p>')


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
            return f'<a class="seed-link" href="#drum-machine?pattern={escape(token)}{suffix}" title="Open {escape(token)} in Drum Machine"><code>{escape(token)}</code></a>'
        return match[0]

    return re.sub(r"<code>([a-z0-9-]+)</code>", replace, html)


def pager(records, index, label_prefix):
    prev_link = ""
    next_link = ""
    if index > 0:
        pkey, ptitle = records[index - 1][0], records[index - 1][1]
        prev_link = f'<a class="button" href="#{pkey}">← {label_prefix} {int(pkey.split("-")[1])}: {escape(ptitle)}</a>'
    if index + 1 < len(records):
        nkey, ntitle = records[index + 1][0], records[index + 1][1]
        next_link = f'<a class="button" href="#{nkey}">{label_prefix} {int(nkey.split("-")[1])}: {escape(ntitle)} →</a>'
    return f'<nav class="pager" aria-label="{label_prefix} navigation">{prev_link}{next_link}</nav>'


def lesson_html(record, routes, seed_ids=(), nav_html=""):
    key, title, path, text, volume = record
    start, remainder = after_opening(text, "## Program the practice loop")
    setup, check = after_opening(remainder, "## Check by ear")
    ear_check, variation = after_opening(check, "## Make a variation")
    crumb = f'<p class="crumb"><a href="#lessons">Lessons</a> / Volume {volume} · {escape(VOLUMES[volume - 1])}</p>'
    rendering = (
        crumb
        + link_beatforge_seeds(markdown(start, path, routes), seed_ids, key)
        + grid(text)
        + '<details class="answer"><summary>Open the worked grid and device recipes</summary>'
        + markdown(setup, path, routes)
        + "</details>"
        + '<details class="answer"><summary>Reveal the listening check</summary>'
        + markdown(ear_check, path, routes)
        + "</details>"
        + markdown(variation, path, routes)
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
    crumb = f'<p class="crumb"><a href="#labs">Groove labs</a> / <a href="#labs-volume-{volume}">Volume {volume}</a></p>'
    rendering = (
        crumb
        + markdown(first, path, routes)
        + player(groove, expandable=True)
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


def cards(records, title, ident, complete=False, topics=None):
    parts = [f'<h1>{title}</h1>']
    if complete:
        parts.append('<p>Echo one voice, build a first take, then open the chart and change one thing.</p>')
    select = "".join(f'<option value="{i}">{escape(name)}</option>' for i, name in enumerate(VOLUMES, 1))
    parts.append(
        '<div class="filters" data-filter><label>Find a study <input type="search" placeholder="Track or technique"></label>'
        f'<label>Volume <select data-filter-volume><option value="">All volumes</option>{select}</select></label>'
        '<label>Status <select data-filter-status><option value="">All</option><option value="unpracticed">Unpracticed</option><option value="practiced">Practiced</option></select></label>'
        '<p role="status" data-results></p></div><div class="cards">'
    )
    for key, name, _, _, volume in records:
        number = key.split("-")[1]
        focus = (topics or {}).get(key, "")
        details = f'<span class="muted">{escape(focus)}</span>' if focus else ""
        parts.append(
            f'<a data-card data-key="{key}" data-volume="{volume}" href="#{key}" class="card">'
            f'<span class="tag">{number} · {escape(VOLUMES[volume - 1])}</span><strong>{escape(name)}</strong>'
            + details + f'<span class="completion-badge" data-completion="{key}"></span></a>'
        )
    return view(ident, title, "".join(parts) + "</div>", "library")


def extras():
    rows = json.loads((ROOT / "reference/extra-studies.json").read_text())
    categories = sorted({r["focus"] for r in rows})
    options = "".join(f'<option>{escape(c)}</option>' for c in categories)
    parts = [
        '<h1>Extra listening studies</h1><p>Choose a short passage, echo one voice by ear, and rebuild it on your drum machine. '
        'YouTube search links open in a new tab.</p>',
        '<div class="filters" data-filter><label>Find a track <input type="search" placeholder="Artist, title, or technique"></label>'
        f'<label>Focus <select><option value="">All techniques</option>{options}</select></label><p role="status" data-results></p></div>'
        '<div class="cards">',
    ]
    for index, row in enumerate(rows, 1):
        bpm = f' · {escape(row["bpm"])} BPM' if row.get("bpm") else ""
        parts.append(
            f'<article class="card" id="extra-{index}" data-card data-volume="{escape(row["focus"])}">'
            f'<p class="tag">{escape(row["focus"])}{bpm}</p><h2>{escape(row["title"])}</h2>'
            f'<p>{escape(row["prompt"])}</p><div class="actions">{link("Search YouTube", row["youtube"], "button")}</div>'
            f'</article>'
        )
    return view("extras", "Extra listening studies", "".join(parts) + "</div>", "library"), len(rows)


def bundle_beatforge():
    checkout = Path(os.environ.get("BEATFORGE_ROOT", "~/lab/beatforge")).expanduser().resolve()
    source = checkout / "app/src"
    vendor = ROOT / "site/vendor"
    if (source / "patterns/seed").is_dir() and shutil.which("bun"):
        paths = sorted((source / "patterns/seed").glob("*.json"))
        patterns = [row for path in paths for row in json.loads(path.read_text())]
        keys = ("id", "name", "origin", "tradition", "timeSig", "grouping", "steps", "stepUnit",
                "bpm", "tracks", "mnemonics", "defaultKit", "swingable", "swingDefault", "grooveOffsets", "story", "sources")
        library = [{key: row[key] for key in keys if key in row} for row in patterns]
        library.sort(key=lambda row: row["name"].casefold())
        patterns_js = "window.dmBeatForgePatterns = " + json.dumps(library) + ";\n"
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
        shutil.copyfile(vendor / "beatforge.js", OUT / "beatforge.js")
        shutil.copyfile(vendor / "beatforge-patterns.js", OUT / "beatforge-patterns.js")
        print("Copied pre-bundled BeatForge assets from site/vendor/.")
    else:
        raise FileNotFoundError("Set BEATFORGE_ROOT to your local BeatForge checkout or commit site/vendor/ assets.")
    for name in ("BEATFORGE-LICENSE.txt", "ZOD-LICENSE.txt"):
        shutil.copyfile(ROOT / "site" / name, OUT / name)


def load_beatforge_seed_ids():
    checkout = Path(os.environ.get("BEATFORGE_ROOT", "~/lab/beatforge")).expanduser().resolve()
    seed_dir = checkout / "app/src/patterns/seed"
    if seed_dir.is_dir():
        return {row["id"] for path in sorted(seed_dir.glob("*.json")) for row in json.loads(path.read_text())}
    vendor_patterns = ROOT / "site/vendor/beatforge-patterns.js"
    if vendor_patterns.is_file():
        raw = vendor_patterns.read_text().removeprefix("window.dmBeatForgePatterns = ").rstrip(";\n")
        return {row["id"] for row in json.loads(raw)}
    return set()


def build():
    seed_ids = load_beatforge_seed_ids()
    routes = {}
    lessons = []
    labs = []
    for path in sorted((ROOT / "lessons").glob("*.md")):
        text = path.read_text()
        number, title = LESSON.search(text).groups()
        key = f"lesson-{int(number):02}"
        routes[path] = key
        lessons.append((key, title, path, text, min(len(VOLUMES), (int(number) - 1) // 4 + 1)))
    index_path = ROOT / "labs/README.md"
    routes[index_path] = "labs"
    for v, path in enumerate(sorted((ROOT / "labs").glob("volume-*.md")), 1):
        text = path.read_text()
        routes[path] = f"labs-volume-{v}"
        matches = list(LAB.finditer(text))
        for index, match in enumerate(matches):
            end = matches[index + 1].start() if index + 1 < len(matches) else len(text)
            key, title = match.groups()
            labs.append((key, title.rstrip("."), path, text[match.start():end], v))
    labs.sort(key=lambda r: r[0])
    presets = lab_grooves()
    if set(presets) != {record[0] for record in labs}:
        raise ValueError("Each groove lab needs exactly one A/B practice pattern.")
    topics = {}
    for line in index_path.read_text().splitlines():
        if match := re.search(r"#(lab-\d+)\)\s*\|[^|]+\|([^|]+)\|", line):
            topics[match[1]] = match[2].strip()

    documents = {ROOT / "CURRICULUM.md": "curriculum", ROOT / "README.md": "home",
                 ROOT / "reference/learning-design.md": "learning-design", **{
        path: f"practice-{path.stem}" for path in (ROOT / "practice").glob("*.md")
    }}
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
        <a href="#labs"><strong>{len(labs)} groove labs</strong><span>Listen, reproduce, and check your take</span></a>
        <a href="#extras"><strong>{extra_count} extra listening studies</strong><span>Pick a track and build a short excerpt</span></a>
        <p aria-live="polite" data-total-progress>0 practiced from memory</p>
      </div></div>
      <div class="quick-start"><h2>Three ways to start</h2><ul><li><a href="#lesson-01">Keep a pulse through a change</a></li>
      <li><a href="#lesson-03">Make ghost notes audible</a></li>
      <li><a href="#lesson-07">Feel the long group in 9/8</a></li></ul>
      <a href="#learning-design">How the workbook teaches groove</a></div>'''
    pages = [view("home", "Workbook", home, "home", visible=True),
             cards(lessons, "Lessons", "lessons"), cards(labs, "Groove labs", "labs", complete=True, topics=topics), extras_page,
             view("drum-machine", "Drum machine",
                  '<h1>Drum machine</h1><p>Load a BeatForge study or start with an empty 16-step kit.</p>'
                  '<div class="pattern-picker" data-pattern-picker><label>Find a BeatForge pattern '
                  '<input type="search" placeholder="Karşılama, gahu, son clave"></label><label>Pattern <select></select></label>'
                  '<div class="actions"><button type="button" class="button accent" data-load-pattern>Load pattern</button>'
                  '<button type="button" class="button" data-blank-pattern>Empty 16-step kit</button></div>'
                  '<p role="status" data-pattern-results></p></div>' + player(), "library")]
    for v in range(1, len(VOLUMES) + 1):
        pages.append(cards([r for r in labs if r[-1] == v], f"Volume {v} groove labs", f"labs-volume-{v}", topics=topics))
    pages += [lesson_html(r, routes, seed_ids, pager(lessons, i, "Lesson")) for i, r in enumerate(lessons)]
    pages += [lab_html(r, routes, presets[r[0]], pager(labs, i, "Lab")) for i, r in enumerate(labs)]
    for path, key in documents.items():
        if key == "home":
            continue
        body = path.read_text()
        pages.append(view(key, body.splitlines()[0].removeprefix("# "), markdown(body, path, routes)))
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
    validate(document)
    OUT.mkdir(exist_ok=True)
    (OUT / "index.html").write_text(document)
    bundle_beatforge()
    build_pikant_kits(ROOT, OUT)
    for name in ("workbook.css", "workbook.js", "drum-machine.js", "local-samples.js"):
        shutil.copyfile(ROOT / "site" / name, OUT / name)
    print(f"Built {len(lessons)} lessons, {len(labs)} groove labs, and {extra_count} extra studies in {OUT}.")


def validate(document):
    class Links(HTMLParser):
        def __init__(self):
            super().__init__()
            self.ids = set()
            self.fragments = []

        def handle_starttag(self, tag, attributes):
            attrs = dict(attributes)
            if ident := attrs.get("id"):
                if ident in self.ids:
                    raise ValueError(f"Duplicate id: {ident}")
                self.ids.add(ident)
            if (href := attrs.get("href", "")).startswith("#"):
                self.fragments.append(href[1:].split("?", 1)[0])
            if href.startswith("file:"):
                raise ValueError(f"Local file:// link not allowed in public site: {href}")

    parser = Links()
    parser.feed(document)
    if missing := set(parser.fragments) - parser.ids:
        raise ValueError(f"Missing workbook targets: {sorted(missing)}")


if __name__ == "__main__":
    build()
