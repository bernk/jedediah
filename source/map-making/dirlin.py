import pathlib;ROOT=str(pathlib.Path(__file__).resolve().parents[2])+'/'
import rasterio,json,numpy as np,matplotlib;matplotlib.use('Agg');import matplotlib.pyplot as plt
from scipy import ndimage as nd
from rasterio.features import rasterize
from pyproj import Transformer
from shapely.geometry import shape
from shapely.ops import transform
import warnings;warnings.filterwarnings('ignore')
s=rasterio.open(ROOT+'geodata/terrain_dtm_1m.tif');d=s.read(1);d[d<-9000]=-3
T=Transformer.from_crs(4326,32610,always_xy=True).transform
polys=[transform(T,shape(f['geometry'])) for f in json.load(open(ROOT+'geodata/land.geojson'))['features'] if f['geometry']['type'] in('Polygon','MultiPolygon') and f['properties']['cls'] in('island','islet',None,'land')]
print(len(polys),{f['properties']['cls'] for f in json.load(open(ROOT+'geodata/land.geojson'))['features']})
osm=rasterize([(p,1) for p in polys if p.area<5e9],(4096,4096),transform=s.transform).astype(bool)
print('osm land',osm.mean());np.save('work/osm.npy',osm)
out=nd.distance_transform_edt(~osm)
def lin(ax):
    x=np.zeros_like(d)
    if ax==0: x[1:-1]=np.abs(d[2:]-2*d[1:-1]+d[:-2])
    else: x[:,1:-1]=np.abs(d[:,2:]-2*d[:,1:-1]+d[:,:-2])
    return nd.uniform_filter1d((x<.008).astype('f4'),11,axis=ax)
L=np.maximum(lin(0),lin(1));np.save('work/lin.npy',L.astype('f2'))
hi=d>1.4;print('L on land p50/95/99',np.percentile(L[(d>8)&(out==0)],[50,95,99]));print('hi & outside>10m',(hi&(out>10)).sum(),'of which L>.5',(hi&(out>10)&(L>.5)).sum())
fig,ax=plt.subplots(2,3,figsize=(21,14))
for a,(y0,y1,x0,x1) in zip(ax.ravel(),[(3000,3400,1800,2300),(1880,2480,2130,2730),(1900,2500,1050,1650),(1200,1500,800,1200),(2400,2700,2500,3000),(500,900,3000,3500)]):
    z=d[y0:y1,x0:x1];a.imshow(np.dstack([np.clip((z+2)/8,0,1),L[y0:y1,x0:x1],0*z]),extent=[x0,x1,y1,y0]);a.contour(np.arange(x0,x1),np.arange(y0,y1),osm[y0:y1,x0:x1],levels=[.5],colors='w',linewidths=1)
plt.tight_layout();plt.savefig('lin.png',dpi=48)
