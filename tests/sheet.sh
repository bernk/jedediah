#!/bin/bash
# usage: sheet.sh prefix quality size cols "view" ... ; runs views in up to 3 parallel browsers and tiles them
cd "$(dirname "$(readlink -f "$0")")"; P=$1;Q=$2;S=$3;C=$4;shift 4; n=$#; k=$(( (n+2)/3 )); i=0
while [ $# -gt 0 ]; do i=$((i+1)); timeout 110 node shot.js $P $Q $S "${@:1:$k}" > $P$i.log 2>&1 & ALL="$ALL $(for v in "${@:1:$k}"; do echo ${v%%|*}; done)"; shift $(( $#<k ? $# : k )); done; wait
cat $P?.log | grep -v '^log'
python3 -I - $P $C $ALL <<'P'
import sys
from PIL import Image
p,c,n=sys.argv[1],int(sys.argv[2]),sys.argv[3:];I=[Image.open(f'{p}-{k}.png').convert('RGB') for k in n];w,h=I[0].size;s=min(1,1920/(w*c));w,h=int(w*s),int(h*s)
o=Image.new('RGB',(w*c,h*-(-len(I)//c)))
for i,m in enumerate(I): o.paste(m.resize((w,h),Image.LANCZOS),(i%c*w,i//c*h))
o.save(f'{p}.png')
P
