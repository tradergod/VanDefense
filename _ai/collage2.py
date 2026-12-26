exec(open('collage.py').read().split("S=lambda n,im")[0]); S=lambda n,im:cv2.imwrite(f'comp/{n}.png',np.clip(im,0,255).astype(np.uint8)); Y=(30,150,235)
def vines(b,x0,x1,y0,y1,n,out,c,h,w=9):
    for i in range(n):
        x=rng.uniform(x0,x1); y=rng.uniform(y0,y1); s=-1 if x<(x0+x1)/2 else 1; d=rng.uniform(.4,1)*out; tent(b,[(x,y),(x+s*d*.5,y+rng.uniform(-60,140)),(x+s*d*.6,y+rng.uniform(-200,60)),(x+s*d,y+rng.uniform(-160,200))],rng.uniform(.5,1.3)*w,c,h)
b=L('boss_tokyo_1x_2'); vines(b,650,730,250,640,26,330,(20,16,48),(40,40,120),9); 
for x,y,r in((692,478,50),(690,330,22),(655,560,15),(730,560,15),(690,400,14)): eye(b,x,y,r,Y,0,.55)
S('tokyo1b',b)
b=L('boss_sydney_1_2'); vines(b,480,1240,470,600,30,260,(26,20,70),(60,50,150),13)
for x,y,r in((860,250,40),(600,310,20),(1040,330,20),(1190,360,16),(760,330,14)): eye(b,x,y,r,Y,-20,.45)
for x0,y0,x1,y1 in((530,430,560,250),(700,430,745,150),(900,430,960,200),(1080,430,1130,320),(640,430,620,240),(820,420,900,120)): tent(b,[(x0,y0),((x0+x1)/2+30,(y0+y1)/2),(x1,y1)],7,(24,20,80),(50,50,150))
S('sydney1b',b)
b=L('boss_london_1_2'); vines(b,480,770,60,600,30,330,(24,22,26),(60,70,64),11); eye(b,572,195,72,(50,215,150),0,.9); eye(b,737,195,30,(50,215,150),0,1.3); S('london1b',b)
import json
P={'tokyo1b':'(red Tokyo Tower infested by a parasite, black organic roots and tentacles wrapped around the steel lattice, several glowing amber eyes:1.3), typhoon storm clouds, ruined rainy street','sydney1b':'(Sydney Opera House infested by a parasite, dark red organic tentacles and veins crawling over the white shells, several glowing amber eyes:1.3), blazing orange sunset, dark harbor','london1b':'(Big Ben clock tower infested by a parasite, clock face is a glowing green eye, black organic roots and tentacles wrapped around the tower:1.3), thick fog, lightning'}
json.dump([dict(id='fuse_'+k,init='../comp/'+k,str=st,p=p,seeds=[sd]) for st,sd in((.52,1),(.58,2),(.64,3)) for k,p in P.items()],open('fuse2.json','w'))
