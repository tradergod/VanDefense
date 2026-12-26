/* 전투 화면 : 시뮬레이션 상태와 사건을 그림으로 */
(function (G) {
'use strict';
const V = G.V = {}, R = G.R, W3 = [1, 1, 1];
let P = [], nums = [], corpses = [], arcs = [], tr = [], rings = [], T = 0, shake = 0, flash = 0, bmix = 0, bfrom = 0, bto = 0, vb = 0, slowmo = 0, camx = 0, camy = 0, wk = [];
const rnd = (a, b) => a + Math.random() * (b - a), EL = { gun:[1, .85, .5], shot:[1, .7, .35], tesla:[.55, .8, 1], mortar:[1, .6, .25], flame:[1, .5, .15], saw:[.95, .9, .8], cryo:[.6, .9, 1], rail:[.85, .6, 1], burn:[1, .5, .15], boom:[1, .55, .2], ram:[1, .9, .5], thorn:[.9, .6, .5] };
V.reset = () => { P = []; nums = []; corpses = []; arcs = []; tr = []; rings = []; shake = flash = bmix = 0; bfrom = bto = 0; slowmo = 0; wk = [0, 0, 0, 0, 0, 0]; };
V.slow = () => slowmo > 0 ? .25 : 1;
const part = (nm, x, y, vx, vy, life, sz, col, o) => { if (P.length < 520) P.push(Object.assign({ nm, x, y, vx, vy, life, max:life, sz, col, add:1, g:0, dr:.2, gr:0, rot:rnd(0, 6), vr:0 }, o)); };
/* 보스 그림을 화면에 맞추는 변환 [x, y, scale, 괴물중심x] */
V.xf = (ci, p) => { const cx = (G.BOSSPOS[G.CITIES[ci].id] || [])[p] || 672, s = Math.max(R.W / 1344, 720 / 768) * 1.1; let x = R.W * .66 - cx * s; x = Math.min(0, Math.max(R.W - 1344 * s, x)); return [x, -14, s, cx]; };
V.bossX = (ci, p) => { const x = V.xf(ci, p); return x[0] + x[3] * x[2]; };
V.events = (b, ui) => {
  const A = G.A;
  for (const e of b.ev) switch (e.k) {
    case 'shot': { const m = b.muzzle({ slot:e.slot }), n = e.n || 1; for (let i = 0; i < n; i++) tr.push({ x0:m.x, y0:m.y, x1:e.tx + (n > 1 ? rnd(-70, 70) : rnd(-8, 8)), y1:e.ty + (n > 1 ? rnd(-50, 50) : rnd(-8, 8)), t:.07, c:EL[e.w], w:n > 1 ? 7 : 9 }); part('glow', m.x + 22, m.y, 0, 0, .07, n > 1 ? 120 : 74, EL.gun); if (Math.random() < .6) part('smoke', m.x + 16, m.y, rnd(10, 50), rnd(-30, -10), .5, 26, [.5, .47, .43], { add:0, gr:50, a:.35 }); for (let i = 0; i < 2; i++) part('streak', e.tx, e.ty, rnd(-160, 160), rnd(-170, 30), .22, 18, EL.gun, { al:1, g:400 }); A.sfx(e.w === 'gun' ? 'gun' : 'shot'); break; }
    case 'flame': { const m = b.muzzle({ slot:e.slot }), a = Math.atan2(e.ty + 40 - m.y, e.tx - m.x); for (let i = 0; i < 3; i++) { const q = a + rnd(-.16, .16), s = rnd(520, 760); part('smoke', m.x + 14, m.y, Math.cos(q) * s, Math.sin(q) * s, rnd(.35, .6), 24, [1, rnd(.35, .62), .12], { gr:190, dr:.12, a:.9 }); } if (Math.random() < .3) part('smoke', e.tx, e.ty, rnd(-20, 40), -70, .9, 40, [.16, .13, .12], { add:0, gr:80, a:.4 }); A.sfx('flame'); break; }
    case 'zap': arcs.push({ pts:e.pts, t:.2, s:Math.random() * 99 }); e.pts.slice(1).forEach(p => part('glow', p[0], p[1], 0, 0, .2, 90, EL.tesla)); A.sfx('zap'); break;
    case 'ice': arcs.push({ ice:1, pts:[[e.x, e.y], [e.tx, e.ty]], t:.16, s:0 }); for (let i = 0; i < 5; i++) part('dot', e.tx, e.ty, rnd(-90, 90), rnd(-110, 40), .5, rnd(4, 9), [.75, .95, 1], { g:220 }); part('smoke', e.tx, e.ty, 0, -10, .5, 50, [.6, .85, 1], { gr:70, a:.35 }); A.sfx('ice'); break;
    case 'rail': { const l = Math.hypot(e.tx - e.x, e.ty - e.y) || 1; arcs.push({ rail:1, pts:[[e.x, e.y], [e.x + (e.tx - e.x) / l * 1900, e.y + (e.ty - e.y) / l * 1900]], t:.34, s:0 }); shake = Math.max(shake, 7); part('glow', e.x + 30, e.y, 0, 0, .3, 220, EL.rail); A.sfx('rail'); break; }
    case 'mortar': part('glow', e.x, e.y - 10, 0, 0, .1, 110, EL.mortar); part('smoke', e.x, e.y - 10, rnd(-10, 30), -60, .8, 40, [.45, .42, .4], { add:0, gr:70, a:.5 }); A.sfx('mortar'); break;
    case 'saw': A.sfx('saw'); break;
    case 'blast': boom(e); A.sfx(e.src === 'acid' ? 'acid' : 'boom'); break;
    case 'dmg': { if (!G.M.s.set.dmg || e.v < 1) break; const o = nums.find(u => u.src === e.src && u.big === e.big && u.t > .42 && Math.abs(u.x - e.x) < 70 && Math.abs(u.oy - e.y) < 60); if (o) { o.raw += e.v; o.v = fmt(o.raw); } else if (nums.length < 22) nums.push({ x:e.x + rnd(-14, 14), y:e.y - 24 - Math.random() * 22, oy:e.y, raw:e.v, src:e.src, v:fmt(e.v), t:.7, big:e.big, c:e.big ? [1, .82, .25] : EL[e.src] || W3 }); break; }
    case 'kill': corpses.push({ ...e, t:.85, v:rnd(.7, 1.2) }); { const d = G.depth(e.y); for (let i = 0; i < (e.elite ? 26 : 9); i++) part('smoke', e.x + rnd(-24, 24), e.y - rnd(10, e.h * d * .9), rnd(-60, 60), rnd(-80, 10), rnd(.5, 1.1), rnd(16, 34), [.10, .07, .08], { add:0, gr:26, a:.75 }); for (let i = 0; i < 4; i++) part('dot', e.x, e.y - 40, rnd(-150, 150), rnd(-240, -60), .8, rnd(3, 6), [1, .8, .35], { g:700 }); } if (e.elite) { shake = 14; slowmo = .5; } A.sfx('die'); break;
    case 'hurt': shake = Math.max(shake, Math.min(16, 4 + e.v / b.van.mhp * 130)); for (let i = 0; i < 6; i++) part('streak', b.van.x + rnd(60, 180), b.van.y - rnd(30, 120), rnd(-220, 220), rnd(-260, 0), .35, 24, [1, .75, .35], { al:1, g:700 }); A.sfx('hurt'); ui.vib(18); break;
    case 'block': if (Math.random() < .3) part('ring', b.van.x, b.van.y - 80, 0, 0, .25, 330, [.5, .8, 1]); break;
    case 'bite': break;
    case 'ram': part('glow', e.x, e.y - 50, 0, 0, .15, 170, EL.ram); shake = Math.max(shake, 6); A.sfx('ram'); break;
    case 'crash': shake = 12; for (let i = 0; i < 16; i++) part('dot', e.x, e.y - 30, rnd(-240, 240), rnd(-330, -40), .8, rnd(4, 11), [.35, .28, .22], { add:0, g:800 }); A.sfx('ram'); break;
    case 'crate': nums.push({ x:e.x, y:e.y - 90, v:'' + e.v, t:1, big:1, c:[1, .85, .3] }); for (let i = 0; i < 12; i++) part('dot', e.x, e.y - 40, rnd(-150, 150), rnd(-260, -60), .7, 6, [1, .8, .3], { g:600 }); A.sfx('coin'); break;
    case 'spit': A.sfx('acid'); break;
    case 'slam': if (e.type === 'lane') { for (let x = 0; x < R.W; x += 70) { part('smoke', x, e.y, rnd(-30, 30), rnd(-260, -120), .7, 60, [.25, .18, .16], { add:0, gr:110, a:.8 }); part('glow', x, e.y, 0, 0, .25, 170, G.CITIES[b.ci].glow); } } else boom({ x:e.x, y:e.y, r:e.r * 1.3, src:'slam' }); shake = 15; A.sfx('slam'); break;
    case 'tele': A.sfx('tele'); break;
    case 'phase': if (e.p > 0) { bfrom = e.p - 1; bto = e.p; bmix = .001; flash = 1; shake = 22; slowmo = .7; vb = 1; } A.sfx('roar'); ui.phase(e.p); b.boss.x = V.bossX(b.ci, e.p); break;
    case 'weak': A.sfx('weak'); ui.tip('weak', '붉은 약점이 드러나면 눌러서 집중 사격'); break;
    case 'weakhit': rings.push({ x:e.x, y:e.y, t:.4, r:150, c:[1, .8, .3] }); shake = 8; A.sfx('crit'); break;
    case 'focus': rings.push({ x:e.x, y:e.y, t:.35, r:70, c:[1, .9, .6] }); A.sfx('tap'); break;
    case 'charge': A.sfx('roar'); ui.toast('큰 공격이 온다! 피해를 집중해 끊어라', 1); break;
    case 'break': flash = .7; shake = 14; ui.toast('공격을 끊었다! 약점 노출'); A.sfx('crit'); break;
    case 'ult': flash = 1; shake = 26; A.sfx('slam'); break;
    case 'roar': ui.toast(G.U.josa(G.WEAPONS[b.weps[e.slot].id].name, '이', '가') + ' 잠시 멈췄다', 1); shake = 10; A.sfx('roar'); break;
    case 'gust': ui.toast('돌풍!'); shake = 8; A.sfx('wind'); break;
    case 'song': ui.toast('자장가가 울린다. 망자들이 빨라진다', 1); A.lullaby(1); break;
    case 'thunder': flash = .9; arcs.push({ pts:[[e.x + rnd(-80, 80), -20], [e.x + rnd(-40, 40), 200], [e.x, e.y]], t:.25, s:7, big:1 }); A.sfx('thunder'); break;
    case 'skill': if (e.id === 'repair') { for (let i = 0; i < 22; i++) part('dot', b.van.x + rnd(-180, 180), b.van.y - rnd(0, 170), 0, rnd(-90, -30), 1, 7, [.6, 1, .6]); A.sfx('heal'); } else if (e.id === 'nitro') { A.sfx('nitro'); ui.vib(40); } else A.sfx('whistle'); break;
    case 'tier': { const m = b.muzzle({ slot:e.slot }); rings.push({ x:m.x, y:m.y, t:.5, r:120, c:[1, .8, .35] }); for (let i = 0; i < 14; i++) part('dot', m.x, m.y, rnd(-150, 150), rnd(-220, 20), .7, 6, [1, .8, .35], { g:400 }); A.sfx('up'); wk[e.slot] = 1; break; }
    case 'offer': ui.offer(b); break;
    case 'hope': flash = 1; ui.toast('"아빠, 일어나!"'); A.sfx('heal'); break;
    case 'win': slowmo = 1.1; shake = b.boss ? 30 : 6; flash = b.boss ? 1.4 : .3; A.sfx(b.boss ? 'roar' : 'up'); ui.end(b, 'win'); break;
    case 'lose': slowmo = 1.2; shake = 24; A.sfx('slam'); ui.end(b, 'lose'); break;
  }
  b.ev.length = 0;
};
const fmt = v => v >= 1e4 ? (v / 1e3).toFixed(v < 1e5 ? 1 : 0) + 'K' : '' + Math.round(v);
function boom(e) { const ac = e.src === 'acid', el = e.src === 'tesla', c = ac ? [.5, .95, .25] : el ? EL.tesla : [1, .58, .22]; rings.push({ x:e.x, y:e.y - 10, t:.35, r:e.r * 1.5, c }); part('glow', e.x, e.y - 30, 0, 0, .28, e.r * 3.6, c); for (let i = 0; i < 9; i++) part('smoke', e.x + rnd(-e.r, e.r) * .5, e.y - rnd(0, 50), rnd(-90, 90), rnd(-150, -20), rnd(.4, .8), e.r * .5, ac ? [.4, .8, .2] : [1, rnd(.35, .6), .15], { gr:e.r * .6, a:.8 }); if (!ac) for (let i = 0; i < 5; i++) part('smoke', e.x + rnd(-e.r, e.r) * .5, e.y - 40, rnd(-30, 30), rnd(-110, -40), rnd(.9, 1.5), e.r * .5, [.13, .11, .10], { add:0, gr:e.r * .7, a:.6 }); for (let i = 0; i < 8; i++) part('streak', e.x, e.y - 20, rnd(-420, 420), rnd(-420, -40), .45, 30, c, { al:1, g:900 }); shake = Math.max(shake, Math.min(10, e.r / 18)); }
function bolt(pts, s, w, col, a) { for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], L = Math.hypot(x1 - x0, y1 - y0), k = Math.max(3, L / 34 | 0); let px = x0, py = y0; for (let j = 1; j <= k; j++) { const f = j / k, o = j === k ? 0 : (Math.sin(s + j * 12.9898 + i * 78.2 + (T * 30 | 0) * 3.7) * 43758.5 % 1) * 26, nx = x0 + (x1 - x0) * f - (y1 - y0) / L * o, ny = y0 + (y1 - y0) * f + (x1 - x0) / L * o; R.line('beam', px, py, nx, ny, w * 2.6, col, a * .5); R.line('beam', px, py, nx, ny, w, W3, a); px = nx; py = ny; } } }
V.draw = (b, dt) => {
  T += dt; const C = b.city, v = b.van, B = b.boss, sdt = b.pause || b.offer ? 0 : dt; if (slowmo > 0) slowmo -= dt; const pd = sdt * (slowmo > 0 ? .35 : 1);
  shake *= Math.pow(.0025, dt); flash = Math.max(0, flash - dt * 1.9); if (C.fx === 'storm' || C.fx === 'rain' || C.fx === 'fog') if (Math.random() < dt * .055) flash = Math.max(flash, .55);
  const tx = -(v.y - 548) * .05; camx += (tx - camx) * .1; const sx = shake * Math.sin(T * 71) * .8, sy = shake * Math.cos(T * 83) * .8, cx = sx, cy = sy; camy = Math.sin(T * .6) * 3;
  if (bmix > 0) { bmix = Math.min(1, bmix + dt / 1.7); if (bmix >= 1) { bfrom = bto; bmix = 0; } }
  const id = C.id, o = { city:C, t:T, scroll:b.scroll + (B ? 0 : 0), g:'ground_' + id, flash, vx:v.x + v.hw - 24, vy:v.y - 14, sx:Math.sin(T * .35) * 5 + sx * .4 - camx, sy:camy + sy * .4 + (v.y - 548) * .05 };
  if (B) { o.boss = 1; o.a = `boss_${id}_${bfrom + 1}`; o.xa = V.xf(b.ci, bfrom); o.b = `boss_${id}_${bto + 1}`; o.xb = V.xf(b.ci, bto); o.mix = bmix; o.hit = B.flash; o.hurt = B.hurt + (b.over === 'win' ? 1.5 : 0); } else o.a = 'pano_' + id;
  R.bg(o); R.begin();
  /* 바닥 표식 */
  for (const z of b.zone) { const k = 1 - z.t / z.max, a = .25 + .5 * k + .12 * Math.sin(T * 22), c = [1, .18, .08]; if (z.type === 'lane') { R.spr('beam', R.W / 2, z.y, R.W * 1.15, 96, 0, c, a * .9, .8); R.spr('px', R.W / 2, z.y, R.W * k, 50, 0, c, .16 + .1 * k, .7); } else { R.spr('ring', z.x, z.y, z.r * 2.6, z.r * 1.25, 0, c, a, .8); R.spr('glow', z.x, z.y, z.r * 2.6 * k, z.r * 1.25 * k, 0, c, .8, .9); } }
  /* 깊이 순 */
  const L = b.en.map(e => ({ y:e.y, e })); L.push({ y:v.y + 2, v:1 }); b.obs.forEach(q => L.push({ y:q.y, q })); corpses.forEach(c => L.push({ y:c.y - 1, c })); L.sort((a, b) => a.y - b.y);
  for (const i of L) {
    if (i.e) { const e = i.e, d = G.depth(e.y), h = e.h * d, fly = e.E.fly ? 95 * d + Math.sin(T * 5 + e.ph) * 9 : 0, col = e.burn > 0 ? [1.25, .85, .62] : e.slowK < 1 ? [.62, .88, 1.25] : e.elite ? [1.25, .92, .86] : [1, 1, 1]; if (e.stun > 0) { col[0] *= .8; col[2] *= 1.3; } const f = .75 + .48 * d; col[0] *= f; col[1] *= f; col[2] *= f; R.spr('shadow', e.x, e.y + 1, h * .78, h * .24, 0, W3, .75); if (e.elite) R.spr('glow', e.x, e.y - h * .5, h * 1.7, h * 1.6, 0, [1, .2, .08], .4 + .12 * Math.sin(T * 5), 1); if (e.E.aura) R.spr('ring', e.x, e.y, 520 * (.8 + .2 * Math.sin(T * 4)), 150, 0, [.7, .5, 1], .13, 1);
      e.ph += pd * (e.stun > 0 ? 0 : 2 + e.spd * e.slowK * .045); const at = e.contact ? Math.max(0, 1 - e.at * 2.6) : 0; if (e.E.fly) R.spr(e.spr, e.x, e.y - fly - h * .5, h * (R.A[e.spr] ? R.A[e.spr].w / R.A[e.spr].h : 1), h * (1 + Math.sin(e.ph * 3) * .22), Math.sin(e.ph) * .08, col, 1, 0, e.flash * .38, e.dir > 0); else R.body(e.spr, e.x + at * 26 * e.dir, e.y - Math.abs(Math.sin(e.ph)) * 5 * d, h, { lean:(Math.sin(e.ph) * .035 + .05 + at * .16) * e.dir, ph:e.ph, sway:e.stun > 0 ? 0 : .028, flip:e.dir > 0, col, flash:e.flash * .38, sq:1 + Math.sin(e.ph * 2) * .018, cut:e.rise > 0 ? 0 : 0, a:e.rise > 0 ? 1 - e.rise * .8 : 1 }); if (e.rise > 0 && Math.random() < .4) part('smoke', e.x + rnd(-30, 30), e.y, rnd(-30, 30), rnd(-90, -30), .6, 30, [.5, .3, .12], { add:0, a:.7, gr:30 });
      if (e.hp < e.mhp * .995 && (e.mhp > 150 * b.hpk || e.elite)) { const w = 70 * d * (e.elite ? 1.6 : 1); R.spr('px', e.x, e.y - h - 12, w + 4, 9, 0, [0, 0, 0], .7); R.spr('px', e.x - w / 2 * (1 - e.hp / e.mhp), e.y - h - 12, w * e.hp / e.mhp, 5, 0, [.95, .22, .12], 1); } }
    else if (i.v) van(b, v, sdt);
    else if (i.q) { const q = i.q, d = G.depth(q.y); R.spr('shadow', q.x, q.y, 150 * d, 40 * d, 0, W3, .8); if (q.k === 'crate') { R.spr('glow', q.x, q.y - 40, 190, 190, 0, [1, .7, .25], .5 + .2 * Math.sin(T * 6), 1); R.spr('crate', q.x, q.y - 32 * d, 84 * d, 84 * d * asp('crate'), 0, W3, 1); } else R.spr('wreck' + q.v, q.x, q.y - 40 * d, 190 * d, 190 * d * asp('wreck' + q.v), 0, [.8, .8, .82], 1); }
    else { const c = i.c, k = 1 - c.t / .85, d = G.depth(c.y); R.body(c.spr, c.x, c.y + k * 6, c.h * d, { lean:-c.dir * k * .9 * c.v, ph:0, sway:0, flip:c.dir > 0, col:[1 - k, .8 - k * .8, .75 - k * .75], a:Math.min(1, c.t * 2.4), flash:Math.max(0, .6 - k * 5), sq:1 - k * .55 }); }
  }
  corpses = corpses.filter(c => (c.t -= pd) > 0);
  /* 투사체 */
  for (const p of b.pr) { R.spr('blade', p.x, p.y - (p.boss ? 0 : 38), 62, 62, T * 26, W3, 1); R.spr('glow', p.x, p.y - (p.boss ? 0 : 38), 90, 90, 0, EL.saw, .35, 1); }
  for (const l of b.lob) { if (l.t < 0) continue; const f = l.t / l.T, x = l.sx + (l.x - l.sx) * f, y = l.sy + (l.y - l.sy) * f - (l.big ? 0 : Math.sin(f * 3.14) * (l.foe ? 130 : 240)); if (l.foe) { R.spr('glow', x, y, 60, 60, 0, [.5, 1, .25], .9, 1); R.spr('dot', x, y, 20, 20, 0, [.6, 1, .3], 1); R.spr('ring', l.x, l.y, 150, 50, 0, [.6, 1, .3], .35, 1); } else { R.spr('glow', x, y, 70, 70, 0, EL.mortar, .9, 1); R.spr('shell', x, y, 24, 24, 0, W3, 1); if (Math.random() < .7) part('smoke', x, y, 0, 0, .4, 18, [.4, .36, .33], { add:0, gr:30, a:.5 }); } }
  /* 보스 약점 */
  if (B && B.weak) { const w = B.weak, a = .7 + .3 * Math.sin(T * 9); R.spr('glow', w.x, w.y, 230, 230, 0, w.on ? [1, .75, .2] : [1, .15, .08], a, 1); R.spr('mark', w.x, w.y, 118 + 14 * Math.sin(T * 7), 118 + 14 * Math.sin(T * 7), T * (w.on ? 3 : .8), w.on ? [1, .8, .3] : [1, .4, .3], .95, .5); }
  if (B && B.charge) { const k = 1 - B.charge.t / B.charge.max; R.spr('glow', B.x, B.y, 240 + k * 620, 240 + k * 620, T, C.glow, .35 + k * .5, 1); R.spr('ring', B.x, B.y, 900 * (1 - k) + 90, 900 * (1 - k) + 90, 0, C.glow, .7, 1); }
  for (const t of tr) { const k = t.t / .07; R.line('beam', t.x0, t.y0, t.x1, t.y1, t.w * k, t.c, .9 * k); } tr = tr.filter(t => (t.t -= dt) > 0);
  for (const a of arcs) { if (a.rail) { const k = a.t / .34; R.line('beam', ...a.pts[0], ...a.pts[1], 90 * k, EL.rail, k); R.line('beam', ...a.pts[0], ...a.pts[1], 26 * k, W3, k); } else if (a.ice) { const k = a.t / .16; R.line('beam', ...a.pts[0], ...a.pts[1], 40 * k, EL.cryo, k * .8); R.line('beam', ...a.pts[0], ...a.pts[1], 12 * k, W3, k); } else bolt(a.pts, a.s, a.big ? 26 : 11, EL.tesla, Math.min(1, a.t * 8)); } arcs = arcs.filter(a => (a.t -= dt) > 0);
  for (const p of P) { const k = p.life / p.max; p.life -= pd; p.x += p.vx * pd; p.y += p.vy * pd; p.vy += p.g * pd; const q = Math.pow(p.dr, pd); p.vx *= q; if (!p.g) p.vy *= q; p.sz += p.gr * pd; const a = (p.a || 1) * Math.min(1, k * 1.6); if (p.al) R.spr(p.nm, p.x, p.y, p.sz * 1.6, 5, Math.atan2(p.vy, p.vx), p.col, a, 1); else R.spr(p.nm, p.x, p.y, p.sz, p.sz, p.rot, p.col, a, p.add); } P = P.filter(p => p.life > 0);
  for (const r of rings) { const k = r.t / .4; R.spr('ring', r.x, r.y, r.r * 2 * (1.25 - k * .8), r.r * 2 * (1.25 - k * .8), 0, r.c, Math.min(1, k * 1.4), 1); } rings = rings.filter(r => (r.t -= dt) > 0);
  if (b.focus) { const f = b.focus; R.spr('mark', f.x, f.y, 62, 62, T * 2, [1, .85, .5], Math.min(1, f.t) * .8, .3); }
  R.flush(cx, cy);
  const low = v.hp / v.mhp; R.wx({ city:C, t:T, scroll:b.scroll, red:Math.max(v.hit * .6, low < .3 ? (.3 - low) * 2.4 * (.7 + .3 * Math.sin(T * 6)) : 0), inf:b.endless ? 0 : b.ci === 4 ? .35 : b.ci === 5 ? .65 : b.ci === 6 ? 1 : 0, flash });
  R.begin(); for (const u of nums) { const a = Math.min(1, u.t * 3), s = (u.big ? .98 : .6) * (1 + Math.max(0, u.t - .58) * 3), w = 21 * s; u.t -= dt; u.y -= dt * 62; let x = u.x - (u.v.length - 1) * w / 2; for (const ch of u.v) { R.spr('d' + ch, x, u.y, 42 * s * .8, 56 * s * .8, 0, u.c, a); x += w; } } nums = nums.filter(u => u.t > 0); R.flush(cx, cy);
};
const asp = k => { const s = R.A[k]; return s ? s.h / s.w : 1; };
function van(b, v, dt) {
  const t = b.st.tier, nm = 'van' + t, s = R.A[nm]; if (!s) return; const w = [400, 425, 450][t - 1], h = w * s.h / s.w, mv = b.over ? 0 : b.spd, bob = Math.sin(T * 13) * 1.7 * Math.min(1, mv + .2) + Math.sin(T * 31) * .7, tilt = (v.ty - v.y) * .0006 + (v.nitro > 0 ? -.035 : 0) + Math.sin(T * 7) * .003, d = .86 + .14 * G.depth(v.y);
  R.spr('shadow', v.x, v.y + 16, w * 1.12, 74, 0, W3, .95); if (v.nitro > 0) { for (let i = 0; i < 3; i++) part('smoke', v.x - w * .47, v.y - 40 + rnd(-12, 12), rnd(-520, -260), rnd(-30, 30), .4, 34, [.4, rnd(.5, .8), 1], { gr:90 }); R.spr('glow', v.x + w * .5, v.y - 60, 330, 260, 0, [1, .7, .3], .55, 1); }
  else if (Math.random() < dt * 14 * (.3 + mv)) part('smoke', v.x - w * .46, v.y - 8, rnd(-120, -50) * (mv + .2), rnd(-26, -6), 1, 18, [.42, .38, .34], { add:0, gr:44, a:.35 });
  const hf = v.hit > .55 ? v.hit * .28 : 0; R.spr(nm, v.x, v.y + 22 + bob, w * d, h * d, tilt, W3, 1, 0, hf, false, .5, 1);
  b.weps.forEach((q, i) => { const m = b.muzzle(q), k = 'w_' + q.id, a = R.A[k]; if (!a) return; const L = Math.abs(q.ang) > 1.6, ang = Math.max(-.6, Math.min(.5, L ? Math.PI - Math.abs(q.ang) : q.ang)) * (L ? -1 : 1) * (q.id === 'tesla' ? .1 : .8), H = (66 + q.tier * 5) * (q.id === 'tesla' ? 1.2 : 1), wd = H * a.w / a.h; wk[i] = Math.max(0, (wk[i] || 0) - dt * 2); R.spr(k, m.mx - q.kick * 7 * (L ? -1 : 1), m.my + bob + 6, wd * d, H * d, ang, q.jam > 0 ? [.4, .4, .5] : W3, 1, 0, wk[i], L, .5, .92); if (q.tier >= 3) R.spr('glow', m.x, m.y + bob, 100, 100, 0, EL[q.id], (q.tier >= 5 ? .55 : .3) + .1 * Math.sin(T * 5 + i), 1); });
  R.spr('glow', v.x + w * .46, v.y - 46 + bob, 130, 90, 0, [1, .88, .6], .75, 1); if (v.inv > 0 && v.nitro <= 0) { R.spr('ring', v.x, v.y - 80, w * 1.25, 300, 0, [.45, .8, 1], .5 + .2 * Math.sin(T * 12), 1); R.spr('glow', v.x, v.y - 80, w * 1.4, 340, 0, [.3, .6, 1], .25, 1); }
  if (b.mul.thorn) R.spr('glow', v.x + w * .45, v.y - 20, 120, 60, 0, [1, .3, .2], .35, 1);
}
/* 메뉴 뒤에서 도는 배경 */
V.idle = (ci, dt, mode) => { T += dt; flash = Math.max(0, flash - dt * 2); const C = G.CITIES[ci]; R.bg({ city:C, t:T, scroll:T * 60, g:'ground_' + C.id, a:'pano_' + C.id, flash, sx:Math.sin(T * .3) * 5, sy:0, vx:R.W * .5, vy:570 }); if (mode === 'drive') { R.begin(); van({ st:{ tier:G.M.vanTier(G.M.s) }, over:null, spd:1, weps:[], mul:{} }, { x:R.W * .36, y:575, ty:575, nitro:0, hit:0, inv:0 }, dt); for (const p of P) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.sz += p.gr * dt; R.spr(p.nm, p.x, p.y, p.sz, p.sz, p.rot, p.col, (p.a || 1) * p.life / p.max, p.add); } P = P.filter(p => p.life > 0); R.flush(0, 0); } R.wx({ city:C, t:T, scroll:T * 60, flash }); };
})(window.G);
