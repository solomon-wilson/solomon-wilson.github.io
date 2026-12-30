python3 -I ~/r3d/pano2.py ~/r3d/a/$1.npy ~/r3d/a/$1-far.npy ~/r3d/a/sky_full.png ~/r3d/t 4096 $2 ~/r3d/a/light.png && python3 -I -c "
from PIL import Image
a=Image.open('/tmp/strip.jpg'); a=a.resize((2000,int(2000*a.height/a.width))); f=Image.open('/root/r3d/t/frond.webp').resize((700,262)); o=Image.new('RGB',(2000,a.height+270),(120,140,170)); o.paste(a,(0,0)); o.paste(f,(0,a.height+4),f); o.paste(Image.open('/root/r3d/t/tar.webp').resize((262,262)),(800,a.height+4)); o.save('/tmp/m.png')"
