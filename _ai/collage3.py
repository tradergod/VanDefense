src=open('collage2.py').read(); exec(src.split("b=L('boss_tokyo_1x_2')")[0])
b=L('boss_seoul_1_2'); vines(b,560,780,170,620,34,380,(16,14,26),(50,40,90),11)
for x,y,r in((666,175,54),(545,160,24),(790,160,24),(600,214,13),(735,214,13)): eye(b,x,y,r,(40,50,245),0,.6)
S('seoul1b',b)
b=L('boss_paris_1_2'); vines(b,440,940,120,560,36,320,(20,22,32),(60,66,84),11)
for x,y,r in((680,345,46),(545,345,20),(815,345,20),(610,120,18),(715,120,18)): eye(b,x,y,r,(30,120,240),0,.6)
S('paris1b',b)
import json
P={'seoul1b':'(tall TV tower with round observation deck infested by a parasite, several glowing red eyes on the deck, black organic roots and tentacles wrapped around the tower:1.3), rusty chains, heavy rain at night, city below','paris1b':'(Eiffel Tower infested by a parasite, several glowing amber eyes, black organic roots and tentacles wrapped around the iron lattice, torn white veil:1.3), falling autumn leaves, overcast sky, wet street'}
json.dump([dict(id='fuse_'+k,init='../comp/'+k,str=st,p=p,seeds=[sd]) for st,sd in((.5,1),(.55,2)) for k,p in P.items()],open('fuse3.json','w'))
