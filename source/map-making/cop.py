import rasterio,numpy as np,sys
from rasterio.warp import reproject,Resampling
from rasterio.transform import from_origin
from concurrent.futures import ThreadPoolExecutor as TP
# far: 128 km square @ 250 m ; mid: 16.384 km @ 16 m, both UTM10, centred on the tile
cx,cy=413135.0,5483608.0
def grid(half,res): n=int(2*half/res); return n,from_origin(cx-half,cy+half,res,res)
far=grid(64000,125); mid=grid(8192,16)
def one(t):
    la,lo=t;u=f"https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_N{la}_00_W{lo}_00_DEM/Copernicus_DSM_COG_10_N{la}_00_W{lo}_00_DEM.tif"
    out=[]
    try:
        with rasterio.open(u) as s:
            for (n,tr),dec in((far,4),(mid,1)):
                if dec==1 and t not in((49,125),(49,124)): out.append(None);continue
                a=s.read(1,out_shape=(s.height//dec,s.width//dec),resampling=Resampling.average) if dec>1 else s.read(1)
                st=s.transform*s.transform.scale(s.width/a.shape[1],s.height/a.shape[0])
                o=np.full((n,n),np.nan,'f4');reproject(a,o,src_transform=st,src_crs=s.crs,dst_transform=tr,dst_crs='EPSG:32610',dst_nodata=np.nan,resampling=Resampling.bilinear);out.append(o)
    except Exception as e: print(t,str(e)[:100]);return t,None
    return t,out
F=np.full((far[0],)*2,np.nan,'f4');M=np.full((mid[0],)*2,np.nan,'f4')
with TP(9) as ex:
    for t,o in ex.map(one,[(la,lo) for la in(48,49,50) for lo in(123,124,125,126)]):
        pass_=o
        if o is None: continue
        F=np.where(np.isfinite(o[0]),np.fmax(F,o[0]),F)
        if o[1] is not None: M=np.where(np.isfinite(o[1]),np.fmax(M,o[1]),M)
        print(t,'ok',flush=True)
np.save('far/far125.npy',F);np.save('far/mid16_cop.npy',M);print('far max',np.nanmax(F),'nan',np.isnan(F).mean(),'mid',np.nanmax(M),np.isnan(M).mean())
