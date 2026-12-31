import pathlib;ROOT=str(pathlib.Path(__file__).resolve().parents[2])+'/'
import json,numpy as np,warnings;warnings.filterwarnings('ignore')
from pyproj import Transformer
from shapely.geometry import shape,Point
from shapely.ops import transform
T=Transformer.from_crs(4326,32610,always_xy=True).transform;w=lambda x,y:(x-411087.-2048,5485656.-y-2048)
h=np.load('work/hq.npy');H=lambda x,z:float(h[int(np.clip(z+2048,0,4095)),int(np.clip(x+2048,0,4095))])
for f in json.load(open(ROOT+'geodata/building.geojson'))['features']:
    g=transform(T,shape(f['geometry']));c=[w(*p[:2]) for p in g.exterior.coords];r=[w(*p) for p in g.minimum_rotated_rectangle.exterior.coords]
    e=[np.subtract(r[i+1],r[i]) for i in range(2)];L=[np.hypot(*q) for q in e];k=int(np.argmax(L));cx,cz=np.mean(r[:4],0)
    hs=[H(cx+a*e[0][0]/2+b*e[1][0]/2,cz+a*e[0][1]/2+b*e[1][1]/2) for a in(-1,0,1) for b in(-1,0,1)]
    print('centre',round(cx,1),round(cz,1),'size',np.round(L,1),'long axis deg (from +x to +z)',round(np.degrees(np.arctan2(e[k][1],e[k][0]))%180,1),'ground',np.round(hs,1),'pts',len(c))
p=np.load('work/plants.npz');print({k:p[k].shape for k in p.files})
for f in json.load(open(ROOT+'geodata/infrastructure.geojson'))['features']:
    g=transform(T,shape(f['geometry'])).centroid;x,z=w(g.x,g.y);print({k:v for k,v in f['properties'].items() if k in('name','cls','class','subtype')},round(x),round(z),'h',round(H(x,z),1))
