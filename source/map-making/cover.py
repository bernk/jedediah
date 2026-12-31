import pathlib;ROOT=str(pathlib.Path(__file__).resolve().parents[2])+'/'
import json,rasterio,numpy as np,time
from scipy import ndimage as nd
from rasterio.features import rasterize
from pyproj import Transformer
from shapely.geometry import shape,Polygon
from shapely.ops import transform
from PIL import Image
import warnings;warnings.filterwarnings('ignore')
t0=time.time();G=ROOT+'geodata/'
def log(*a): print(round(time.time()-t0,1),*a,flush=True)
h=np.load('work/h.npy');ok=np.load('work/ok.npy');osm=np.load('work/osm.npy')
c=rasterio.open(G+'canopy_height_1m.tif');tr=c.transform;c=c.read(1);c[c<0]=0;c=np.where((h>1.4)&ok,np.minimum(c,62),0)
T=Transformer.from_crs(4326,32610,always_xy=True).transform
seg=[transform(T,shape(f['geometry'])) for f in json.load(open(G+'segment.geojson'))['features'] if f['properties']['cls'] in('path','track','footway','unknown','service')]
trail=rasterize([(g.buffer(.45),1) for g in seg],(4096,4096),transform=tr,all_touched=True).astype(bool)
dt=nd.distance_transform_edt(~trail).astype('f4');log('trail')
up=lambda a:np.asarray(Image.fromarray(a).resize((4096,4096),Image.BICUBIC)).astype('f4')
s2=np.stack([up(np.asarray(Image.open('far/s2_tile_jun23.png'))[...,i]) for i in range(3)],-1)
R,Gc,B=s2[...,0],s2[...,1],s2[...,2];tan=(R-Gc)/(R+Gc+4);log('s2')
# meadow outline from the official park map (map px -> tile px similarity fit)
mp=[(735,763),(780,790),(822,832),(862,848),(865,836),(888,836),(890,855),(912,865),(905,885),(860,900),(850,925),(800,935),(765,910),(735,870),(738,850),(690,815),(680,800),(700,785)]
def m2t(p): dx,dy=p[0]-583,p[1]-932;return (1463+2.6468*dx+.0813*dy,2214+2.6468*dy-.0813*dx)
poly=Polygon([m2t(p) for p in mp]).buffer(14)
from rasterio.transform import Affine
offi=rasterize([(poly,1)],(4096,4096),transform=Affine.identity()).astype(bool)
hs=nd.gaussian_filter(h,1.0);gy,gx=np.gradient(hs);slope=np.hypot(gx,gy)
sm=nd.gaussian_filter(slope,3)
tall=c>2.5;can=nd.gaussian_filter(tall.astype('f4'),2.2);canw=nd.gaussian_filter(tall.astype('f4'),7)
open_=~nd.binary_dilation(tall,iterations=2)
lab,n=nd.label(nd.binary_opening(open_&(sm<.2)&(h>2.2)&(h<40),iterations=4));sz=np.bincount(lab.ravel());big=(sz>900);big[0]=False
mead=(big[lab]&(slope<.35))|(offi&(slope<.35)&(h>2))
mead=nd.gaussian_filter(nd.binary_dilation(mead,iterations=3).astype('f4'),3)*(1-can*.9)*np.clip((h-1.9)/.7,0,1);log('meadow ha',(mead>.5).sum()/1e4)
micro=hs-nd.gaussian_filter(hs,5);micro2=hs-nd.gaussian_filter(hs,14)
bald=(1-canw)*np.clip((h-2)/2,0,1)*(1-np.clip(mead*1.6,0,1))
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
rock=np.maximum(ss(.75,1.15,slope),bald*np.maximum(ss(.12,.55,micro),ss(.45,.85,slope)*.9))
rock=np.maximum(rock,ss(.5,1.0,slope)*ss(2.5,1.6,h)*(h>-3))      # wave washed shore rock
rock=np.maximum(rock,(1-can)*ss(.05,.35,micro)*ss(9,3,h)*(h>-2)*.8)
rock=np.clip(nd.gaussian_filter(rock,.7),0,1)
sea=nd.distance_transform_edt(h>1.5);
soft=ss(.42,.12,sm)*ss(3.6,2.4,h)*(1-rock)                         # sand, shell and mud
green=np.clip(.5-tan*3.2,0,1);green=nd.gaussian_filter(green,2)      # lush vs summer dry
conc=np.clip(.5-micro2*.12,0,1)
q=lambda a:(np.clip(a,0,1)*255+.5).astype('u1')
half=lambda a:a.reshape(2048,2,2048,2).mean((1,3))
Tr=ss(2.6,.2,dt)*(h>1.5)
Image.fromarray(np.dstack([q(half(can)),q(half(mead)),q(half(rock))])).save('work/cover1.png')
Image.fromarray(np.dstack([q(half(Tr)),q(half(soft)),q(half(green*.75+conc*.25))])).save('work/cover2.png')
np.savez_compressed('work/masks.npz',mead=mead.astype('f2'),bald=bald.astype('f2'),rock=rock.astype('f2'),soft=soft.astype('f2'),dt=np.minimum(dt,60).astype('f2'),canw=canw.astype('f2'),slope=slope.astype('f2'));log('saved')
v=np.zeros((1024,1024,3),'f4');g=lambda a:a[::4,::4,None]
v=v+np.array([.16,.30,.17])*g(can)+(1-g(can))*np.array([.45,.42,.30]);v=v*(1-g(mead))+np.array([.75,.68,.35])*g(mead);v=v*(1-g(rock))+np.array([.62,.58,.56])*g(rock);v=v*(1-g(soft))+np.array([.9,.86,.75])*g(soft);v=v*(1-g(Tr))+np.array([.85,.2,.15])*g(Tr);v=np.where(g(h)<0,np.array([.15,.33,.42]),v)
Image.fromarray((v*255).clip(0,255).astype('u1')).save('cover.png')
import os;print({f:os.path.getsize('work/'+f) for f in('cover1.png','cover2.png')})
