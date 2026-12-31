import pathlib;ROOT=str(pathlib.Path(__file__).resolve().parents[2])+'/'
import json,numpy as np
from pyproj import Transformer
from shapely.geometry import shape
from shapely.ops import transform,linemerge
import warnings;warnings.filterwarnings('ignore')
T=Transformer.from_crs(4326,32610,always_xy=True).transform;ox,oy=411087.,5485656.
w=lambda x,y:(x-ox-2048,oy-y-2048)
h=np.load('work/hq.npy');hat=lambda x,z:float(h[int(np.clip(z+2048,0,4095)),int(np.clip(x+2048,0,4095))])
rows=[]
for f in json.load(open(ROOT+'geodata/segment.geojson'))['features']:
    if f['properties']['cls'] not in('path','track','footway'): continue
    g=transform(T,shape(f['geometry'])).simplify(.6)
    for p in getattr(g,'geoms',[g]):
        c=[w(*q[:2]) for q in p.coords];rows.append({'name':f['properties']['name'],'pts':[[round(a,1),round(b,1)] for a,b in c]})
open(ROOT+'game/data/trails.json','w').write('[\n'+',\n'.join(json.dumps(r,separators=(',',':')) for r in rows)+'\n]\n');print('trails',len(rows),sum(len(r['pts']) for r in rows))
# landmarks in world metres
c={'Home Bay':(2348,2140),'Long Bay':(1400,2215),'Homestead':(2315,2050),'Barn':(2204,1982),'Long Bay house':(1463,2214),'Deep Bay':(1085,1362),'White Rock Bay':(1150,1585),'Boom Bay':(1385,1690),'Otter Cove':(1215,2140),'Sunset Cove':(1258,2262),'Sand Beach':(2418,2246),'Driftwood Beach':(2520,2388),'Codfish Bay':(2545,2520),'Wind Bay':(2475,1945),'Mother Goose':(2590,2120),'Gibraltar':(2441,2826),'Gibraltar East':(2734,3034)}
import rasterio
hi=np.where(np.load('work/osm.npy'),h,0);sub=hi[2600:3200,2200:2900];r,q=np.unravel_index(sub.argmax(),sub.shape);print('highest',q+2200,r+2600,sub.max())
for k,(x,y) in c.items(): print(k,(x-2048,y-2048),'h',round(hat(x-2048,y-2048),1))
import collections
st=[];
for f in json.load(open('npm/c/package/data/stars.6.json'))['features']:
    a,d=f['geometry']['coordinates'];m=f['properties']['mag'];bv=f['properties']['bv']
    if d>-41 and m<=5.6: st.append([round(a%360,2),round(d,2),round(m,1),round(float(bv or .6),1)])
st.sort(key=lambda s:s[2])
L={f['id']:[[ [round(a%360,2),round(d,2)] for a,d in l] for l in f['geometry']['coordinates']] for f in json.load(open('npm/c/package/data/constellations.lines.json'))['features']}
want=['UMa','UMi','Cas','Cyg','Lyr','Aql','Boo','Leo','Vir','Sco','Her','CrB','Dra','Cep','Gem','Per','And','Peg']
print({k:len(L.get(k,[])) for k in want},len(st))
open(ROOT+'game/data/stars.json','w').write('{"stars":[\n'+',\n'.join(json.dumps(s,separators=(',',':')) for s in st)+'\n],"lines":{\n'+',\n'.join(json.dumps(k)+':'+json.dumps(L[k],separators=(',',':')) for k in want if k in L)+'\n}}\n')
print(json.load(open('work/counts.json')))
