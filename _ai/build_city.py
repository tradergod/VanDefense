"""도시별 건물 묶음(1024) → art/city_*.webp, js/sheet.js"""
import cv2, json, os, numpy as np
from PIL import Image
from cut import cut, comp
W='../app/src/main/assets/www/'; C='seoul tokyo sydney cairo paris london newyork'.split()
LM=dict(seoul=2,tokyo=1,sydney=4,cairo=1,paris=4,london=1,newyork=1); B={c:[(i,1) for i in range(3)] for c in C}; B['seoul']=[(0,2),(1,1),(2,1),(3,1)]; B['paris'][2]=(2,4); B['london'][2]=(2,4)
def clean(f,thr=24):
    """배경과 색이 같고 바깥과 이어진 자투리를 지운다"""
    im=cv2.imread(f); o=cut(f); H,Wd=im.shape[:2]; bg=np.median(np.concatenate([im[:40,:40].reshape(-1,3),im[:40,-40:].reshape(-1,3)]),0)
    h,w=o.shape[:2]; rgb=o[...,:3].astype(float); g=(np.abs(rgb-bg).max(-1)<thr)|(o[...,3]<30)|((rgb.max(-1)-rgb.min(-1)<14)&(rgb.min(-1)>118)&(np.abs(cv2.Laplacian(cv2.GaussianBlur(o[...,:3],(0,0),2).astype(np.float32).mean(-1),cv2.CV_32F))<1.1))
    p=np.pad(cv2.erode(g.astype(np.uint8),np.ones((3,3))),1,constant_values=1); n,l=cv2.connectedComponents(p); out=cv2.dilate((l==l[0,0]).astype(np.uint8),np.ones((5,5)))[1:-1,1:-1]
    a=((out==0)&(o[...,3]>90)).astype(np.uint8); a=cv2.morphologyEx(a,cv2.MORPH_OPEN,np.ones((5,5))); n,l,st,_=cv2.connectedComponentsWithStats(a); a=(np.isin(l,1+np.where(st[1:,4]>st[1:,4].max()*.04)[0])).astype(np.float32)
    al=np.minimum(o[...,3],np.clip((cv2.GaussianBlur(a,(0,0),1.2)-.4)/.5,0,1)*255); o[...,3]=al.astype(np.uint8); ys,xs=np.where(al>30); return o[ys.min():ys.max()+1,xs.min():xs.max()+1]
def pil(o,mw,mh):
    p=Image.fromarray(cv2.cvtColor(o,cv2.COLOR_BGRA2RGBA)).convert('RGBa'); r=min(mw/p.width,mh/p.height,1); return p.resize((round(p.width*r),round(p.height*r)),Image.LANCZOS).convert('RGBA')
dirty={'lm_seoul','lm_sydney','lm_paris','lm_tokyo'}
common=[(k,pil(cut(f'out/p_{k}_1.png'),m,m)) for k,m in (('nest',250),('camp',220),('root',190))]; J={}; prev=[]
for c in C:
    S=list(common); f=f'out/lm_{c}_{LM[c]}.png'; o=clean(f) if 'lm_'+c in dirty else cut(f); prev.append(o); S.append(('lm',pil(o,400,440)))
    for n,(i,s) in enumerate(B[c]): o=cut(f'out/b_{c}_{i}_{s}.png'); S.append((f'b{n}',pil(o,320,350 if len(B[c])<4 else 320)))
    S.append(('tree',pil(cut(f'out/t_{c}_1.png'),200,230))); S.sort(key=lambda a:-a[1].height)
    at=Image.new('RGBA',(1024,1024)); x=y=2; rh=0; J[c]={}
    for n,p in S:
        if x+p.width>1022: x=2; y+=rh+4; rh=0
        if y+p.height>1022: raise SystemExit(f'가득 참 {c} {n} {y}')
        at.paste(p,(x,y)); J[c][n]=dict(x=x,y=y,w=p.width,h=p.height); x+=p.width+4; rh=max(rh,p.height)
    at.save(W+f'art/city_{c}.webp',quality=86,method=6); print(c,y+rh,os.path.getsize(W+f'art/city_{c}.webp')//1024,'KB')
open(W+'js/sheet.js','w').write('window.G=window.G||{};G.SHEET='+json.dumps(J,separators=(',',':'))+';\n')
cv2.imwrite('H:/temp/claude/s/751821534568/scratchpad/lm.png',comp([cv2.resize(o,None,fx=300/max(o.shape[:2]),fy=300/max(o.shape[:2]),interpolation=cv2.INTER_AREA) for o in prev],7,300))
