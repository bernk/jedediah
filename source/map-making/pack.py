import pathlib;ROOT=str(pathlib.Path(__file__).resolve().parents[2])+'/'
import numpy as np,zlib,struct,json,time,os,sys
from scipy import ndimage as nd
from PIL import Image
O=ROOT+'game/data/';t0=time.time()
def log(*a): print(round(time.time()-t0,1),*a,flush=True)
def png(a,p):  # plain 8 bit grey PNG, no row filter; bytes are data, not a picture
    H,W=a.shape;raw=np.zeros((H,W+1),'u1');raw[:,1:]=a
    ch=lambda t,d:struct.pack('>I',len(d))+t+d+struct.pack('>I',zlib.crc32(t+d))
    co=zlib.compressobj(9,zlib.DEFLATED,15,9,zlib.Z_DEFAULT_STRATEGY)
    open(p,'wb').write(b'\x89PNG\r\n\x1a\n'+ch(b'IHDR',struct.pack('>IIBBBBB',W,H,8,0,0,0,0))+ch(b'IDAT',co.compress(raw.tobytes())+co.flush())+ch(b'IEND',b''))
    log(p.split('/')[-1],a.shape,round(os.path.getsize(p)/1e6,2),'MB')
def med(q):  # LOCO-I predictor residual, zigzag, low bytes then high bytes
    q=q.astype('i4');a=np.zeros_like(q);b=np.zeros_like(q);c=np.zeros_like(q);a[:,1:]=q[:,:-1];b[1:]=q[:-1];c[1:,1:]=q[:-1,:-1];a[:,0]=b[:,0];b[0]=a[0]
    p=np.where(c>=np.maximum(a,b),np.minimum(a,b),np.where(c<=np.minimum(a,b),np.maximum(a,b),a+b-c));p[0,0]=0
    p[0,1:]=q[0,:-1];p[1:,0]=q[:-1,0]
    r=q-p;z=np.where(r>=0,2*r,-2*r-1);assert z.max()<65536
    return np.vstack([(z&255).astype('u1'),(z>>8).astype('u1')])
what=sys.argv[1]
if what=='height':
    h=np.load('work/h.npy');ok=np.load('work/ok.npy')
    yy,xx=np.mgrid[0:4096,0:4096]
    far=((xx+ (4096-yy)*0<900)&(yy>2350)&(yy-2350>(xx-250)*1.05))|((xx>2750)&(yy<1750)&((xx-2750)*1.25+0>yy-0))
    fine=nd.gaussian_filter(h,.55);co=nd.gaussian_filter(h,1.6)
    deep=nd.gaussian_filter(h,3.5)
    w=nd.gaussian_filter(far.astype('f4'),8);a=fine*(1-w)+co*w
    k=np.clip((-1.5-h)/1.5,0,1);a=a*(1-k)+deep*k
    q=np.round((a+60)/.02).astype('i4');cq=np.round((a+60)/.1).astype('i4')*5
    q=np.where((k>.99)|(w>.98),cq,q)
    np.save('work/hq.npy',(q*.02-60).astype('f4'))
    png(med(q),O+'height.png')
if what=='far':
    mid=np.load('far/mid16_dsm.npy');cop=np.load('far/mid16_cop.npy');f=np.load('far/far125.npy')
    m=np.where(np.isfinite(mid),mid,cop);m=np.where((cop<.9)&~(np.isfinite(mid)&(mid>1.5)),-40,np.maximum(m,1.5))
    f=np.where(f<.9,-60,np.maximum(f,3))
    png(med(np.round((m+60)/.25).astype('i4')),O+'mid.png');png(med(np.round((f+60)/1.0).astype('i4')),O+'far.png')
    s=np.asarray(Image.open('far/s2_mid_jul24.png')).astype('f4');land=(m>0)[...,None]
    # bleed land colour over the water so the coast has no blue rim
    w=land.astype('f4');acc=s*w
    for sg in(2,6,18,60):
        b=np.dstack([nd.gaussian_filter(acc[...,i],sg) for i in range(3)]);bw=nd.gaussian_filter(w[...,0],sg)[...,None];fill=b/np.maximum(bw,1e-4);good=(bw>.02)&(w<.5);acc=np.where(good,fill,acc);w=np.where(good,1,w)
    acc=np.where(w>.5,acc,np.array([34,42,30]));acc=np.clip(acc*1.0,0,255)
    Image.fromarray(np.clip((acc/255*2.4)**.85*255,0,255).astype('u1')).save(O+'midcolor.jpg',quality=82,subsampling=0);log('midcolor',os.path.getsize(O+'midcolor.jpg'))
if what=='cover':
    for i in(1,2): Image.open(f'work/cover{i}.png').save(O+f'cover{i}.jpg',quality=80,subsampling=0);log('cover',i,os.path.getsize(O+f'cover{i}.jpg')/1e6)
if what=='plants':
    p=np.load('work/plants.npz');r=np.load('work/props.npz')
    def rec(x,y,cols):  # sorted by 64 m chunk; count table + offsets in quarter metres
        cx,cy=(x//64).astype(int).clip(0,63),(y//64).astype(int).clip(0,63);o=np.lexsort((x%64,cy*64+cx));cnt=np.bincount(cy*64+cx,minlength=4096)
        out=[(cnt&255).astype('u1'),(cnt>>8).astype('u1'),np.floor((x%64)*4).astype('u1')[o],np.floor((y%64)*4).astype('u1')[o]]+[c.astype('u1')[o] for c in cols]
        return np.concatenate(out),len(x)
    T,nt=rec(p['x'],p['y'],[np.round(p['h']*4).clip(0,255),p['k']])
    R,nr=rec(r['rx'],r['ry'],[np.round(r['rs']*80).clip(1,255)])
    L,nl=rec(r['lx'],r['ly'],[np.round(r['ll']*20).clip(1,255),np.round((r['la']%(2*np.pi))/(2*np.pi)*255)])
    A=np.concatenate([T,R,L]);A=np.pad(A,(0,-len(A)%1024)).reshape(-1,1024);png(A,O+'plants.png');json.dump(dict(trees=nt,rocks=nr,logs=nl),open('work/counts.json','w'));print(nt,nr,nl)
