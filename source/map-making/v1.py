import numpy as np,matplotlib;matplotlib.use('Agg');import matplotlib.pyplot as plt
from matplotlib.colors import LightSource
h=np.load('work/h.npy')
f,ax=plt.subplots(2,3,figsize=(21,14))
def show(a,y0,y1,x0,x1,t,st=1):
    z=h[y0:y1:st,x0:x1:st];rgb=LightSource(315,40).shade(z,plt.cm.nipy_spectral,vert_exag=2,vmin=-12,vmax=6,blend_mode='soft',dx=st,dy=st);a.imshow(rgb,extent=[x0,x1,y1,y0]);a.contour(np.arange(x0,x1,st),np.arange(y0,y1,st),z,levels=[-1.2,0,1.4],colors=['w','c','k'],linewidths=.6);a.set_title(t)
show(ax[0,0],0,4096,0,4096,'all',4);show(ax[0,1],1880,2480,2130,2730,'Home Bay');show(ax[0,2],1900,2500,1050,1650,'Long Bay')
show(ax[1,0],1200,1900,800,1500,'Deep/White Rock/Boom');show(ax[1,1],2300,3000,2400,3100,'Codfish');show(ax[1,2],2900,3600,1700,2400,'Little Bull')
plt.tight_layout();plt.savefig('h1.png',dpi=52)
