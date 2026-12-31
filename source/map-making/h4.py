import pathlib;ROOT=str(pathlib.Path(__file__).resolve().parents[2])+'/'
# Clean 1 m height field: real land + real tidal flats from lidar, invented seabed elsewhere.
import rasterio,numpy as np,time
from scipy import ndimage as nd
import warnings;warnings.filterwarnings('ignore')
t0=time.time()
def log(*a): print(round(time.time()-t0,1),*a,flush=True)
d=rasterio.open(ROOT+'geodata/terrain_dtm_1m.tif').read(1);d[d<-9000]=-3
L=nd.uniform_filter(np.load('work/lin.npy').astype('f4'),5);osm=np.load('work/osm.npy')
inner=nd.binary_erosion(osm,iterations=5);outd=nd.distance_transform_edt(~osm)
hi=(d>1.25)&((L<.42)|inner);hi=nd.binary_opening(hi)
lim=np.zeros_like(hi)
for y0,y1,x0,x1 in[(3090,3300,1840,2330),(2580,2640,2835,2960),(1285,1350,960,1045),(1240,1420,780,905),(560,930,2980,3430),(2620,2870,290,680),(3265,3420,2400,2570),(3320,3520,2835,2905),(2500,2552,2564,2612)]: lim[y0:y1,x0:x1]=True
hi&=~(lim&(outd>5))
lab,n=nd.label(hi);sz=np.bincount(lab.ravel());mn=np.array(nd.minimum(outd,lab,np.arange(n+1)));mx=np.array(nd.maximum(d,lab,np.arange(n+1)));ml=np.array(nd.mean(L,lab,np.arange(n+1)))
keep=((sz>30)&(mn<2)&(mx>1.7))|((sz>60)&(mx>1.8)&(ml<.33));keep[0]=False;core=keep[lab]
log('core',core.sum(),'comps',keep.sum(),'islets kept away from map',[(int(sz[i]),round(float(mx[i]),1),round(float(ml[i]),2)) for i in np.where(keep&(mn>=2))[0]][:30])
dist=nd.distance_transform_edt(~core)
op=nd.binary_opening(d>-.72,structure=np.ones((5,5)))
flat=np.zeros_like(core)
for y0,y1,x0,x1 in[(1900,2330,2130,2520),(2170,2330,1290,1620),(1600,1800,1250,1470),(1330,1400,1060,1170),(2470,2560,2520,2580),(2230,2440,2380,2520)]: flat[y0:y1,x0:x1]=True
ok=core|(op&(L<.5)&(dist<16))|(op&(dist<4))|(op&flat)
ok=nd.binary_closing(ok,iterations=2)|core;lab,n=nd.label(ok);has=np.bincount(lab.ravel(),core.ravel())>0;has[0]=False;ok=has[lab]
log('accepted',ok.sum())
gx=nd.gaussian_filter(d,1.5);g=np.hypot(*np.gradient(gx))
D=nd.distance_transform_edt(~ok).astype('f4')
edge=ok&(nd.distance_transform_edt(ok)<=6)
def nconv(v,m,s):
    f=max(1,int(s//4));vv=(v*m)[::1,::1]
    if f>1:
        H=4096//f*f;a=vv[:H,:H].reshape(H//f,f,H//f,f).mean((1,3));b=m[:H,:H].astype('f4').reshape(H//f,f,H//f,f).mean((1,3))
        a=nd.gaussian_filter(a,s/f);b=nd.gaussian_filter(b,s/f);r=a/np.maximum(b,1e-9)
        r=nd.zoom(r,f,order=1);r=np.pad(r,((0,4096-r.shape[0]),(0,4096-r.shape[1])),mode='edge');return r
    a=nd.gaussian_filter(vv,s);b=nd.gaussian_filter(m.astype('f4'),s);return a/np.maximum(b,1e-9)
es=np.minimum(d,1.0).astype('f4');E=None
sig=[2.5,8,24,70,200]
ev=[nconv(es,edge,s) for s in sig];gv=[nconv(g.astype('f4'),edge,s) for s in sig]
lv=np.clip(np.log2(np.maximum(D,1)/4)/np.log2(3)+.6,0,len(sig)-1.001);i=lv.astype(int);fr=lv-i
def pick(v):
    st=np.stack(v);a=np.take_along_axis(st,i[None],0)[0];b=np.take_along_axis(st,i[None]+1,0)[0];return a*(1-fr)+b*fr
es2=pick(ev);sl=np.clip(pick(gv),.05,.9);log('blend')
def noise(scale,seed):
    r=np.random.default_rng(seed).standard_normal((int(4096/scale)+4,)*2).astype('f4');z=nd.zoom(r,scale,order=3)[:4096,:4096];return z/z.std()
n1=noise(64,1)*.6+noise(24,2)*.3+noise(9,3)*.14
deep=6+0.075*np.minimum(D,420)+10*np.clip((D-150)/400,0,1)
fall=deep*(1-np.exp(-sl*1.1*D**.95/deep))
bed=es2-fall+n1*1.1*np.clip(D/30,0,1)*np.clip(fall/6,0,1)
bed=np.where(D>2,np.minimum(bed,-.8-.03*np.minimum(D,40)),bed)
def cap(y0,y1,x0,x1,z,f=14):
    m=np.zeros(d.shape,'f4');m[y0:y1,x0:x1]=1;m=nd.gaussian_filter(m,f);return z-46*(1-np.clip(m*1.5,0,1))**1.5
bed=np.maximum(bed,np.maximum(cap(1910,2262,2190,2478,-1.3),np.maximum(cap(2070,2340,1290,1500,-2.1),cap(1640,1760,1290,1460,-1.7)))+n1*.12)
h=np.where(ok,d,bed)
hs=nd.gaussian_filter(h,1.5);near=(D<6)&(nd.distance_transform_edt(ok)<3);h=np.where(near,hs,h)
# last pass: soften isolated one pixel spikes on the shore band
md=nd.median_filter(h[:, :],3);sp=(np.abs(h-md)>1.2)&(h<3);h=np.where(sp,md,h)
h=np.clip(h,-48,600).astype('f4');np.save('work/h.npy',h);np.save('work/ok.npy',ok);log('done',h.min(),h.max(),'spikes',sp.sum())
