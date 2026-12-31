from PIL import Image,ImageOps
import numpy as np
a=Image.open('far/s2_tile_jun23.png');b=Image.open('far/s2_mid_jul24.png')
def boost(i): 
    x=np.asarray(i).astype('f4')/255; x=np.clip(x*2.6,0,1)**.8; return Image.fromarray((x*255).astype('u1'))
w=Image.new('RGB',(1640,820));w.paste(boost(a).resize((820,820)),(0,0));w.paste(boost(b).resize((820,820)),(820,0));w.save('sat.png')
