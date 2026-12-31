import pathlib;ROOT=str(pathlib.Path(__file__).resolve().parents[2])+'/'
import json,rasterio,numpy as np
from pyproj import Transformer
from shapely.geometry import shape
G=ROOT+'geodata/'
T=Transformer.from_crs(4326,32610,always_xy=True).transform
with rasterio.open(G+'terrain_dtm_1m.tif') as s: d=s.read(1); tr=s.transform; print(tr, s.bounds)
x0,y1=tr.c,tr.f
v=d>-9000
print('valid',v.mean(),'min',d[v].min(),'max',d[v].max())
h,e=np.histogram(d[v],bins=np.arange(-3,6,.25)); print(dict(zip(np.round(e,2),h)))
for k in('building','infrastructure','land','water'):
    for f in json.load(open(G+k+'.geojson'))['features']:
        g=shape(f['geometry']);p=f['properties'];c=g.representative_point();x,y=T(c.x,c.y)
        if k in('building','infrastructure') or p['name']:
            i,j=int(y1-y),int(x-x0)
            print(k,p['name'],p['cls'],'px',round(x-x0),round(y1-y),'h',round(float(d[i,j]),1) if 0<=i<4096 and 0<=j<4096 else None, 'area',round(g.area*111000*72000) if g.geom_type!='Point' else '')
