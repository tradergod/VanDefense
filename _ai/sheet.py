import sys,glob
from PIL import Image,ImageDraw
# sheet.py out.jpg cols cellw pattern...
o,c,w=sys.argv[1],int(sys.argv[2]),int(sys.argv[3])
fs=[f for p in sys.argv[4:] for f in sorted(glob.glob('out/'+p+'*.png'))]
ims=[]
for f in fs:
    im=Image.open(f).convert('RGB'); im.thumbnail((w,w)); ImageDraw.Draw(im).text((4,4),f[4:-4],fill=(255,0,0),stroke_width=2,stroke_fill=(255,255,255)); ims.append(im)
rows=[ims[i:i+c] for i in range(0,len(ims),c)]
H=sum(max(i.height for i in r) for r in rows); S=Image.new('RGB',(w*c,H)); y=0
for r in rows:
    for k,i in enumerate(r): S.paste(i,(k*w,y))
    y+=max(i.height for i in r)
S.save(o,quality=85)
