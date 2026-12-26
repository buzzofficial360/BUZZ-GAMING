"""Download enrichment data offline; does not modify existing maps."""
import argparse, json, math, time
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.parse import urlencode

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("cache", type=Path)
    parser.add_argument("--city", action="append")
    parser.add_argument("--refresh", action="store_true")
    args = parser.parse_args()
    args.cache.mkdir(parents=True, exist_ok=True)
    failed = []
    for path in sorted(Path("public/assets/maps").glob("*.json")):
        if path.name.endswith('.circuits.json'): continue
        if args.city and path.stem not in args.city:
            continue
        target = args.cache / path.stem
        if target.exists() and not args.refresh:
            continue
        lat, lon = json.loads(path.read_text())["center"]
        dy = .00835
        dx = dy / math.cos(math.radians(lat))
        bbox = f"{lat-dy},{lon-dx},{lat+dy},{lon+dx}"
        query = f"""[out:json][timeout:90][bbox:{bbox}];
(
way[highway][highway!~"^(footway|cycleway|path|steps|pedestrian|track|construction|bridleway|corridor)$"];
way[building][~"^(height|building:levels)$"~"."];
way[building][name];way[building][historic];way[building][heritage];way[building][wikidata];
node[highway~"^(traffic_signals|crossing)$"];
node[leisure=playground];way[leisure=playground];
);out geom;"""
        try:
            req = Request("https://maps.mail.ru/osm/tools/overpass/api/interpreter",
                          data=urlencode({"data": query}).encode(),
                          headers={"User-Agent": "YOU-RACING offline map enrichment"})
            with urlopen(req, timeout=120) as response:
                data = json.load(response)
            if data.get("remark") or not data.get("elements") or not data.get("osm3s"):
                raise ValueError("Incomplete Overpass response")
            tmp = target.with_suffix(".tmp")
            tmp.write_text(json.dumps(data, ensure_ascii=False))
            tmp.replace(target)
            print(path.stem, "OK")
        except Exception as exc:
            failed.append(path.stem)
            print(path.stem, "FAILED", exc)
        time.sleep(20)
    if failed:
        raise SystemExit("Retry failed cities: " + ", ".join(failed))

if __name__ == "__main__":
    main()
