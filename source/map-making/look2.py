import pathlib;ROOT=str(pathlib.Path(__file__).resolve().parents[2])+'/'
import rasterio,numpy as np,matplotlib;matplotlib.use('Agg');import matplotlib.pyplot as plt
from matplotlib.colors import LightSource
from scipy import ndimage as nd
G=ROOT+'geodata/'
d=rasterio.open(G+'terrain_dtm_1m.tif').read(1);d[d<-9000]=np.nan
f,ax=plt.subplots(2,2,figsize=(18,18))
def show(a,y0,y1,x0,x1,t,vmin=-2,vmax=4):
    z=d[y0:y1,x0:x1];rgb=LightSource(315,40).shade(np.nan_to_num(z,nan=-3),plt.cm.nipy_spectral,vert_exag=3,vmin=vmin,vmax=vmax,blend_mode='soft');a.imshow(rgb,extent=[x0,x1,y1,y0]);a.set_title(t)
show(ax[0,0],1900,2500,2150,2750,'Home Bay')
show(ax[0,1],1900,2500,1050,1650,'Long Bay')
show(ax[1,0],1200,1900,800,1500,'Deep/White Rock/Boom Bay')
show(ax[1,1],2300,3000,2400,3100,'Codfish Bay')
plt.tight_layout();plt.savefig('shore.png',dpi=60)
