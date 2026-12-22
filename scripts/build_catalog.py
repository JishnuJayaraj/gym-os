"""Builds backend/app/seed/exercises.json from free-exercise-db (public-domain text) plus our
own curation and our own entries. Usage: python3 scripts/build_catalog.py <exercises.json>"""

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
from catalog_data import CURATED, CUSTOM, PATTERNS, SETUP  # noqa: E402

SOURCE = "free-exercise-db (github.com/yuhonas/free-exercise-db)"
LICENSE = "Public domain (The Unlicense)"


def slug(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")


def split_rows(block: str):
    for line in block.strip().splitlines():
        line = line.strip()
        if line and not line.startswith("#"):
            yield [part.strip() for part in line.split("|")]


def entry(name, equipment, pattern, primary, secondary, aliases, flags, steps, setup_key, ref):
    p = PATTERNS[pattern]
    primary = primary.split(",") if primary else p["primary"]
    secondary = secondary.split(",") if secondary else p["secondary"]
    flags = set(flags.split()) if flags else set()
    tracking = next(
        (t for t in ("bodyweight_reps", "assisted", "timed", "cardio") if t in flags), "weight_reps"
    )
    mechanic = "isolation" if "iso" in flags else "compound" if "comp" in flags else p["mechanic"]
    difficulty = "intermediate" if "int" in flags else "advanced" if "adv" in flags else "beginner"
    category = p.get("category", "strength")
    return {
        "id": slug(name),
        "name": name,
        "aliases": [a.strip() for a in aliases.split(",") if a.strip()] if aliases else [],
        "description": f"{p['label']} exercise for {', '.join(m.replace('_', ' ') for m in primary)}.",
        "equipment": equipment,
        "category": category,
        "pattern": pattern,
        "split": p["split"],
        "mechanic": mechanic,
        "difficulty": difficulty,
        "unilateral": "uni" in flags,
        "tracking": tracking,
        "primary": primary,
        "secondary": [m for m in secondary if m not in primary],
        "setup": SETUP.get(setup_key) or SETUP.get(equipment) or [],
        "steps": steps,
        "breathing": p["breathing"],
        "mistakes": p["mistakes"],
        "safety": p["safety"],
        "rep_min": p["reps"][0],
        "rep_max": p["reps"][1],
        "source_ref": ref,
        "source": SOURCE if ref else "Written for this app",
        "license": LICENSE if ref else "Same license as this app",
    }


def main() -> None:
    dataset = {x["id"]: x for x in json.loads(Path(sys.argv[1]).read_text())}
    out = []
    # CURATED: dataset_id | name | equipment | pattern | primary | secondary | aliases | flags | setup
    for row in split_rows(CURATED):
        row += [""] * (9 - len(row))
        ref, name, equipment, pattern, primary, secondary, aliases, flags, setup = row[:9]
        src = dataset[ref]
        item = entry(
            name, equipment, pattern, primary, secondary, aliases, flags,
            src["instructions"], setup, ref,
        )
        out.append(item)
    # CUSTOM: name | equipment | pattern | primary | secondary | aliases | flags | setup | steps (~)
    for row in split_rows(CUSTOM):
        name, equipment, pattern, primary, secondary, aliases, flags, setup, steps = row
        out.append(
            entry(name, equipment, pattern, primary, secondary, aliases, flags,
                  [s.strip() for s in steps.split("~")], setup, "")
        )
    ids = [e["id"] for e in out]
    dupes = {i for i in ids if ids.count(i) > 1}
    assert not dupes, f"duplicate ids: {dupes}"
    out.sort(key=lambda e: e["name"])
    target = ROOT / "backend/app/seed/exercises.json"
    target.write_text(json.dumps(out, separators=(",", ":"), ensure_ascii=False))
    print(f"{len(out)} exercises -> {target}")


if __name__ == "__main__":
    main()
