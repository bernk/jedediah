import urllib.request,re,json,sys,concurrent.futures as cf
B='https://sentinel-cogs.s3.us-west-2.amazonaws.com/'
def ls(p):
    x=urllib.request.urlopen(B+'?list-type=2&delimiter=/&prefix='+p,timeout=30).read().decode();return re.findall(r'<Prefix>([^<]+/)</Prefix>',x)
jobs=[f'sentinel-s2-l2a-cogs/10/U/DV/{y}/{m}/' for y in(2022,2023,2024,2025) for m in(6,7,8,9)]
with cf.ThreadPoolExecutor(16) as ex:
    sc=sorted({s for r in ex.map(ls,jobs) for s in r if s.count('/')>6})
    def meta(s):
        n=s.rstrip('/').split('/')[-1]
        try:
            j=json.load(urllib.request.urlopen(B+s+n+'.json',timeout=30));p=j['properties'];return (round(p['eo:cloud_cover'],2),n,s,p.get('view:sun_elevation'),p.get('s2:nodata_pixel_percentage'))
        except Exception as e: return (999,n,str(e)[:60],0,0)
    r=sorted(ex.map(meta,sc))
print(len(sc));[print(x) for x in r[:14]]
