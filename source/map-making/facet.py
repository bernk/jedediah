import pathlib;ROOT=str(pathlib.Path(__file__).resolve().parents[2])+'/'
import rasterio,numpy as np,matplotlib;matplotlib.use('Agg');import matplotlib.pyplot as plt
from scipy import ndimage as nd
d=rasterio.open(ROOT+'geodata/terrain_dtm_1m.tif').read(1);d[d<-9000]=-3
xx=np.abs(d[1:-1,2:]-2*d[1:-1,1:-1]+d[1:-1,:-2]);yy=np.abs(d[2:,1:-1]-2*d[1:-1,1:-1]+d[:-2,1:-1])
c=np.pad(np.maximum(xx,yy),1);f=nd.uniform_filter((c<.006).astype('f4'),7);np.save('work/facet.npy',f.astype('f2'))
fig,ax=plt.subplots(2,3,figsize=(21,14))
for a,(y0,y1,x0,x1) in zip(ax.ravel(),[(3000,3400,1800,2300),(1880,2480,2130,2730),(1900,2500,1050,1650),(1200,1500,800,1200),(2400,2700,2500,3000),(500,900,3000,3500)]):
    z=d[y0:y1,x0:x1];m=f[y0:y1,x0:x1];a.imshow(np.dstack([np.clip((z+2)/8,0,1),m,m*0]),extent=[x0,x1,y1,y0])
plt.tight_layout();plt.savefig('facet.png',dpi=48)
hh=d>1.4;print('land facet frac',f[hh&(d>6)].mean(),'p95',np.percentile(f[hh&(d>6)],95),'low',np.percentile(f[(d<-.8)&(d>-2.5)],[5,25,50]))
