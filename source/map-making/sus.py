import numpy as np
from scipy import ndimage as nd
ok=np.load('work/ok.npy');osm=np.load('work/osm.npy');h=np.load('work/h.npy');L=nd.uniform_filter(np.load('work/lin.npy').astype('f4'),5)
outd=nd.distance_transform_edt(~osm);m=ok&(outd>9)&(h>1.2);lab,n=nd.label(m);ob=nd.find_objects(lab)
r=[]
for i,o in enumerate(ob,1):
    a=(lab[o]==i);
    if a.sum()<60: continue
    r.append((int(a.sum()),round(float(L[o][a].mean()),2),round(float(outd[o][a].max())),round(float(h[o][a].max()),1),(o[0].start,o[0].stop,o[1].start,o[1].stop)))
r.sort(key=lambda t:-t[2]);[print(x) for x in r[:45]]
