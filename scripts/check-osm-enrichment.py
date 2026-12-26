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
    originals = sorted(args.original.glob("*.json"))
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
            print(path.stem, "OK", len(b.get("playgrounds", [])), "playgrounds")
        except Exception as exc:
            errors.append(path.name)
            print(path.name, "FAILED", exc)
    if errors:
        raise SystemExit("Invalid maps: " + ", ".join(errors))

if __name__ == "__main__":
    main()
