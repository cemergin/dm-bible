"""Build local sample assets from the owner's Pikant archives."""
import base64
import json
import os
import re
from pathlib import Path, PurePosixPath
from zipfile import BadZipFile, ZipFile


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
            if entries[0].file_size > 16 * 1024 * 1024:
                raise ValueError(f"{filename} is too large for a drum one-shot")
            wav = source.read(entries[0])
            if wav[:4] != b"RIFF" or wav[8:12] != b"WAVE":
                raise ValueError(f"{filename} is not a WAV")
            rendered[role] = base64.b64encode(wav).decode("ascii")
    return rendered


def build_pikant_kits(root, out):
    source = Path(os.environ.get("PIKANT_ROOT", "~/Desktop/Pikant")).expanduser()
    packs = json.loads((root / "reference/pikant-kits.json").read_text())
    kit_folder = out / "local-kits"
    kit_folder.mkdir(exist_ok=True)
    entries = []
    for pack in packs:
        if not re.fullmatch(r"[a-z0-9-]+", pack["id"]):
            raise ValueError(f"Invalid kit id: {pack['id']}")
        archive = source / pack["archive"]
        if not archive.is_file():
            continue
        try:
            samples = read_voices(archive, pack["voices"])
        except (BadZipFile, OSError, ValueError) as error:
            print(f"Skipped {pack['name']}: {error}")
            continue
        output = kit_folder / f"{pack['id']}.js"
        output.write_text(
            f"window.dmPikant.register({json.dumps(pack['id'])},{json.dumps(samples)});\n"
        )
        entries.append({
            "id": pack["id"], "name": pack["name"],
            "source": f"local-kits/{output.name}", "voices": pack["voices"],
        })
    (out / "local-kits.js").write_text(f"window.dmPikantKits = {json.dumps(entries)};\n")
    print(f"Prepared {len(entries)} local Pikant kits with {sum(len(p['voices']) for p in entries)} one-shots.")
