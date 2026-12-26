import sys,cv2,numpy as np
from cut import cut
T=[('paris',1,{}),('paris',1,dict(floor=1)),('paris',1,dict(thr=40)),('paris',2,{}),('newyork',1,{}),('newyork',1,dict(thr=34)),('newyork',1,dict(thr=46)),('newyork',2,{}),('newyork',3,dict(thr=34)),('newyork',3,{})]
S=np.zeros((2*360,5*330,3),np.uint8)
for n,(z,s,k) in enumerate(T):
    try: o=cut(f'out/z_{z}_{s}.png',**k)
    except Exception as e: print(z,s,k,e); continue
    r=min(320/o.shape[1],350/o.shape[0]); o=cv2.resize(o,None,fx=r,fy=r,interpolation=cv2.INTER_AREA); a=o[...,3:]/255.; c=np.full(o[...,:3].shape,(140,90,120)); c=c*(1-a)+o[...,:3]*a; y,x=n//5*360,n%5*330; S[y:y+o.shape[0],x:x+o.shape[1]]=c
cv2.imwrite('sheets/try.jpg',S)
