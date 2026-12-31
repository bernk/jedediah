import pathlib;ROOT=str(pathlib.Path(__file__).resolve().parents[2])+'/'
import rasterio,numpy as np,time
from scipy import ndimage as nd
from scipy.spatial import cKDTree as KD
t0=time.time();rng=np.random.default_rng(5)
G=ROOT+'geodata/'
c=rasterio.open(G+'canopy_height_1m.tif').read(1);c[c<0]=0;c=np.minimum(c,62)
osm=np.load('work/osm.npy');ok=np.load('work/ok.npy');h=np.load('work/h.npy')
land=(h>1.6)&ok
c=np.where(land,c,0);s=nd.gaussian_filter(c,.6)
tops=np.zeros(c.shape,bool)
for lo,hi,r in[(2.5,8,1),(8,18,1.5),(18,32,2),(32,63,2.9)]:
    q=int(np.ceil(r));y,x=np.mgrid[-q:q+1,-q:q+1];k=(x*x+y*y)<=r*r+.3
    m=nd.maximum_filter(s,footprint=k);tops|=(s==m)&(s>=lo)&(s<hi)
lab,n=nd.label(tops,np.ones((3,3)));pk=np.array(nd.maximum_position(s,lab,np.arange(1,n+1))).astype(float)
ht=nd.maximum_filter(c,3)[pk[:,0].astype(int),pk[:,1].astype(int)]
print('tops',n,round(time.time()-t0,1),flush=True)
# thin: drop a top standing inside a clearly taller neighbour's crown
o=np.argsort(-ht);pk,ht=pk[o],ht[o]
def cr(h): return .9+.095*h
kd=KD(pk);keep=np.ones(n,bool)
for i in range(n):
    if not keep[i]: continue
    for j in kd.query_ball_point(pk[i],cr(ht[i])*.62):
        if j>i: keep[j]=False
pk,ht=pk[keep],ht[keep];print('kept',len(pk),round(time.time()-t0,1),flush=True)
# fill canopy that no detected crown covers
cov=np.zeros(c.shape,bool);yy,xx=np.mgrid[0:4096,0:4096]
from skimage.draw import disk
for (y,x),H in zip(pk,ht):
    rr,cc=disk((y,x),cr(H)*1.05,shape=c.shape);cov[rr,cc]=True
gap=(s>4)&~cov;D=nd.distance_transform_edt(gap);add=[]
m=(D==nd.maximum_filter(D,9))&(D>=1.6);ay,ax=np.nonzero(m);add=np.c_[ay,ax].astype(float);ah=nd.maximum_filter(c,3)[ay,ax]*rng.uniform(.75,1,len(ay))
print('fill',len(add),round(time.time()-t0,1))
P=np.r_[pk,add];H=np.r_[ht,ah];P+=rng.uniform(-.45,.45,P.shape)
np.savez('work/trees2.npz',y=P[:,0]+.5,x=P[:,1]+.5,h=H)
j=osm[P[:,0].astype(int).clip(0,4095),P[:,1].astype(int).clip(0,4095)]
print('total',len(P),'h',np.percentile(H,[5,25,50,75,95,100]).round(1),'canopy ha',(s>4).sum()/1e4,'per ha',len(P)/((s>4).sum()/1e4))
