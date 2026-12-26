import cv2, numpy as np
def cut(fn, thr=16, flip=False, maxw=None, maxh=None, floor=None, keep=1, opn=3, it=6):
    im=cv2.imread(fn); H,W=im.shape[:2]; sc=0.75; s=cv2.resize(im,None,fx=sc,fy=sc,interpolation=cv2.INTER_AREA); h,w=s.shape[:2]
    lab=cv2.cvtColor(cv2.bilateralFilter(s,7,30,7),cv2.COLOR_BGR2LAB).astype(np.float32)
    yy,xx=np.mgrid[0:h,0:w].astype(np.float32); X=np.stack([np.ones_like(xx),xx/w,yy/h,(xx/w)**2,(yy/h)**2,xx*yy/w/h],-1)
    b=np.zeros((h,w),bool); m=int(w*.05); b[:m]=1; b[:, :m]=1; b[:, -m:]=1; b[-m:]=1
    bg=np.zeros_like(lab)
    for c in range(3):
        sel=b.copy()
        for _ in range(4):
            k,*_r=np.linalg.lstsq(X[sel],lab[...,c][sel],rcond=None); f=X@k; r=np.abs(lab[...,c]-f); sel=b&(r<max(6,np.percentile(r[b],70)))
        bg[...,c]=f
    d=np.sqrt((((lab-bg)*np.array([.75,1.6,1.6]))**2).sum(-1)); near=(d<thr).astype(np.uint8)
    ff=np.pad(near,1,constant_values=1); n,l=cv2.connectedComponents(ff); sure=(l==l[0,0])[1:-1,1:-1]
    g=np.full((h,w),cv2.GC_PR_FGD,np.uint8); g[sure]=cv2.GC_PR_BGD; g[cv2.erode(sure.astype(np.uint8),np.ones((9,9)))>0]=cv2.GC_BGD
    core=cv2.erode((d>thr*2.6).astype(np.uint8),np.ones((5,5))); g[(core>0)&~sure]=cv2.GC_FGD
    try: cv2.grabCut(s,g,None,np.zeros((1,65)),np.zeros((1,65)),it,cv2.GC_INIT_WITH_MASK)
    except cv2.error as e: print('gc',fn,e)
    a=((g==1)|(g==3)).astype(np.uint8)
    if floor: a[int(h*floor):]=0
    o=cv2.morphologyEx(a,cv2.MORPH_OPEN,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(opn,opn)))
    n,l,st,_=cv2.connectedComponentsWithStats(o); 
    if n<2: raise SystemExit('empty '+fn)
    ar=st[1:,4]; big=ar.max(); ok=np.isin(l,1+np.where(ar>=big*(.02 if keep>1 else .5))[0]); a=ok.astype(np.uint8)
    inv=1-a; n,l,st,_=cv2.connectedComponentsWithStats(inv)
    for i in range(1,n):
        if st[i,4]<w*h*.0006: a[l==i]=1
    A=cv2.GaussianBlur(cv2.resize(a.astype(np.float32),(W,H),interpolation=cv2.INTER_LINEAR),(0,0),1.3); A=np.clip((A-.45)/.45,0,1)
    F=im.astype(np.float32); hard=(A>.95).astype(np.float32); k=(0,0)
    num=cv2.GaussianBlur(F*hard[...,None],k,4); den=cv2.GaussianBlur(hard,k,4)[...,None]; ex=num/np.maximum(den,1e-3); F=np.where(((A<.95)&(den[...,0]>.02))[...,None],ex,F)
    out=np.dstack([np.clip(F,0,255),A*255]).astype(np.uint8); ys,xs=np.where(A>.1); out=out[ys.min():ys.max()+1,xs.min():xs.max()+1]
    if flip: out=out[:,::-1]
    r=1
    if maxw: r=min(r,maxw/out.shape[1])
    if maxh: r=min(r,maxh/out.shape[0])
    if r<1:
        p=out.astype(np.float32); p[...,:3]*=p[...,3:]/255; p=cv2.resize(p,None,fx=r,fy=r,interpolation=cv2.INTER_AREA); p[...,:3]/=np.maximum(p[...,3:]/255,1e-3); out=np.clip(p,0,255).astype(np.uint8)
    return out
def comp(outs,cols=4,cell=460,bg=(60,30,60)):
    R=[]; 
    for i in range(0,len(outs),cols):
        row=[]
        for o in outs[i:i+cols]+[None]*(cols-len(outs[i:i+cols])):
            c=np.full((cell,cell,3),bg,np.uint8)
            if o is not None:
                f=min(cell/o.shape[1],cell/o.shape[0],1); q=cv2.resize(o,None,fx=f,fy=f,interpolation=cv2.INTER_AREA); al=q[...,3:]/255.; y=cell-q.shape[0]; c[y:,:q.shape[1]]=(c[y:,:q.shape[1]]*(1-al)+q[...,:3]*al)
            row.append(c)
        R.append(np.hstack(row))
    return np.vstack(R)
if __name__=='__main__':
    import sys
    cv2.imwrite(sys.argv[1],comp([cut(f) for f in sys.argv[2:]]))
