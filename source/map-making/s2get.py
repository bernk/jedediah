import rasterio,numpy as np
from rasterio.warp import reproject,Resampling
from rasterio.windows import from_bounds
from rasterio.transform import from_origin
from concurrent.futures import ThreadPoolExecutor as TP
from PIL import Image
cx,cy=413135.0,5483608.0
B='https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/10/U/DV/'
def get(scene,ym,half,res,name):
    u=f'{B}{ym}/{scene}/TCI.tif'
    with rasterio.open(u) as s:
        w=from_bounds(cx-half,cy-half,cx+half,cy+half,s.transform);n=int(2*half/res)
        a=s.read(window=w,out_shape=(3,n,n),resampling=Resampling.average if res>10 else Resampling.cubic,boundless=False)
    Image.fromarray(a.transpose(1,2,0)).save(f'far/{name}.png');print(name,scene,a.shape,a.mean((1,2)))
jobs=[('S2A_10UDV_20240718_0_L2A','2024/7',8192,16,'s2_mid_jul24'),('S2A_10UDV_20240718_0_L2A','2024/7',2048,5,'s2_tile_jul24'),('S2A_10UDV_20230607_0_L2A','2023/6',2048,5,'s2_tile_jun23'),('S2A_10UDV_20220729_0_L2A','2022/7',2048,5,'s2_tile_jul22')]
def run(j):
    try: get(*j)
    except Exception as e: print(j[0],'ERR',str(e)[:200])
with TP(4) as ex: list(ex.map(run,jobs))
