import json,collections
from shapely.geometry import shape
f=json.load(open('vri.json'))['features'];tot=collections.Counter()
for x in f:
    p=x['properties'];a=(p.get('FEATURE_AREA_SQM')or 0)/1e4
    sp=[(p.get(f'SPECIES_CD_{i}'),p.get(f'SPECIES_PCT_{i}')) for i in range(1,7) if p.get(f'SPECIES_CD_{i}')]
    for s,q in sp: tot[s]+=a*q/100
    if a>4: print(round(a,1),p.get('BCLCS_LEVEL_1'),p.get('BCLCS_LEVEL_2'),p.get('BCLCS_LEVEL_4'),p.get('BCLCS_LEVEL_5'),p.get('LAND_COVER_CLASS_CD_1'),sp,'age',p.get('PROJ_AGE_1'),'ht',p.get('PROJ_HEIGHT_1'))
print({k:round(v) for k,v in tot.items()})
