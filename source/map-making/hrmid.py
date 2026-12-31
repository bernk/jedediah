import rasterio,numpy as np
from rasterio.warp import reproject,Resampling,transform_bounds
from rasterio.windows import from_bounds
from rasterio.transform import from_origin
cx,cy=413135.0,5483608.0
B="https://canelevation-dem.s3.ca-central-1.amazonaws.com/hrdem-mosaic-2m/1_4-mosaic-2m-"
for k in('dtm','dsm'):
    with rasterio.open(B+k+'.tif') as s:
        b=transform_bounds('EPSG:32610',s.crs,cx-8300,cy-8300,cx+8300,cy+8300);w=from_bounds(*b,s.transform).round_offsets().round_lengths()
        f=8;a=s.read(1,window=w,out_shape=(int(w.height)//f,int(w.width)//f),boundless=False,resampling=Resampling.nearest)
        t=s.window_transform(w)*rasterio.Affine.scale(w.width/a.shape[1],w.height/a.shape[0])
        o=np.full((1024,1024),np.nan,'f4');reproject(a,o,src_transform=t,src_crs=s.crs,src_nodata=s.nodata,dst_transform=from_origin(cx-8192,cy+8192,16,16),dst_crs='EPSG:32610',dst_nodata=np.nan,resampling=Resampling.bilinear)
        np.save(f'far/mid16_{k}.npy',o);print(k,a.shape,'valid',np.isfinite(o).mean(),np.nanmax(o),flush=True)
