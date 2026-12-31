#!/bin/bash
# zoo.sh prefix quality size cols hour items...
cd "$(dirname "$(readlink -f "$0")")"; P=$1;Q=$2;S=$3;C=$4;H=$5;shift 5; n=$#;k=$(( (n+2)/3 ));i=0;F=""
while [ $# -gt 0 ]; do i=$((i+1)); m=$(( $#<k ? $# : k )); timeout 110 node zoo.js $P$i $Q $S $H "${@:1:$m}" > $P$i.log 2>&1 & for j in $(seq 0 $((m-1))); do F="$F $P$i-$j.png"; done; shift $m; done; wait; cat $P?.log
python3 -I - $P $C $F <<'P'
import sys,os
from PIL import Image
p,c,f=sys.argv[1],int(sys.argv[2]),[x for x in sys.argv[3:] if os.path.exists(x)];I=[Image.open(k).convert('RGB') for k in f];w,h=I[0].size;s=min(1,1920/(w*c));w,h=int(w*s),int(h*s)
o=Image.new('RGB',(w*c,h*-(-len(I)//c)))
for i,m in enumerate(I): o.paste(m.resize((w,h),Image.LANCZOS),(i%c*w,i//c*h))
o.save(f'{p}.png')
P
