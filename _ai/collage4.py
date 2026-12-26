import cv2,json,numpy as np
from PIL import Image,ImageFilter
r=np.random.default_rng(5)
# 결말 : 로고가 있는 차 위에 우리 캠핑카를 얹는다
im=Image.open('out/story_end3b_1.png').convert('RGB'); im2=np.array(im)
v=Image.open('../app/src/main/assets/www/art/van1.webp').convert('RGBA'); w=610; v=v.resize((w,round(v.height*w/v.width)),Image.LANCZOS)
m=np.zeros(im2.shape[:2],np.uint8); m[255:560,120:575]=255; small=cv2.resize(cv2.inpaint(cv2.resize(im2,None,fx=.25,fy=.25),cv2.resize(m,None,fx=.25,fy=.25),6,cv2.INPAINT_TELEA),(im.width,im.height)); a=cv2.GaussianBlur(m,(0,0),7)[...,None]/255.; im=Image.fromarray((im2*(1-a)+small*a).astype(np.uint8))
dk=Image.new('L',im.size,0); dk.paste(255,(60,600,640,645)); im.paste((14,9,9),(0,0),dk.filter(ImageFilter.GaussianBlur(12)))
x,y=35,632-v.height; im.paste(v,(x,y),v); q=np.array(im); m=np.zeros(q.shape[:2],np.uint8); m[690:768,1235:1344]=255; q=cv2.inpaint(q,m,5,cv2.INPAINT_TELEA); im=Image.fromarray(q); im.save('comp/end3c.png')
# 도쿄 : 콘크리트 벽에 크레용 낙서
b=cv2.imread('out/story_tokyo_endb_1.png'); H,W=b.shape[:2]; half=b[:, W-340:]; wall=cv2.resize(half,(W,H)); wall=(wall*.8+38).clip(0,255)
L=np.zeros((H,W),np.float32)
def stroke(p,t=9):
    p=np.array(p,np.float32); p+=r.normal(0,2.2,p.shape); p=np.stack([np.convolve(np.pad(p[:,i],2,'edge'),np.ones(5)/5,'valid') for i in (0,1)],-1)
    for k in range(3): cv2.polylines(L,[(p+r.normal(0,2.2,2)).astype(np.int32)],False,1.,t,cv2.LINE_AA)
cx,cy=760,350; th=np.linspace(0,5.6*np.pi,150); R=12+th*9.6; stroke(np.stack([cx+R*np.cos(th),cy+R*np.sin(th)*.96],-1))
t=np.linspace(0,1,60); stroke(np.stack([960-620*t,528+8*np.sin(t*9)],-1)); stroke(np.stack([960+0*t-40*t,528-70*t],-1)[:40])
stroke(np.stack([340-50*np.sin(t*np.pi),528-190*t],-1))
stroke(np.stack([345-60*t,345-120*t],-1)); stroke(np.stack([385-10*t,340-130*t],-1))
c=np.linspace(0,2*np.pi,40)
for ex,ey in((282,215),(374,200)): stroke(np.stack([ex+13*np.cos(c),ey+13*np.sin(c)],-1),7)
stroke(np.stack([330+36*np.cos(np.pi*(.15+.7*t)),415+22*np.sin(np.pi*(.15+.7*t))],-1),6)
for a in np.linspace(0,2*np.pi,11)[:-1]: stroke(np.stack([1130+(60+42*t)*np.cos(a),150+(60+42*t)*np.sin(a)],-1)[::4],7)
stroke(np.stack([1130+46*np.cos(c),150+46*np.sin(c)],-1),8)
g=cv2.GaussianBlur(r.normal(0,1,(H,W)).astype(np.float32),(0,0),1.3); g=g/g.std(); A=np.clip(cv2.GaussianBlur(L,(0,0),1.2)*(1.05+g*.42),0,1)[...,None]*.95
o=wall*(1-A)+np.array([48,196,250])*A
yy,xx=np.mgrid[0:H,0:W]; o*=(.42+.75*np.exp(-(((xx-660)/520.)**2+((yy-350)/330.)**2)))[...,None]
cv2.imwrite('comp/tokyoc.png',o.clip(0,255).astype(np.uint8))
json.dump([dict(id='story_end3c',init='../comp/end3c',str=.33,p='an old boxy cream and yellow motorhome RV camper parked on a spring beach at dusk, a father and his small daughter in a yellow raincoat sitting side by side seen from behind, cherry blossom tree, peaceful sea, hopeful',seeds=[1,2]),
dict(id='story_tokyo_endc',init='../comp/tokyoc',str=.3,p="child's yellow crayon line drawing of a snail and a sun on a grey concrete wall, flat scribble, abandoned shelter, light from a flashlight",seeds=[1])],open('fuse4.json','w'))
S=np.hstack([cv2.resize(cv2.imread('comp/end3c.png'),(780,446)),cv2.resize(o.clip(0,255).astype(np.uint8),(780,446))]); cv2.imwrite('sheets/try.jpg',S)
