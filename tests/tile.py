import sys
from PIL import Image
o,c,w,*f=sys.argv[1:];c=int(c);w=int(w);I=[Image.open(x+'.png').convert('RGB') for x in f];I=[i.resize((w,round(i.height*w/i.width)),Image.LANCZOS) for i in I];h=max(i.height for i in I)
s=Image.new('RGB',(w*c+6*(c-1),(h+6)*-(-len(I)//c)-6),(255,0,255))
for k,i in enumerate(I): s.paste(i,(k%c*(w+6),k//c*(h+6)))
s.save(o+'.png')
