import cv2,numpy as np
rng=np.random.default_rng(3); L=lambda f:cv2.imread(f'out/{f}.png').astype(np.float32); W,H=1344,768
yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
def glow(im,x,y,r,c,a=1): 
    d=np.exp(-(((xx-x)**2+(yy-y)**2)/(r*r))); im+=d[...,None]*np.array(c,np.float32)*a
def eye(im,x,y,r,c=(20,140,255),ang=0,sq=.62):
    t=np.deg2rad(ang); u=((xx-x)*np.cos(t)+(yy-y)*np.sin(t))/r; v=(-(xx-x)*np.sin(t)+(yy-y)*np.cos(t))/(r*sq); d=np.sqrt(u*u+v*v)
    s=np.clip((1.35-d)*6,0,1)[...,None]; im[:]=im*(1-s)+np.array([12,8,14],np.float32)*s
    al=np.clip((1-np.sqrt(u*u+(v*1.05)**2))*8,0,1)[...,None]; di=np.sqrt((xx-x)**2+(yy-y)**2)/(r*sq); tex=.75+.25*np.sin(np.arctan2(yy-y,xx-x)*23); col=np.array(c,np.float32)*(1.25-di*.55)[...,None]*tex[...,None]; col=np.where((di<1.05)[...,None],col,np.array([70,90,150],np.float32)*.8)
    im[:]=im*(1-al)+np.clip(col,0,255)*al; sl=(np.abs(u)<.09*(1-np.abs(v)*.9))&(np.abs(v)<.95); im[sl]=(5,3,6); glow(im,x,y,r*1.9,c,.55)
def tent(im,p,w,c=(28,20,34),hi=(70,60,130)):
    p=np.array(p,float); t=np.linspace(0,1,90); n=len(p); from math import comb
    q=sum(comb(n-1,i)*((1-t)**(n-1-i))[:,None]*(t**i)[:,None]*p[i] for i in range(n))
    for i in range(len(q)-1):
        k=w*(1-t[i])**.8+2; a=tuple(int(v) for v in q[i]); b=tuple(int(v) for v in q[i+1]); cv2.line(im,a,b,c,int(k*2),cv2.LINE_AA); 
    for i in range(0,len(q)-1): k=w*(1-t[i])**.8+2; cv2.line(im,(int(q[i][0]-k*.4),int(q[i][1]-k*.4)),(int(q[i+1][0]-k*.4),int(q[i+1][1]-k*.4)),hi,max(1,int(k*.35)),cv2.LINE_AA)
def teeth(im,x0,x1,y,h,n,sag=0,inner=(20,14,120)):
    X=np.linspace(x0,x1,n*2+1); f=lambda x:y+sag*(1-((x-(x0+x1)/2)/((x1-x0)/2))**2)
    P=[(x,f(x)-h*.5) for x in X]+[(x,f(x)+h*1.0*(1-((x-(x0+x1)/2)/((x1-x0)/2))**2)+4) for x in X[::-1]]; cv2.fillPoly(im,[np.int32(P)],inner,cv2.LINE_AA)
    for i in range(n):
        a,b,m=X[2*i],X[2*i+2],X[2*i+1]; k=h*(.55+.5*rng.random()); cv2.fillPoly(im,[np.int32([(a,f(a)-h*.5),(b,f(b)-h*.5),(m,f(m)-h*.5+k)])],(150,190,205),cv2.LINE_AA)
        e=1-((m-(x0+x1)/2)/((x1-x0)/2))**2; yb=f(m)+h*e; cv2.fillPoly(im,[np.int32([(a+3,yb+3),(b-3,yb+3),(m,yb-k*.6*e)])],(120,160,180),cv2.LINE_AA)
def paste(im,src,m,x,y,s):
    src=cv2.resize(src,None,fx=s,fy=s,interpolation=cv2.INTER_AREA if s<1 else cv2.INTER_CUBIC); m=cv2.resize(m.astype(np.float32),(src.shape[1],src.shape[0])); m=cv2.GaussianBlur(m,(0,0),1.5)[...,None]; h,w=src.shape[:2]; x,y=int(x),int(y); x0,y0=max(0,x),max(0,y); x1,y1=min(W,x+w),min(H,y+h); im[y0:y1,x0:x1]=im[y0:y1,x0:x1]*(1-m[y0-y:y1-y,x0-x:x1-x])+src[y0-y:y1-y,x0-x:x1-x]*m[y0-y:y1-y,x0-x:x1-x]
def shrink(f,s,x,y): b=L(f); bg=cv2.GaussianBlur(cv2.resize(b[:260],(W,H)),(0,0),14)*.8; m=np.zeros((H,W),np.float32); m[0:,:]=1; e=60; r=np.minimum(np.minimum(np.arange(W),np.arange(W)[::-1])/e,1); t=np.minimum(np.arange(H)/e,1); m=(r[None,:]*t[:,None]); paste(bg,b,m,x,y,s); return bg
def tower():
    t=L('boss_tokyo_1x_2')[0:640,590:790]; hs=cv2.cvtColor(t.astype(np.uint8),cv2.COLOR_BGR2HSV); m=((hs[...,0]<8)|(hs[...,0]>172))&(hs[...,1]>130)&(hs[...,2]>60); m=cv2.morphologyEx(m.astype(np.uint8),cv2.MORPH_CLOSE,np.ones((9,9))); return t,m
def shells():
    t=L('boss_sydney_1_2')[30:460,450:1290]; m=np.zeros(t.shape[:2],np.uint8); P=[[(8,390),(12,270),(60,265),(105,310),(118,390)],[(108,400),(115,170),(160,160),(245,190),(205,300),(190,400)],[(262,415),(260,150),(290,60),(345,5),(420,20),(490,80),(512,150),(430,300),(400,420)],[(430,420),(500,230),(560,195),(612,200),(560,300),(505,420)],[(540,420),(600,320),(612,280),(640,300),(640,420)],[(630,420),(640,320),(760,275),(830,280),(770,350),(750,420)]]
    for p in P: cv2.fillPoly(m,[np.int32(p)],1)
    return t,m
S=lambda n,im:cv2.imwrite(f'comp/{n}.png',np.clip(im,0,255).astype(np.uint8))
Y=(30,190,255); R=(40,50,255)
b=L('boss_seoul_1_2'); 
for x,y,r in((666,165,62),(520,150,30),(812,150,30),(600,205,17),(735,208,17)): eye(b,x,y,r,R)
teeth(b,560,772,265,46,11,16); [tent(b,p,w) for p,w in(([(600,300),(420,420),(330,300),(250,420)],24),([(740,300),(960,430),(1010,290),(1130,380)],24),([(630,520),(420,600),(380,500),(280,560)],18),([(710,520),(900,610),(980,520),(1090,600)],18))]; S('seoul1',b)
b=L('boss_tokyo_1x_2')
for p,w in(([(690,500),(500,420),(430,640),(300,470)],26),([(690,500),(880,420),(940,640),(1050,450)],26),([(690,350),(560,250),(480,360),(400,230)],16),([(690,350),(820,250),(900,360),(960,200)],16),([(690,620),(520,600),(430,740),(300,650)],24),([(690,620),(860,600),(940,740),(1060,640)],24)): tent(b,p,w,(22,18,60),(50,50,190))
for x,y,r in((692,478,70),(690,330,34),(650,405,16),(730,405,16)): eye(b,x,y,r,Y)
teeth(b,615,770,590,44,9,14); S('tokyo1',b)
t,m=tower(); b=shrink('boss_tokyo_2_3',.76,162,184); b[...,2]*=1.12; paste(b,t,m,613,-262,.75); eye(b,688,120,22,Y); S('tokyo2',b)
b=shrink('boss_tokyo_3_3',.80,134,154); paste(b,t,m,705,-280,.85); eye(b,790,110,24,Y); S('tokyo3',b)
b=L('boss_sydney_1_2'); teeth(b,560,1180,440,62,22,10)
for x,y,r in((860,235,60),(600,310,28),(1025,330,26),(1190,360,24)): eye(b,x,y,r,Y,-8)
for p,w in(([(480,600),(300,560),(330,330),(200,300)],30),([(620,620),(480,520),(400,640),(330,480)],22),([(1180,600),(1300,520),(1210,330),(1320,200)],30),([(800,640),(780,540),(900,600),(960,520)],18)): tent(b,p,w,(30,24,90),(80,70,200))
S('sydney1',b)
t,m=shells(); b=L('boss_sydney_2_2'); paste(b,t,m,560,-10,.84); S('sydney2',b)
b=cv2.resize(L('boss_sydney_3_3')[30:478,560:1344],(W,H),interpolation=cv2.INTER_CUBIC); paste(b,t,m,640,60,.9); S('sydney3',b)
b=cv2.resize(L('boss_cairo_1x_2')[330:696,250:890],(W,H),interpolation=cv2.INTER_CUBIC)
for x,y in((520,292),(603,292)): eye(b,x,y,30,(20,130,255))
teeth(b,500,625,398,34,9,8)
for p in([(560,230),(540,180),(575,150),(550,90)],[(620,330),(680,380),(660,450),(720,520)],[(490,330),(430,400),(460,470),(400,560)]): cv2.polylines(b,[np.int32(p)],False,(30,120,255),5,cv2.LINE_AA)
for p,w in(([(420,640),(200,600),(230,380),(90,350)],34),([(720,640),(900,560),(860,380),(1010,320)],34),([(640,700),(840,740),(980,600),(1120,640)],26)): tent(b,p,w,(14,18,30),(40,70,110))
S('cairo1',b)
t=L('boss_cairo_1x_2')[410:660,400:625]; m=np.zeros(t.shape[:2],np.uint8); cv2.fillPoly(m,[np.int32([(110,4),(70,15),(48,50),(10,120),(12,132),(60,145),(75,170),(95,235),(170,235),(190,180),(212,140),(205,110),(165,40),(145,12)])],1); b=L('boss_cairo_2_2'); paste(b,t,m,395,0,1.72)
for x in(560,622): eye(b,x,105,22,(20,130,255))
teeth(b,535,650,185,42,8,8); S('cairo2',b)
b=L('boss_paris_1_2')
for p in([(400,330),(955,330),(1010,560),(900,470),(800,600),(690,480),(560,610),(470,480),(350,590)],[(515,90),(795,90),(850,300),(760,230),(670,320),(580,240),(470,310)]):
    o=b.copy(); cv2.fillPoly(o,[np.int32(p)],(190,200,205),cv2.LINE_AA); o=cv2.GaussianBlur(o,(0,0),3); st=(.42+.16*np.sin(xx*.11+np.sin(yy*.02)*2))[...,None]; b[:]=b*(1-st)+o*st
for x,y,r in((670,350,58),(520,350,26),(820,350,26),(600,120,24),(715,120,24)): eye(b,x,y,r,Y)
teeth(b,560,790,440,46,11,18); [tent(b,p,w) for p,w in(([(400,500),(230,440),(260,250),(130,220)],24),([(940,500),(1110,420),(1090,250),(1230,200)],24))]; S('paris1',b)
b=L('boss_london_1_2'); eye(b,572,195,78,(60,255,190),0,.9); eye(b,737,195,34,(60,255,190),0,1.3); teeth(b,480,770,370,74,13,14)
for p,w in(([(470,300),(300,330),(330,120),(190,90)],26),([(780,300),(960,330),(930,120),(1080,80)],26),([(480,600),(330,520),(260,680),(120,560)],30),([(770,600),(930,520),(1010,680),(1150,560)],30)): tent(b,p,w)
S('london1',b)
