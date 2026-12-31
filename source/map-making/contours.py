# Contour lines of the real terrain, simplified for the loading screen
import numpy as np, json
from scipy import ndimage as nd
import contourpy, shapely
h=np.load('work/hq.npy').astype('f4')
s=nd.gaussian_filter(h,5)[::5,::5]; n=s.shape[0]
g=contourpy.contour_generator(z=s)
U=5
out=[]
# the area shown: Jedediah with its close islets
x0,x1,z0,z1=-1210,1190,-1400,1360
for lev in [1,20,40,60,80,100,120,135]:
    paths=[]
    for l in g.lines(lev):
        P=l*U-2048
        L=shapely.LineString(P)
        c=L.centroid
        if not(x0<c.x<x1 and z0<c.y<z1): continue
        if L.length<(260 if lev<=1 else 220): continue
        a,b,c2,d2=L.bounds
        if lev==1: print('coast',[round(v) for v in L.bounds],round(L.length))
        if a<x0 or b<z0 or c2>x1 or d2>z1: continue
        Q=np.asarray(L.simplify(3 if lev==1 else 4.5).coords)
        q=np.round((Q-[x0,z0])/2).astype(int)
        d=np.diff(q,axis=0); d=d[(d!=0).any(1)]
        paths.append((L.length,'M%d %d'%tuple(q[0])+'l'+' '.join('%d %d'%tuple(v) for v in d)))
    paths.sort(reverse=True)
    out.append((lev,[p for _,p in paths]))
    print(lev,len(paths),sum(len(p) for _,p in paths))
json.dump(out,open('work/contours.json','w'))
W,H=(x1-x0)//2,(z1-z0)//2
svg=f'<svg viewBox="0 0 {W} {H}" xmlns="http://www.w3.org/2000/svg">'+''.join(f'<path d="{p}" fill="none" stroke="#a9c3a0" stroke-width="{2.4 if lev==1 else 1.2}"/>' for lev,ps in out for p in ps)+'</svg>'
open('work/contours.svg','w').write('<body style="background:#12302a;margin:0">'+svg)
print('total',len(svg),W,H)
