import pathlib;ROOT=str(pathlib.Path(__file__).resolve().parents[2])+'/'
# Clean 1 m height field: real land + real tidal flats from lidar, invented seabed elsewhere.
import json,rasterio,numpy as np,time
from scipy import ndimage as nd
from rasterio.features import rasterize
from rasterio.transform import from_origin
from pyproj import Transformer
from shapely.geometry import shape
from shapely.ops import transform
import warnings;warnings.filterwarnings('ignore')
G=ROOT+'geodata/';t0=time.time()
def log(*a): print(round(time.time()-t0,1),*a,flush=True)
s=rasterio.open(G+'terrain_dtm_1m.tif');d=s.read(1);tr=s.transform
bad=d<-9000;d[bad]=-3
# solid land: well above any water surface; opening removes interpolation streaks
hi=nd.binary_opening(d>1.4,iterations=2)
lab,n=nd.label(hi);sz=np.bincount(lab.ravel());core=(sz>25)[lab]&hi
# drop "land" that has no relief above 2 m (streak clumps far from shore)
mx=nd.maximum(d,lab,np.arange(n+1));keep=(sz>25)&(np.nan_to_num(mx)>2.0);keep[0]=False;core=keep[lab]
log('core px',core.sum(),'comps',keep.sum())
# near-shore band: trust raw lidar close to solid land unless it looks like a streak
dist=nd.distance_transform_edt(~core)
wl=-0.72
wet=d>wl
op=nd.binary_opening(wet,structure=np.ones((7,7)))|core
# drying flats that connect to land, only where the bays really dry
flat=np.zeros_like(core)
for y0,y1,x0,x1 in[(1900,2330,2130,2560),(1960,2380,1130,1620),(1600,1800,1180,1470),(1280,1420,940,1170),(2440,2620,2500,2800),(2230,2420,2380,2620)]: flat[y0:y1,x0:x1]=True
ok=core|(op&(dist<14))|(op&flat&(dist<230))
ok=nd.binary_closing(ok,iterations=2);lab,n=nd.label(ok);has=np.bincount(lab.ravel(),core.ravel())>0;has[0]=False;ok=has[lab]
# below-water-line lidar in the bays still tells us shape down to about -0.95
log('accepted px',ok.sum())
np.save('work/ok.npy',ok);np.save('work/core.npy',core)
# seabed: start from nearest accepted height, fall away with a slope set by the shore's own steepness
g=np.hypot(*np.gradient(nd.gaussian_filter(np.where(ok,d,np.nan_to_num(d)),1.5)))
D,(iy,ix)=nd.distance_transform_edt(~ok,return_indices=True)
landslope=nd.uniform_filter(np.where(ok,g,0),25)/np.maximum(nd.uniform_filter(ok.astype('f4'),25),.05)
es=d[iy,ix];ss=landslope[iy,ix]
w=np.minimum(D/18,1)
ssb=nd.gaussian_filter(ss,9);esb=nd.gaussian_filter(np.minimum(es,0.4),6)
es2=es*(1-w)+esb*w
sl=np.clip(ssb,.06,.8)
rng=np.random.default_rng(7)
def noise(scale,seed):
    r=np.random.default_rng(seed).standard_normal((int(4096/scale)+4,)*2).astype('f4');z=nd.zoom(r,scale,order=3)[:4096,:4096];return z/z.std()
n1=noise(64,1)*.6+noise(24,2)*.3+noise(9,3)*.12
# openness: distance scale of the channel decides how deep it can go
deep=6+0.075*np.minimum(D,420)+10*np.clip((D-150)/400,0,1)
fall=np.minimum(sl*1.15*D**.93, deep*(1-np.exp(-sl*D/ (deep*.55))))
bed=es2-fall+n1*np.clip(D/30,0,1)*1.1*np.clip(fall/6,0,1)
bed=np.minimum(bed,np.where(D>3,-0.85-0.02*np.minimum(D,40),bed))
h=np.where(ok,d,bed)
# feather the seam
m=nd.gaussian_filter(ok.astype('f4'),1.6);hs=nd.gaussian_filter(h,1.4);seam=(D<5)&(nd.distance_transform_edt(ok)<4);h=np.where(seam,hs,h)
h=np.clip(h,-48,600).astype('f4')
np.save('work/h.npy',h);log('done min',h.min(),'max',h.max())
