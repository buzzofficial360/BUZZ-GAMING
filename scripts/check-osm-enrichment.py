"""Compare original and enriched map directories without modifying either."""
import argparse
import json
from pathlib import Path

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("original", type=Path)
    parser.add_argument("enriched", type=Path)
    args = parser.parse_args()
    errors = []
    originals = sorted(p for p in args.original.glob("*.json") if not p.name.endswith(".circuits.json"))
    if not originals:
        raise SystemExit("No original maps found")
    for path in originals:
        try:
            a = json.loads(path.read_text())
            b = json.loads((args.enriched / path.name).read_text())
            for key in ("center", "buildings"):
                if a[key] != b[key]:
                    raise ValueError(f"{key} changed")
            if [r[:2] for r in a["roads"]] != [r[:2] for r in b["roads"]]:
                raise ValueError("Road geometry changed")
            for key in a.get("buildingInfo", {}):
                if key not in b.get("buildingInfo", {}):
                    raise ValueError(f"Building metadata lost: {key}")
            old_controls = {tuple(c[:3]) for c in a.get("controls", [])}
            new_controls = {tuple(c[:3]) for c in b.get("controls", [])}
            if not old_controls.issubset(new_controls):
                raise ValueError("Existing traffic controls lost")
            old_sites = {p["osmId"] for p in a.get("playgrounds", [])}
            new_sites = {p["osmId"] for p in b.get("playgrounds", [])}
            if not old_sites.issubset(new_sites):
                raise ValueError("Existing playgrounds lost")
            old_sites = {p["osmId"] for p in a.get("playgrounds", []) if "osmId" in p}
            new_sites = {p["osmId"] for p in b.get("playgrounds", []) if "osmId" in p}
            if not old_sites.issubset(new_sites):
                raise ValueError("Existing playgrounds lost")
            print(path.stem, "OK", len(b.get("playgrounds", [])), "playgrounds")
        except Exception as exc:
            errors.append(path.name)
            print(path.name, "FAILED", exc)
    if errors:
        raise SystemExit("Invalid maps: " + ", ".join(errors))

if __name__ == "__main__":
    main()
