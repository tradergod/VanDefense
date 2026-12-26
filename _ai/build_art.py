import cv2,json,os,sys,numpy as np
from PIL import Image
from cut import cut
W='../app/src/main/assets/www/'; A=W+'art/'; os.makedirs(A,exist_ok=True)
P=json.load(open('picks.json',encoding='utf8')); miss=[]
def src(id):
    v=P.get(id,{}); v=v if isinstance(v,dict) else {'s':v}; f=v.get('f',f"out/{v.get('id',id)}_{v.get('s',1)}.png"); return f,v
def pil(o): return Image.fromarray(cv2.cvtColor(o,cv2.COLOR_BGRA2RGBA))
full=[f'pano_{c}' for c in 'seoul tokyo sydney cairo paris london newyork'.split()]
C=[c[5:] for c in full]
full+=['ground_'+c for c in C]+['map_'+c for c in C]+[f'boss_{c}_{i}' for c in C for i in (1,2,3)]+['story_'+k for k in 'title pro1 pro2 pro3 pro4 seoul_end tokyo_end sydney_end cairo_end paris_end london_end end1 end2 end3 camp garage'.split()]
force=set(sys.argv[1:])
for k in full:
    f,v=src(k); o=A+k+'.webp'
    if not os.path.exists(f): miss.append(k); continue
    if os.path.exists(o) and os.path.getmtime(o)>os.path.getmtime('picks.json') and k not in force: continue
    im=Image.open(f).convert('RGB')
    if v.get('rect'): x,y,w=v['rect']; im=im.crop((x,y,x+w,y+round(w*768/1344))).resize((1344,768),Image.LANCZOS)
    if v.get('flip'): im=im.transpose(Image.FLIP_LEFT_RIGHT)
    if k.startswith('ground'): im=im.resize((1024,1024))
    im.save(o,quality=84,method=6)
S=[]
def spr(id,name,mw,mh,icon=None,**kw):
    f,v=src(id)
    if not os.path.exists(f): miss.append(id); return
    k={a:v[a] for a in ('thr','flip','floor','keep','opn') if a in v}; o=cv2.cvtColor(cv2.imread(f),cv2.COLOR_BGR2BGRA) if v.get('raw') else cut(f,**k)
    if v.get('crop'): h=o.shape[0]; o=o[:int(h*v['crop'])]
    if v.get('low'):
        h=o.shape[0]; z=int(h*(1-v['low'])); up=(o[int(h*(1-v['low']*1.6)):z,:,3]>120).any(0); up=np.convolve(up,np.ones(2*v.get('dil',0)+1),'same')>0; o[z:,~up]=0; xs=np.where((o[...,3]>20).any(0))[0]; o=o[:,xs.min():xs.max()+1].copy(); n=int(h*.05); o[-n:,:,3]=(o[-n:,:,3]*np.linspace(1,0,n)[:,None]).astype(np.uint8)
    p=pil(o)
    if icon: q=p.copy(); q.thumbnail((icon,icon),Image.LANCZOS); q.save(A+name+'.webp',quality=88,method=6)
    if id[:2]=='z_': os.makedirs('../docs/art_page/art',exist_ok=True); q=p.copy(); q.thumbnail((420,420),Image.LANCZOS); q.save('../docs/art_page/art/'+id+'.webp',quality=86)
    p=p.convert('RGBa'); r=min(mw/p.width,mh/p.height,1); p=p.resize((max(1,round(p.width*r)),max(1,round(p.height*r))),Image.LANCZOS).convert('RGBA')
    if mw>1: S.append((name,p))
for i in (1,2,3): spr(f'k_van{i}',f'van{i}',570,420,900)
for z in 'walker nurse runner brute spitter bloater screamer hound crow seoul tokyo sydney cairo paris london newyork'.split(): spr('z_'+z,z,330,320 if z!='brute' else 380)
for w in 'gun shot flame saw tesla mortar cryo rail'.split(): spr('w_'+w,'w_'+w,200,150,256)
for x in ('wreck0','wreck1','wreck2','crate'): spr('x_'+x,x,260,220)
for i in 'ram plate engine wheel medic radar scrap part core blueprint'.split(): spr('i_'+i,'i_'+i,1,1,256)
S.sort(key=lambda a:-a[1].height); at=Image.new('RGBA',(2048,2048)); J={}; x=y=2; rh=0
for n,p in S:
    lim=2046 if y+p.height<1534 else 1534
    if x+p.width>lim: x=2; y+=rh+4; rh=0
    lim=2046 if y+p.height<1534 else 1534
    if y+p.height>2046: raise SystemExit('atlas full '+n)
    at.paste(p,(x,y)); J[n]=dict(x=x,y=y,w=p.width,h=p.height); x+=p.width+4; rh=max(rh,p.height)
at.save(A+'atlas.webp',quality=90,method=6,exact=False)
DW=[400,425,450]; M={}
for i in (1,2,3):
    a=J.get(f'van{i}'); 
    if a: h=DW[i-1]*a['h']/a['w']; M[i]=[[round((fx-.5)*DW[i-1]),round(22-h*(1-fy))] for fx,fy in P['mounts'][str(i)]]
open(W+'js/atlas.js','w').write('window.G=window.G||{};G.ATLAS='+json.dumps(J)+';G.MOUNTS='+json.dumps(M)+';G.BOSSPOS='+json.dumps(P['bosspos'])+';\n')
print('sprites',len(S),'missing',len(miss),miss[:60]); print('MB',sum(os.path.getsize(A+f) for f in os.listdir(A))/1e6)
