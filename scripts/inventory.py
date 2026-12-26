"""Write a TSV inventory of the GLB files in the working tree."""
import csv, hashlib, json, pathlib, struct, sys
out = csv.writer(sys.stdout,delimiter='\t',lineterminator='\n')
out.writerow(['Path','SHA256','Bytes','Meshes','Materials','Images','Animations','Nodes'])
for path in sorted(pathlib.Path('.').rglob('*')):
    if path.parts[0] in ('dist','node_modules','.git') or path.suffix.lower() != '.glb':
        continue
    data = path.read_bytes()
    magic,version,size,length,kind = struct.unpack_from('<4sIII4s',data)
    assert (magic,version,size,kind)==(b'glTF',2,len(data),b'JSON'),path
    model=json.loads(data[20:20+length])
    out.writerow([str(path),hashlib.sha256(data).hexdigest(),len(data),
                  *(len(model.get(key,[])) for key in ('meshes','materials','images','animations')),
                  ', '.join(n.get('name','') for n in model.get('nodes',[])[:8])])
