import pathlib;ROOT=str(pathlib.Path(__file__).resolve().parents[2])+'/'
import rasterio,numpy as np,time
from scipy import ndimage as nd
from skimage.segmentation import watershed
t0=time.time()
G=ROOT+'geodata/'
c=rasterio.open(G+'canopy_height_1m.tif').read(1);c[c<0]=0;c=np.minimum(c,62)
osm=np.load('work/osm.npy');land=nd.binary_dilation(osm,iterations=14)
c=np.where(land,c,0);s=nd.gaussian_filter(c,.8)
# window grows with tree height
tops=np.zeros(c.shape,bool)
for lo,hi,r in[(2.5,7,1),(7,14,2),(14,24,2),(24,34,3),(34,63,4)]:
    y,x=np.mgrid[-r:r+1,-r:r+1];k=(x*x+y*y)<=r*r+1
    m=nd.maximum_filter(s,footprint=k);tops|=(s==m)&(s>=lo)&(s<hi)
lab,n=nd.label(tops,np.ones((3,3)));pk=np.array(nd.maximum_position(s,lab,np.arange(1,n+1)))
print('tops',n,round(time.time()-t0,1),flush=True)
mk=np.zeros(c.shape,'i4');mk[pk[:,0],pk[:,1]]=np.arange(1,n+1)
ws=watershed(-s,mk,mask=s>2.0);area=np.bincount(ws.ravel(),minlength=n+1)[1:]
print('ws',round(time.time()-t0,1),flush=True)
ht=np.array(nd.maximum_filter(c,3))[pk[:,0],pk[:,1]]
mean=np.array(nd.mean(c,ws,np.arange(1,n+1)));rad=np.sqrt(area/np.pi)
flat=mean/ht
# sub-pixel position by centroid of upper crown
np.savez('work/trees.npz',y=pk[:,0],x=pk[:,1],h=ht,r=rad,flat=flat)
print('n',n,'h pct',np.percentile(ht,[5,25,50,75,95,99,100]).round(1),'r pct',np.percentile(rad,[5,25,50,75,95]).round(2),'flat',np.percentile(flat,[5,25,50,75,95]).round(2))
