import json,numpy as np,time
from scipy import ndimage as nd
from scipy.spatial import cKDTree as KD
from skimage.draw import disk
from pyproj import Transformer
from shapely.geometry import shape,Point
from shapely.ops import transform
from shapely.strtree import STRtree
t0=time.time();rng=np.random.default_rng(11)
def log(*a): print(round(time.time()-t0,1),*a,flush=True)
z=np.load('work/trees2.npz');Y,X,H=z['y'],z['x'],z['h'];m=np.load('work/masks.npz');h=np.load('work/h.npy')
n0=40980;base=np.arange(len(Y))<n0
at=lambda a,y=Y,x=X:a[np.clip(y.astype(int),0,4095),np.clip(x.astype(int),0,4095)].astype('f4')
# thin the filler trees, clear trails, buildings and beaches
B=[(1463,2214,7),(2315,2050,9),(2204,1982,8)]
keep=base|(rng.random(len(Y))<.5)
keep&=(at(m['dt'])>np.where(H>25,.7,1.5))&(at(h)>1.9)&~((at(m['soft'])>.5)&(H<9))
for x,y,r in B: keep&=np.hypot(X-x,Y-y)>r
for x,y in[(2432,2271),(1491,2180),(1410,1638),(2236,1966),(2389,2295),(1491,2201),(1234,1485),(2172,2006)]: keep&=np.hypot(X-x,Y-y)>3.2
Y,X,H,base=Y[keep],X[keep],H[keep],base[keep];n=len(Y);log('kept',n)
at=lambda a,y=Y,x=X:a[np.clip(y.astype(int),0,4095),np.clip(x.astype(int),0,4095)].astype('f4')
# stand mix from the BC forest inventory
T=Transformer.from_crs(4326,32610,always_xy=True).transform;ox,oy=411087.,5485656.
P=[];mix=[]
K={'FDC':0,'HW':1,'CW':2,'PL':3,'PLC':3,'RA':4,'MB':5,'DR':5}
for f in json.load(open('vri.json'))['features']:
    p=f['properties'];sp=[(K.get(p.get(f'SPECIES_CD_{i}')),p.get(f'SPECIES_PCT_{i}') or 0) for i in range(1,7) if p.get(f'SPECIES_CD_{i}') in K]
    if not sp: continue
    g=transform(T,shape(f['geometry']));w=np.zeros(6)
    for k,q in sp: w[k]+=q
    P.append(g);mix.append(w/w.sum())
tree=STRtree(P);W=np.tile(np.array([.82,.05,.05,.04,.04,0]),(n,1))
pts=[Point(ox+x,oy-y) for x,y in zip(X,Y)];q=tree.query(pts,predicate='within');W[q[0]]=np.array(mix)[q[1]];log('mix')
can=at(m['canw']);bald=at(m['bald']);sl=at(m['slope']);hh=at(h);mead=at(m['mead'])
sea=nd.distance_transform_edt(h>1.4);sd=at(sea.astype('f4'))
# arbutus like sunny rock and shore edges and stay short; pines take thin soil; alder and maple take damp hollows
sun=np.clip((sd<45)*.6+bald*.9,0,1.2)*np.clip((21-H)/9,0,1)
W[:,4]+=sun*.85;W[:,3]+=bald*np.clip((19-H)/8,0,1)*.35
W[:,1]*=np.where(H<8,.4,1);W[:,2]*=np.where(bald>.5,.2,1);W[:,5]+=(can<.6)*(mead>.08)*(H<20)*.8
W/=W.sum(1,keepdims=True);kind=(W.cumsum(1)<rng.random(n)[:,None]).sum(1).clip(0,5)
# orchard: low round trees in the field by the homestead
orch=(X>2120)&(X<2345)&(Y>1905)&(Y<2075)&(H<9.5);kind[orch]=6
# a few standing dead snags, silver, tall enough for eagles
sn=(rng.random(n)<.012)&(H>14)&(kind<4);kind[sn]=7
print('species',np.bincount(kind,minlength=8),'orchard',orch.sum())
np.savez('work/plants.npz',x=X,y=Y,h=H,k=kind)
# boulders and driftwood
hs=nd.gaussian_filter(h,1.2);gy,gx=np.gradient(hs)
cand=rng.uniform(4,4092,(420000,2));cy,cx=cand[:,0],cand[:,1];e=at(h,cy,cx);rk=at(m['rock'],cy,cx);so=at(m['soft'],cy,cx);s2=at(m['slope'],cy,cx);d2=at(m['dt'],cy,cx);cn=at(m['canw'],cy,cx)
pr=np.where((e>-1.2)&(e<3.2),.10*np.clip(rk+.25,0,1)+.02*so,np.where(e>=3.2,.028*rk*(s2<1.1)+.004*cn,0))*(d2>1.6)
sel=rng.random(len(e))<pr*2.6;R=np.c_[cx,cy][sel];rs=np.where(e[sel]<3.2,rng.gamma(2.2,.22,sel.sum())+.18,rng.gamma(2.0,.24,sel.sum())+.2).clip(.2,2.1)
print('rocks',len(R))
# driftwood sits just above ordinary high water on gentle shores
c2=rng.uniform(4,4092,(900000,2));e=at(h,c2[:,0],c2[:,1]);s3=at(m['slope'],c2[:,0],c2[:,1]);ln=(e>1.75)&(e<2.75)&(s3<.33);near=c2[ln]
wt=np.where(at(m['soft'],near[:,0],near[:,1])>.3,1,.35);wt=np.where(np.hypot(near[:,1]-2520,near[:,0]-2388)<45,3.0,wt)
sd3=at(nd.distance_transform_edt(h>.9).astype('f4'),near[:,0],near[:,1]);wt=wt*(sd3<9)
L=near[rng.random(len(near))<wt*.62];ang=np.arctan2(at(gy,L[:,0],L[:,1]),at(gx,L[:,0],L[:,1]))+np.pi/2+rng.normal(0,.35,len(L));ll=rng.gamma(4,1.1,len(L)).clip(1.4,11)
print('logs',len(L));np.savez('work/props.npz',rx=R[:,0],ry=R[:,1],rs=rs,lx=L[:,1],ly=L[:,0],la=ang,ll=ll);log('done')
