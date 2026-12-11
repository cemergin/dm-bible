"""Build local sample assets from the owner's sample archives when present."""
import base64
import json
import os
import re
import shutil
from pathlib import Path, PurePosixPath
from zipfile import BadZipFile, ZipFile

MAX_WAV_BYTES = 16 * 1024 * 1024


def read_voices(archive, selections):
    rendered = {}
    with ZipFile(archive) as source:
        files = {}
        for entry in source.infolist():
            path = PurePosixPath(entry.filename)
            if not entry.is_dir() and "__MACOSX" not in path.parts and not path.name.startswith("."):
                files.setdefault(path.name, []).append(entry)
        for role, filename in selections.items():
            entries = files.get(filename, [])
            if len(entries) != 1:
                raise ValueError(f"Expected one copy of {filename}")
            with source.open(entries[0]) as fh:
                wav = fh.read(MAX_WAV_BYTES + 1)
            if len(wav) > MAX_WAV_BYTES:
                raise ValueError(f"{filename} is too large for a drum one-shot")
            if wav[:4] != b"RIFF" or wav[8:12] != b"WAVE":
                raise ValueError(f"{filename} is not a WAV")
            rendered[role] = base64.b64encode(wav).decode("ascii")
    return rendered


def build_pikant_kits(root, out):
    source = Path(os.environ.get("PIKANT_ROOT", "~/Desktop/Pikant")).expanduser().resolve()
    packs = json.loads((root / "reference/pikant-kits.json").read_text())
    kit_folder = out / "local-kits"
    if kit_folder.exists():
        shutil.rmtree(kit_folder)
    entries = []
    seen_ids = set()
    for pack in packs:
        pack_id = pack["id"]
        if not re.fullmatch(r"[a-z0-9-]+", pack_id):
            raise ValueError(f"Invalid kit id: {pack_id}")
        if pack_id in seen_ids:
            raise ValueError(f"Duplicate kit id: {pack_id}")
        seen_ids.add(pack_id)
        archive = (source / pack["archive"]).resolve()
        if not archive.is_relative_to(source):
            raise ValueError(f"Kit archive escapes sample root: {pack['archive']}")
        if not archive.is_file():
            continue
        try:
            samples = read_voices(archive, pack["voices"])
        except (BadZipFile, OSError, ValueError) as error:
            print(f"Skipped {pack['name']}: {error}")
            continue
        kit_folder.mkdir(exist_ok=True)
        output = kit_folder / f"{pack_id}.js"
        output.write_text(
            f"window.dmPikant.register({json.dumps(pack_id)},{json.dumps(samples)});\n"
        )
        entries.append({
            "id": pack_id,
            "name": pack["name"],
            "source": f"local-kits/{output.name}",
            "count": len(samples),
        })
    (out / "local-kits.js").write_text(f"window.dmPikantKits = {json.dumps(entries)};\n")
    print(f"Prepared {len(entries)} local sample kits with {sum(p['count'] for p in entries)} one-shots.")
