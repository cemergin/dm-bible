"""Musicological overrides for bundled BeatForge seed patterns.

Applied during `site/build.py` bundling so canonical mnemonics, stroke
placements, tempos, and swingability stay accurate across both local
rebuilds and CI builds without mutating external checkouts.
"""

BEATFORGE_OVERRIDES = {
    # Canonical iqa' maqsum: Dum(1) Tak(3) Tak(7) Dum(9) Tak(13)
    "maqsoum": {
        "tracks": {
            "SN": [0, 0, 2, 0, 0, 0, 2, 0, 0, 0, 0, 0, 2, 0, 0, 0],
        },
    },
    "maqsoum-shaabi": {
        "tracks": {
            "SN": [0, 0, 2, 0, 0, 0, 2, 0, 0, 0, 0, 0, 2, 0, 2, 0],
        },
    },
    # Authentic Dem Bow & classic dancehall offbeat snare (4, 7, 12, 15)
    "reggaeton-dembow": {
        "tracks": {
            "KK": [2, 0, 0, 0, 2, 0, 0, 0, 2, 0, 0, 0, 2, 0, 0, 0],
            "SN": [0, 0, 0, 2, 0, 0, 2, 0, 0, 0, 0, 2, 0, 0, 2, 0],
        },
    },
    "dancehall": {
        "tracks": {
            "KK": [2, 0, 0, 0, 2, 0, 0, 0, 2, 0, 0, 0, 2, 0, 0, 0],
            "SN": [0, 0, 0, 1, 0, 0, 2, 0, 0, 0, 0, 1, 0, 0, 2, 0],
        },
    },
    # Karsilama (9/8, 2+2+2+3): Dum(1) Tek(3) Dum(5) Tek(7) Ka(9)
    "karsilama": {
        "tracks": {
            "KK": [2, 0, 0, 0, 2, 0, 0, 0, 0],
            "SN": [0, 0, 2, 0, 0, 0, 2, 0, 1],
        },
        "mnemonics": ["Düm", "·", "Tek", "·", "Düm", "·", "Tek", "·", "Kâ"],
    },
    # Ottoman velveleli Aksak (9/8): align mnemonics to KK(1,5,7) + SN(3,4,8,9)
    "aksak": {
        "mnemonics": ["Düm", "·", "Te", "ke", "Düm", "·", "Düm", "Tek", "Kâ"],
    },
    # Agir Aksak (slow 9/4 mertebe of Aksak)
    "agir-aksak": {
        "bpm": {"default": 80, "min": 60, "max": 100},
        "mnemonics": ["Düm", "·", "Te", "ke", "Düm", "·", "Düm", "Tek", "Kâ"],
    },
    # Classic Aegean Agir Zeybek (3+2+2+2)
    "zeybek": {
        "grouping": [3, 2, 2, 2],
        "bpm": {"default": 84, "min": 64, "max": 108},
        "tracks": {
            "KK": [2, 0, 0, 0, 0, 2, 0, 0, 0],
            "SN": [0, 0, 2, 2, 0, 0, 2, 2, 1],
        },
        "mnemonics": ["Düm", "·", "Te", "ke", "·", "Düm", "Tek", "Te", "ke"],
    },
    # Curcuna (10/16 fast mertebe of Aksak Semai, 3+2+2+3)
    "curcuna": {
        "story": (
            "Ottoman 10-beat Curcuna (10/16, the fast mertebe of 10/8 Aksak Semâî), "
            "mirroring 3+2 with 2+3 as 3+2+2+3. Feel the long openings and closings "
            "framing the quick pair of twos in the center."
        ),
        "mnemonics": ["Düm", "Te", "ke", "Düm", "Tek", "Düm", "Tek", "Tek", "te", "ke"],
    },
    # Turk Aksagi (5/8, 2+3): Dum(1) · Tek(3) · Ka(5)
    "turk-aksagi": {
        "tracks": {
            "KK": [2, 0, 0, 0, 0],
            "SN": [0, 0, 2, 0, 1],
        },
        "mnemonics": ["Düm", "·", "Tek", "·", "Kâ"],
    },
    # Devr-i Hindi (7/8, 3+2+2): Dum(1) Tek(2) Tek(3) | Dum(4) · | Tek(6) ·
    "devri-hindi": {
        "bpm": {"default": 160, "min": 120, "max": 200},
        "tracks": {
            "KK": [2, 0, 0, 2, 0, 0, 0],
            "SN": [0, 2, 2, 0, 0, 2, 0],
        },
        "mnemonics": ["Düm", "Tek", "Tek", "Düm", "·", "Tek", "·"],
    },
    # Ewe Gahu gankogui bell (3+3+4+4+2): steps 1, 4, 7, 11, 15
    "gahu": {
        "tracks": {
            "HH": [2, 0, 0, 2, 0, 0, 2, 0, 0, 0, 2, 0, 0, 0, 2, 0],
        },
    },
    # 12/8 eighth-unit tempo corrections (dotted-quarter BPM x 3)
    "agbekor": {
        "bpm": {"default": 345, "min": 300, "max": 390},
    },
    "bata-chachalokefun": {
        "bpm": {"default": 360, "min": 288, "max": 450},
    },
    "gnawa-lila": {
        "bpm": {"default": 360, "min": 300, "max": 420},
    },
    # Afro-Cuban 16-step cut-time family (consistent ~95 qBPM / open beat 1 tumbao)
    "son-clave-2-3": {
        "bpm": {"default": 380, "min": 280, "max": 480},
    },
    "mambo": {
        "bpm": {"default": 380, "min": 320, "max": 460},
        "tracks": {
            "KK": [0, 0, 0, 1, 0, 0, 2, 0, 0, 0, 0, 1, 0, 0, 2, 0],
        },
    },
    "cascara": {
        "bpm": {"default": 380, "min": 320, "max": 460},
        "tracks": {
            "KK": [0, 0, 0, 1, 0, 0, 2, 0, 0, 0, 0, 1, 0, 0, 2, 0],
            "HH": [2, 0, 2, 2, 0, 1, 0, 2, 2, 0, 2, 0, 2, 2, 0, 1],
        },
    },
    "cascara-shell": {
        "bpm": {"default": 380, "min": 320, "max": 460},
        "tracks": {
            "KK": [0, 0, 0, 1, 0, 0, 2, 0, 0, 0, 0, 1, 0, 0, 2, 0],
            "HH": [2, 0, 2, 2, 0, 1, 0, 2, 2, 0, 2, 0, 2, 2, 0, 1],
        },
    },
    "son-montuno": {
        "tracks": {
            "KK": [0, 0, 0, 1, 0, 0, 2, 0, 0, 0, 0, 1, 0, 0, 2, 0],
        },
    },
    # Afro-Cuban Guaguanco: canonical palitos + open-beat-1 tumbadora
    "guaguanco": {
        "tracks": {
            "KK": [0, 0, 0, 0, 0, 0, 2, 2, 0, 0, 0, 1, 0, 0, 2, 0],
            "HH": [2, 0, 1, 2, 0, 1, 0, 2, 0, 1, 2, 0, 2, 0, 1, 1],
        },
    },
    # Uruguayan Candombe: distinct piano bassline + 3-stroke rolling chico + madera
    "candombe": {
        "tracks": {
            "KK": [2, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 2, 0, 0, 0],
            "SN": [0, 1, 2, 1, 0, 1, 2, 1, 0, 1, 2, 1, 0, 1, 2, 1],
        },
    },
    # Cuban Cha-Cha-Cha: 4-&-1 lock + 116 qBPM + quarter-note cowbell
    "cha-cha": {
        "bpm": {"default": 464, "min": 420, "max": 520},
        "tracks": {
            "KK": [2, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 2, 0, 2, 0],
            "CP": [2, 0, 0, 0, 2, 0, 0, 0, 2, 0, 0, 0, 2, 0, 0, 0],
        },
    },
    # Dominican Merengue & Pambiche tambora
    "merengue": {
        "tracks": {
            "KK": [2, 0, 0, 0, 1, 0, 2, 0, 2, 0, 0, 0, 1, 0, 2, 0],
            "SN": [0, 0, 1, 0, 0, 2, 0, 0, 0, 0, 1, 0, 0, 2, 0, 0],
        },
    },
    "merengue-pambiche": {
        "tracks": {
            "KK": [2, 0, 0, 0, 0, 0, 2, 0, 2, 0, 0, 0, 0, 0, 2, 0],
            "SN": [0, 0, 0, 2, 0, 2, 0, 0, 0, 0, 0, 2, 0, 2, 0, 0],
        },
    },
    # Northeastern Brazilian Baiao zabumba (bass 1,4,7 + bacalhau 3,7)
    "baiao": {
        "tracks": {
            "KK": [2, 0, 0, 2, 0, 0, 1, 0],
            "SN": [0, 0, 2, 0, 0, 0, 2, 0],
        },
    },
    # Canonical 12/8 Bembe / West African standard bell (1,3,5,6,8,10,12)
    "bembe": {
        "bpm": {"default": 330, "min": 270, "max": 390},
        "tracks": {
            "HH": [2, 0, 2, 0, 2, 2, 0, 2, 0, 2, 0, 2],
        },
    },
    # Remove mismatched Arabic Dum/Tak mnemonics from Argentine milonga
    "milonga": {
        "mnemonics": None,
    },
    # 8th-note swingable 16-step patterns (hits sit on odd 1-based steps)
    "jamaica-one-drop": {
        "swingable": True,
        "swingDefault": 0.62,
        "swingGrid": 8,
    },
    "uk-garage-2step": {
        "swingable": True,
        "swingDefault": 0.62,
        "swingGrid": 8,
    },
    "lofi-hiphop-standard": {
        "swingable": True,
        "swingDefault": 0.58,
        "swingGrid": 8,
    },
    # Carnatic Khanda Chapu (2+3 = 2+1+2 kriya) with konnakol mnemonics
    "khanda-chapu": {
        "bpm": {"default": 220, "min": 160, "max": 280},
        "mnemonics": ["Ta", "·", "ka", "·", "Ta", "·", "ki", "·", "ta", "·"],
    },
    # Hindustani Rupak Tala (khali on 1): keep dayan speaking on beats 5 & 7 (Na)
    "rupak": {
        "tracks": {
            "SN": [1, 1, 1, 0, 1, 0, 1],
        },
    },
    # Flamenco Buleria: reinforce canonical tonic resolution on beat 12
    "buleria": {
        "tracks": {
            "KK": [0, 0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 2],
        },
    },
}


def apply_beatforge_overrides(patterns):
    """Return a new list of BeatForge pattern dicts with musicological fixes applied."""
    patched = []
    for row in patterns:
        override = BEATFORGE_OVERRIDES.get(row.get("id"))
        if not override:
            patched.append(row)
            continue
        item = dict(row)
        for key, value in override.items():
            if key == "tracks":
                tracks = dict(item.get("tracks", {}))
                tracks.update(value)
                item["tracks"] = tracks
            elif value is None:
                item.pop(key, None)
            else:
                item[key] = value
        patched.append(item)
    return patched
