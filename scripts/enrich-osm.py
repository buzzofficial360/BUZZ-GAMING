"""Offline import of locally cached Overpass JSON. See OSM.md for query and licence."""
import json, math, sys
from collections import Counter, defaultdict
from pathlib import Path

def enrich(path, source):
    data = json.loads(path.read_text())
    if source.get('remark') or not source.get('elements') or not source.get('osm3s'):
        raise ValueError('Incomplete OSM source; original map preserved')
    lat, lon = data['center']
    lon_scale = 111320 * math.cos(math.radians(lat))
    def point(p):
        return (round((p['lon']-lon)*lon_scale, 1), round((lat-p['lat'])*111320, 1))
    ways, vertices = defaultdict(list), defaultdict(list)
    objects, signals, playgrounds = {}, [], []
    endpoints = {tuple(p) for r in data["roads"] for p in r[1]}
    for w in source['elements']:
        tags = w.get('tags', {})
        if w['type']=='node':
            if 'lat' not in w or 'lon' not in w: continue
            x,z = point(w)
            if tags.get('leisure') == 'playground':
                playgrounds.append({'osmId': w['id'], 'x': x, 'z': z, 'name': tags.get('name', '')})
            if 'highway' in tags:
                signals.append([x,z,tags['highway'],w['id']])
            continue
        coords = [point(p) for p in w.get('geometry', []) if p and 'lat' in p and 'lon' in p]
        if not coords: continue
        if tags.get('leisure') == 'playground':
            playgrounds.append({'osmId': w['id'], 'x': sum(p[0] for p in coords)/len(coords), 'z': sum(p[1] for p in coords)/len(coords), 'polygon': coords, 'name': tags.get('name', '')})
        objects[w['id']]=tags
        if 'highway' in tags:
            # The local export simplifies bends. Match only ordered subpaths
            # whose end nodes coincide and whose intermediate nodes stay near the chord.
            for i,a in enumerate(coords):
                if a not in endpoints: continue
                for j in range(i+2,min(len(coords),i+60)):
                    b=coords[j]
                    if b not in endpoints or a==b: continue
                    dx,dz=b[0]-a[0],b[1]-a[1]
                    length=math.hypot(dx,dz)
                    if all(abs((x-a[0])*dz-(z-a[1])*dx)<=2*length and
                           0<=(x-a[0])*dx+(z-a[1])*dz<=length**2+1e-6 for x,z in coords[i+1:j]):
                        ways[a,b].append((w['id'],1))
                        ways[b,a].append((w['id'],-1))
            for a,b in zip(coords,coords[1:]):
                if a!=b:
                    ways[a,b].append((w['id'],1))
                    ways[b,a].append((w['id'],-1))
        if 'building' in tags:
            for p in set(coords): vertices[p].append(w['id'])
    named,matched,total=0,0,0
    intersections=defaultdict(set)
    for road in data['roads']:
        kind,pts=road[:2]
        coords=[tuple(p) for p in pts]
        candidates=None
        for a,b in zip(coords,coords[1:]):
            if a==b: continue
            intersections[a].add(b)
            intersections[b].add(a)
            ids=set(ways[a,b])
            candidates=ids if candidates is None else candidates & ids
        total+=len(pts)-1
        if not candidates or len(candidates)!=1: continue
        wid,direction=next(iter(candidates))
        tags=objects[wid]
        meta={k:tags[k] for k in ('name','name:fr','ref','oneway','lanes','maxspeed','junction','bridge','tunnel','layer') if k in tags}
        meta['osmId']=wid
        if tags.get('oneway') in ('yes','true','1','-1') or (tags.get('junction')=='roundabout' and 'oneway' not in tags):
            meta['direction']=direction*(-1 if tags.get('oneway')=='-1' else 1)
        previous = road[2] if len(road)>2 and isinstance(road[2],dict) else {}
        road[2:] = [{**previous, **meta}]
        matched+=len(pts)-1
        if meta.get('name') or meta.get('name:fr'):named+=len(pts)-1
    heights=dict(data.get('buildingInfo') or {})
    for i,polygon in enumerate(data['buildings']):
        pts=set(map(tuple,polygon))
        counts=Counter(w for p in pts for w in vertices[p])
        exact=[wid for wid,n in counts.items() if n==len(pts) and n>=3]
        if len(exact)==1:
            wid=exact[0]
            heights[str(i)]={**heights.get(str(i), {}), **dict(osmId=wid,**{k:v for k,v in objects[wid].items() if k in ('height','building:levels','building','name','name:ca','name:en','name:fr','historic','heritage','wikidata','tourism','architect','building:architecture','building:material','building:colour')})}
    existing_controls = {tuple(c[:3]): c for c in data.get('controls', [])}
    existing_controls.update({tuple(c[:3]): c for c in signals})
    data.update(buildingInfo=heights,controls=list(existing_controls.values()),intersections=[xy for xy,v in intersections.items() if len(v)>=3],
                osmSource={'copyright':'© OpenStreetMap contributors','license':'https://www.openstreetmap.org/copyright','timestamp':source['osm3s']['timestamp_osm_base']})
    if playgrounds:
        known = {p['osmId']: p for p in data.get('playgrounds', []) if 'osmId' in p}
        known.update({p['osmId']: p for p in playgrounds})
        data['playgrounds'] = list(known.values())
    temporary = path.with_suffix('.json.tmp')
    temporary.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n')
    temporary.replace(path)
    print(path.stem,total,matched,named,len(heights),len(signals))
if __name__=='__main__':
    selected = set(sys.argv[2:])
    for path in sorted(Path('public/assets/maps').glob('*.json')):
        if path.name.endswith('.circuits.json'): continue
        if selected and path.stem not in selected: continue
        cache=Path(sys.argv[1])/path.stem
        if cache.is_file(): enrich(path,json.loads(cache.read_text()))
