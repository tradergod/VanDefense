# 앱 아이콘(적응형 5종)과 스토어 이미지 : 확정 보스 + 캠핑카 + 좀비 그림을 합성
import os
from PIL import Image,ImageDraw,ImageFont,ImageFilter,ImageEnhance
A='../app/src/main/assets/www/art/'; Z='../docs/art_page/art/z_'; R='../app/src/main/res/'; T='../tools/store/'; os.makedirs(T,exist_ok=True)
def put(c,im,x,y,w,sh=60,glow=None):
    im=im.resize((w,round(im.height*w/im.width)),Image.LANCZOS); a=im.getchannel('A')
    for col,r,k in([(glow,34,1)] if glow else [])+[((0,0,0),sh,.9)]:
        m=Image.new('L',c.size,0); m.paste(a,(x,y+(0 if col==glow else 14))); m=m.filter(ImageFilter.GaussianBlur(r)).point(lambda v:min(255,int(v*k))); c.paste(Image.new('RGB',c.size,col),(0,0),m)
    c.paste(im,(x,y),im); return im.height
def dark(c,y0,y1,k):
    m=Image.new('L',(1,c.height)); [m.putpixel((0,y),int(255*k*max(0,min(1,(y-y0)/(y1-y0))))) for y in range(c.height)]; c.paste(Image.new('RGB',c.size,(6,3,3)),(0,0),m.resize(c.size))
v1=Image.open(A+'van1.webp').convert('RGBA')
# 아이콘
b=Image.open(A+'boss_seoul_3.webp').convert('RGB').crop((400,0,1000,600)).resize((1024,1024),Image.LANCZOS); b=ImageEnhance.Color(ImageEnhance.Brightness(b).enhance(1.25)).enhance(1.15); dark(b,560,1000,.85)
put(b,v1,205,505,620,26,(255,96,20))
for d,n in dict(mdpi=108,hdpi=162,xhdpi=216,xxhdpi=324,xxxhdpi=432).items(): b.resize((n,n),Image.LANCZOS).save(f'{R}mipmap-{d}/ic_bg.webp',quality=92,method=6)
b.crop((130,130,894,894)).resize((512,512),Image.LANCZOS).save(T+'icon_512.png')
# 대표 이미지 1024x500
f=Image.open(A+'boss_newyork_3.webp').convert('RGB').resize((1024,585),Image.LANCZOS).crop((0,0,1024,500)); W=Image.new('RGB',(1024,500)); W.paste(f,(0,0)); f=ImageEnhance.Brightness(W).enhance(1.15); dark(f,300,520,.75)
for z,x,by,w in(('newyork',700,452,82),('walker',800,446,72),('nurse',955,450,80),('runner',870,470,112),('hound',668,496,120),('brute',842,498,150)): q=Image.open(Z+z+'.webp').convert('RGBA'); put(f,q,x,by-round(q.height*w/q.width),w,10)
put(f,v1,290,262,350,14,(255,120,30))
f.save(T+'feature_plain_1024x500.png'); F=lambda s:ImageFont.truetype('C:/Windows/Fonts/NotoSansKR-Bold.ttf',s)
s=Image.new('RGBA',f.size,(0,0,0,0)); d=ImageDraw.Draw(s)
L=((40,40,78,'라스트',(245,232,205)),(40,132,78,'캠퍼',(245,232,205)),(44,242,30,'아빠가 갈게',(255,176,84)))
for x,y,z,t,c in L: d.text((x,y),t,font=F(z),fill=(0,0,0,255),stroke_width=9,stroke_fill=(0,0,0,255))
f=f.convert('RGBA'); g=s.filter(ImageFilter.GaussianBlur(9)); f.alpha_composite(g); f.alpha_composite(g); d=ImageDraw.Draw(f)
for x,y,z,t,c in L: d.text((x,y),t,font=F(z),fill=c)
f.convert('RGB').save(T+'feature_1024x500.png')
S=Image.new('RGB',(1560,512)); S.paste(Image.open(T+'icon_512.png'),(0,0)); S.paste(f.convert('RGB'),(530,0)); S.save('sheets/brand.jpg')
