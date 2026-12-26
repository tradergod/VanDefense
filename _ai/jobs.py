import json
J=[]
def a(id,p,w=1344,h=768,seeds=(1,2),**k): J.append(dict(id=id,p=p,w=w,h=h,seeds=list(seeds),**k))
C={
'seoul':('Seoul at night in heavy monsoon rain, N Seoul Tower on Namsan mountain, ruined korean city, neon reflections on wet street','heavy rain, teal and crimson neon glow'),
'tokyo':('Tokyo in a violent typhoon, red Tokyo Tower, ruined japanese city, swirling storm clouds, flying debris','typhoon spiral clouds, deep green and red'),
'sydney':('Sydney harbour at blazing sunset, Sydney Opera House white shells, Harbour Bridge, ruined city','burning orange and violet sunset'),
'cairo':('Cairo desert at scorching summer noon, Great Sphinx and pyramids of Giza, ruined mudbrick city, sandstorm on horizon','golden sun, heat haze, turquoise sky'),
'paris':('Paris in autumn, Eiffel Tower, ruined haussmann buildings, golden falling leaves, overcast sky','amber and rust autumn foliage'),
'london':('London in thick fog with lightning, Big Ben clock tower, ruined victorian buildings, gas lamps','green-grey fog, blue lightning'),
'newyork':('New York in a snowstorm, frozen harbor, Statue of Liberty, ruined skyscrapers covered in snow and ice','cold blue snow, pale green aurora'),
}
for k,(s,m) in C.items():
    a('pano_'+k,f'dark romanticism oil painting, visible painterly brushwork, atmospheric perspective, deep depth, wide cinematic view of {s}, {m}, volumetric light, dramatic clouds, dark fantasy concept art, highly detailed, masterpiece',1536,640,(1,2,3),tile=1,raw=1,neg='people, vehicle, naive art, abstract, palette knife, water reflection')
    a('map_'+k,f'high aerial birds eye view of {s}, winding road through ruined city districts, {m}',1344,768,(1,2),neg='people')
G={'seoul':'wet cracked asphalt with puddles','tokyo':'wet dark asphalt with debris and puddles','sydney':'cracked sandstone pavement, warm orange light','cairo':'desert sand with cracked stone slabs','paris':'old cobblestone covered with fallen autumn leaves','london':'dark wet victorian cobblestone','newyork':'snow covered cracked asphalt with ice and tire tracks'}
for k,s in G.items(): a('ground_'+k,f'top down texture of {s}, seamless ground surface, even lighting',1024,1024,(1,2),tile=2,neg='objects, horizon, perspective, people, buildings')
W=', street foreground at the bottom, viewed from the street'
B={
'seoul':['(tall slender TV tower with round observation deck:1.3), N Seoul Tower on a hill, infested by a giant parasite, fleshy roots and thousands of rusty padlocks growing like scales on the tower, one glowing red eye on the observation deck, heavy rain at night',
 '(colossal monster fused with a tall TV tower with round observation deck and antenna:1.3), N Seoul Tower, huge fanged mouth in the deck, tentacle roots with rusty padlock scales, glowing red eyes, heavy rain at night, lightning',
 'gigantic demonic dragon worm coiled around a (tall broken TV tower with antenna:1.3), burning red core in open ribcage, many eyes, padlock scales, city on fire, heavy rain at night'],
'tokyo':['red Tokyo Tower infested by parasite, black webs and flesh cocoons on red steel lattice, typhoon clouds, many small glowing eyes',
 'colossal spider monster made from red steel lattice tower, four steel girder legs walking over the city, glowing yellow eyes, typhoon storm',
 'gigantic demonic red spider queen with oni mask face and steel tower horns, open abdomen with burning core, lightning, typhoon vortex'],
'sydney':['Sydney Opera House infested by parasite, white shells cracking open like giant clams with flesh and teeth inside, blazing sunset, harbor',
 'colossal sea monster with white opera house shells as armored back, long siren tentacles, screaming mouths, blazing orange sunset, harbor waves',
 'gigantic demonic siren leviathan, crown of white sail shells, glowing violet throat core, tentacles, blood red sunset, giant waves'],
'cairo':['Great Sphinx infested by parasite, cracked stone face with glowing orange eyes, black roots bursting from the stone, pyramids, scorching sun',
 'colossal living Sphinx monster standing up, lion body of cracked stone and flesh, roaring skull face, pyramids, sandstorm, scorching sun',
 'gigantic demonic jackal headed sphinx king, golden broken armor, burning sun core in chest, wings of sand, pyramids, blazing sky'],
'paris':['Eiffel Tower infested by parasite, veil of web and flesh hanging from the iron lattice like a bridal veil, autumn leaves, overcast sky',
 'colossal monster bride made from iron Eiffel Tower lattice, pale skull face, long torn veil, iron claws, swirling autumn leaves',
 'gigantic demonic iron queen with Eiffel Tower crown, open iron ribcage with burning heart core, burning wedding dress, swirling autumn leaves, fire'],
'london':['Big Ben clock tower infested by parasite, clock face turned into a huge eye, black roots and flesh, thick fog, lightning',
 'colossal monster made from Big Ben, clock face as a cyclops eye, stone arms with gears, huge fanged mouth, thick green fog, lightning',
 'gigantic demonic clockwork judge with a broken clock halo, bell in open ribcage glowing green, stone wings, gears, fog, lightning'],
'newyork':['Statue of Liberty infested by parasite, black roots crawling over frozen green copper, glowing eyes, snowstorm, frozen harbor',
 'colossal monster Statue of Liberty walking, cracked copper face with fanged mouth, tentacle robe, torch with green fire, snowstorm',
 'gigantic demonic mother goddess, spiked crown of bones, six arms, burning core in the chest, robe of roots, ice storm, green aurora'],
}
for k,l in B.items():
    for i,p in enumerate(l): a(f'boss_{k}_{i+1}',p+W,1344,768,(1,2,3),neg='car, vehicle, volkswagen')
F='a tired korean father in his forties with short black hair and stubble, brown worn jacket'
D='a small korean girl, nine years old, short black bob hair, yellow raincoat'
V='an old boxy cream and yellow motorhome RV camper'
S={
'title':f'{V} with headlights driving alone on a ruined highway toward a huge monstrous city, epic red sky, seen from behind',
'pro1':'dim car repair garage at night, a man repairing an ambulance, a phone glowing on the workbench, warm lamp, melancholic',
'pro2':'city collapsing at night, crowds of zombies in fire and smoke, huge black roots growing over the skyscrapers',
'pro3':f'airport runway at night in rain, {F}, seen from behind, watching a big transport plane fly away, heartbreaking',
'pro4':f'{F}, sitting in the driver seat of a camper van, holding a small toy tape recorder, dashboard light, tears',
'seoul_end':'close up of rusty love padlocks on a fence in rain, one small yellow padlock glowing warmly, city lights behind',
'tokyo_end':'crayon drawing of a yellow snail on a ruined concrete wall inside an abandoned shelter, beam of light, childlike drawing',
'sydney_end':f'{D}, seen from behind, looking at the orange sunset ocean from a ship deck',
'cairo_end':f'{F}, sitting beside {V} in the desert at dusk, reading a small birthday card, campfire',
'paris_end':f'{F}, wrapping a bandage around his infected black veined left arm, autumn leaves, inside a ruined cafe, sorrow',
'london_end':'ruined laboratory below a clock tower, a locked steel door, a white lab coat on a chair, old tape recorder, one candle, green fog, sorrow',
'end1':f'{D}, running to hug {F}, inside a frozen golden torch chamber, snow falling, warm light, emotional',
'end2':f'{D}, holding the hand of {F} who kneels, his left arm black with infection, warm glowing light, tears, emotional',
'end3':f'{V} parked on a spring beach at golden sunset, campfire, a father and a small girl sitting together, cherry blossom petals, peaceful, hopeful',
'camp':f'{V} parked in dark ruined forest at night, small campfire, stars, lonely and warm',
'garage':f'interior of a dark workshop, tools, chains, weapon parts on the walls, warm sparks, empty center',
}
for k,p in S.items(): a('story_'+k,p,1344,768,(1,2))
I=', full body, isolated on plain flat light grey background, centered, dark fantasy oil painting, thick brush strokes, dramatic light, highly detailed'
IN='scenery, landscape, ground, multiple views, character sheet, cropped, frame'
Z={
'walker':'one shambling rotten zombie man in torn suit, walking to the left, side view, arms reaching forward',
'nurse':'one shambling rotten zombie woman in torn hospital clothes, walking to the left, side view, arms reaching forward',
'runner':'one thin feral zombie sprinting to the left, side view, dynamic running pose, torn hoodie',
'brute':'one huge muscular mutant zombie brute with giant fists, walking to the left, side view, hulking',
'spitter':'one hunched zombie with swollen glowing green throat, walking to the left, side view, toxic green slime',
'bloater':'one very fat bloated zombie with glowing orange pustules on the belly, walking to the left, side view',
'screamer':'one tall pale screaming zombie woman with long black hair and wide open mouth, floating, side view facing left',
'hound':'one rotten undead zombie dog with exposed ribs, running to the left, side view, red eyes',
'crow':'one monstrous undead crow with spread wings flying to the left, side view, red eyes',
'seoul':'one zombie in a torn transparent raincoat holding a broken umbrella, walking to the left, side view',
'tokyo':'one undead samurai zombie in broken red armor with katana, walking to the left, side view',
'sydney':'one drowned zombie covered with coral and barnacles and seaweed, walking to the left, side view',
'cairo':'one ancient mummy with golden mask and torn bandages, walking to the left, side view, glowing eyes',
'paris':'one zombie ballerina in torn white dress and porcelain mask, side view facing left',
'london':'one undead plague doctor with beak mask and black coat holding a lantern, walking to the left, side view',
'newyork':'one frozen zombie firefighter covered in ice with an axe, walking to the left, side view',
}
for k,p in Z.items(): a('z_'+k,p+I,896,896,(1,2,3),neg=IN,raw=1)
K={
'van1':'one old boxy cream and yellow motorhome RV camper with cab-over bunk, rusty, flat side view, facing right',
'van2':'one boxy yellow motorhome RV camper with cab-over bunk, welded steel armor plates, spiked front ram bumper, flat side view, facing right, post apocalyptic war rig',
'van3':'one massive armored boxy yellow and black motorhome RV fortress, thick steel plates, spikes, huge ram plow, glowing orange engine, flat side view, facing right, post apocalyptic war rig',
}
for k,p in K.items(): a('k_'+k,p+I,1216,832,(1,2,3,4,5,6),neg=IN+', driver, front view, weapons, volkswagen, car brand emblem, minibus',raw=1)
T={
'gun':'one heavy machine gun turret with ammo belt','shot':'one wide quadruple barrel shotgun cannon turret','flame':'one flamethrower turret with red fuel tank','saw':'one circular saw blade launcher turret','tesla':'one tesla coil turret with copper rings and blue electricity','mortar':'one short thick mortar cannon turret aiming up','cryo':'one frost cannon turret with blue ice crystals and frozen tank','rail':'one long futuristic railgun turret with glowing violet coils'}
for k,p in T.items(): a('w_'+k,p+', post apocalyptic scrap metal weapon on a round base, exact side view, barrel pointing right, no people'+I,896,896,(1,2,3),neg=IN+', person, hands, soldier',raw=1)
P={'ram':'one spiked steel battering ram bumper','plate':'one thick riveted steel armor plate','engine':'one powerful V8 engine block with glowing exhaust','wheel':'one huge offroad wheel with chains and spikes','medic':'one old red medical repair kit box with wrench and bandage','radar':'one scrap metal radar dish antenna with green screen',
'scrap':'pile of rusty scrap metal, gears and bolts','part':'one glowing golden mechanical gear part','core':'one glowing red crystal heart with black roots, magical core','blueprint':'one old rolled parchment blueprint with a wax seal','tape':'one small yellow toy cassette tape recorder','icon':'x'}
for k,p in P.items():
    if k!='icon': a('i_'+k,p+I,896,896,(1,2),neg=IN+', person',raw=1)
a('icon','close up of an old boxy yellow motorhome RV camper with glowing headlights and a gun turret on the roof, charging out of flames, zombie hands, red sky, strong composition',1024,1024,(1,2,3,4))
a('feature',f'{V} with roof turret driving to the right, fighting a horde of zombies, giant monster tower behind in stormy sky, epic wide composition',1536,768,(1,2,3))
X={'wreck0':'one burnt wrecked car, rusty','wreck1':'one pile of concrete rubble with bent steel bars','wreck2':'one broken barricade made of tires and scrap wood and barbed wire','crate':'one old military wooden supply crate with a warm glow inside'}
for k,p in X.items(): a('x_'+k,p+I,896,896,(1,2,3),neg=IN+', person',raw=1)
a('boss_tokyo_2b','(red and white steel lattice Tokyo Tower standing on giant spider legs:1.4), glowing eyes on the tower, red girders, colossal walking tower monster, typhoon storm, ruined tokyo street',1344,768,(1,2,3),neg='car')
a('boss_tokyo_3b','(gigantic demonic spider with a red steel lattice Tokyo Tower growing from its back:1.4), burning core, oni mask face, lightning, typhoon vortex, ruined tokyo street',1344,768,(1,2,3),neg='car')
O=['k_','boss_','pano','z_','w_','x_','ground','story','icon','i_','map','feature']
J.sort(key=lambda j:next(n for n,o in enumerate(O) if j['id'].startswith(o)))
json.dump(J,open('jobs.json','w'),indent=0)
print(len(J),sum(len(j['seeds']) for j in J))
