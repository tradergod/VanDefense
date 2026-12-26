/* 큰 맵 : 도시 하나가 한 판. 길을 직접 골라 달린다 (화면과 무관, 봇 테스트 가능) */
(function (G) {
'use strict';
const C = 50, GW = 120, GH = 76, MW = GW * C, MH = GH * C, clamp = G.clamp, LOT = 0, ROAD = 1, WATER = 2, PLAZA = 3, BRIDGE = 4;
const rng = s => () => { s = (s * 1664525 + 1013904223) | 0; return (s >>> 0) / 4294967296; };
/* 도시마다 물길 방향과 자리, 출발 모서리 */
const PLAN = [{ r:'h', at:.5, s:[0, 1] }, { r:'v', at:.75, s:[0, 0] }, { r:'h', at:.2, s:[0, 1] }, { r:'v', at:.35, s:[1, 1] }, { r:'h', at:.5, s:[1, 0] }, { r:'h', at:.75, s:[0, 0] }, { r:'v', at:.5, s:[0, 1] }];
/* 도시별 [적 내구도, 적 공격, 둥지 내구도] 배율 : tools/balance.js로 맞춘다 */
G.WTUNE = [[.75, .95, 1.5], [.95, 1.25, 2], [1.05, 1.3, 2.1], [1.2, 1.35, 2.2], [1.25, 1.35, 2.2], [1.3, 1.35, 2.2], [1.3, 1.35, 2.3]];
const MAPS = {};
/* 지도 만들기 : 같은 도시는 언제나 같은 지도 */
G.cityMap = ci => {
  if (MAPS[ci]) return MAPS[ci];
  const R = rng(ci * 7919 + 1237), P = PLAN[ci], g = new Uint8Array(GW * GH), solid = new Uint8Array(GW * GH), rg = (a, b) => a + R() * (b - a), snap = v => Math.round(v / C) * C;
  const cuts = (max, lo, hi) => { const o = []; let p = 250; while (p < max - 350) { o.push(snap(p)); p += rg(lo, hi); } if (max - o[o.length - 1] > 700) o.push(snap(max - 400)); return o; };
  const xs = cuts(MW, 820, 1000), ys = cuts(MH, 760, 880), RW = 200, fill = (x0, y0, x1, y1, f) => { for (let y = Math.max(0, y0 / C | 0); y < Math.min(GH, y1 / C); y++) for (let x = Math.max(0, x0 / C | 0); x < Math.min(GW, x1 / C); x++) f(y * GW + x, x, y); };
  const roads = []; xs.forEach(x => roads.push({ v:1, x, y0:ys[0], y1:ys[ys.length - 1] + RW })); ys.forEach(y => roads.push({ v:0, y, x0:xs[0], x1:xs[xs.length - 1] + RW }));
  roads.forEach(r => r.v ? fill(r.x, r.y0, r.x + RW, r.y1, i => g[i] = ROAD) : fill(r.x0, r.y, r.x1, r.y + RW, i => g[i] = ROAD));
  /* 물길과 다리. 다리 몇 개는 끊겨 있다 */
  const H = P.r === 'h', A = H ? ys : xs, ri = clamp(Math.round((A.length - 1) * P.at - .5), 0, A.length - 2), mid = (A[ri] + RW + A[ri + 1]) / 2, cross = H ? xs : ys, broken = cross.map((_, i) => i).filter(i => i > 0 && i < cross.length - 1).sort(() => R() - .5).slice(0, Math.max(1, (cross.length - 2) >> 1));
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) { const a = (H ? x : y) * C, b = (H ? y : x) * C + C / 2, m = mid + Math.sin(a / 640 + ci) * 45; if (Math.abs(b - m) > 125) continue; const i = y * GW + x, k = cross.findIndex(c => a >= c && a < c + RW); g[i] = k >= 0 && !broken.includes(k) ? BRIDGE : WATER; }
  /* 구획 */
  const blocks = []; for (let j = 0; j < ys.length - 1; j++) for (let i = 0; i < xs.length - 1; i++) blocks.push({ i, j, x0:xs[i] + RW, y0:ys[j] + RW, x1:xs[i + 1], y1:ys[j + 1], river:(H ? j : i) === ri }); blocks.forEach(b => { b.x = (b.x0 + b.x1) / 2; b.y = (b.y0 + b.y1) / 2; });
  const free = blocks.filter(b => !b.river), sx = P.s[0] ? MW : 0, sy = P.s[1] ? MH : 0, by = (x, y) => free.slice().sort((p, q) => Math.hypot(p.x - x, p.y - y) - Math.hypot(q.x - x, q.y - y)), st = by(sx, sy)[0], lm = by(MW - sx, MH - sy)[0];
  const poi = [], use = (b, k) => { b.poi = k; poi.push({ id:poi.length, k, x:b.x, y:b.y, n:0 }); }; use(st, 'camp'); poi[0].start = 1; use(lm, 'boss');
  const pick = (k, n, min) => { while (n--) { const L = free.filter(b => !b.poi && Math.hypot(b.x - st.x, b.y - st.y) > (min || 0)); if (!L.length) return; let best = null, bs = -1; for (const b of L) { const d = Math.min(...poi.filter(p => p.k === k || k === 'nest' && p.k === 'boss' || k === 'camp' && p.k === 'boss').map(p => Math.hypot(p.x - b.x, p.y - b.y)), 2600), s = d * (.75 + R() * .5); if (s > bs) { bs = s; best = b; } } use(best, k); } };
  /* 첫 둥지는 출발지 가까이 */
  const nb = by(st.x, st.y).filter(b => !b.poi)[R() * 2 | 0]; use(nb, 'nest'); pick('nest', 4, 1300); pick('camp', 2, 1200); pick('elite', 2, 1300); pick('scav', 3);
  /* 건물과 소품 */
  const build = [], prop = [], clearAt = (x, y, r) => poi.every(p => Math.hypot(p.x - x, p.y - y) > r);
  for (const b of blocks) {
    if (b.poi) { const hw = (b.x1 - b.x0) / 2, hh = (b.y1 - b.y0) / 2; fill(b.x0, b.y0, b.x1, b.y1, (i, x, y) => { const dx = (x * C + 25 - b.x) / (hw * .8), dy = (y * C + 25 - b.y) / (hh * .95); if (dx * dx + dy * dy < 1) g[i] = PLAZA; });
      /* 네 귀퉁이에 건물, 가운데는 비운다 */
      for (const [cx, cy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const w = Math.min(rg(210, 270), hw * .62), y = cy < 0 ? b.y0 + rg(170, 210) : b.y1 - 25; if (R() < (cy < 0 ? .95 : .7)) build.push({ x:b.x + cx * (hw - w / 2 - rg(15, 45)), y, w, k:'b' + (R() * 4 | 0), d:cy < 0 ? 90 : 70, f:R() < .5 ? 1 : 0 }); }
      for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 + R() * .7; prop.push({ k:'tree', x:b.x + Math.cos(a) * hw * .52, y:b.y + Math.sin(a) * hh * .8, s:rg(.7, 1) }); } if (b.poi === 'boss') { const f = { x:b.x, y:b.y - 30, w:400, k:'lm', d:120 }; build.push(f); } continue; }
    if (!b.river) { const base = [b.y1 - 40]; if (b.y1 - b.y0 > 560) base.unshift(b.y0 + 290); base.forEach((y, q) => { let x = b.x0 + rg(20, 80); while (x < b.x1 - 250) { const w = rg(250, 320) * (q || base.length < 2 ? 1 : .88); if (x + w > b.x1 - 10) break; if (R() < .86) build.push({ x:x + w / 2, y, w, k:'b' + (R() * 4 | 0), d:100, f:R() < .5 ? 1 : 0 }); x += w + rg(110, 190); } }); }
    for (let i = 0; i < 5; i++) { const x = rg(b.x0 + 30, b.x1 - 30), y = rg(b.y0 + 30, b.y1 - 30); if (g[(y / C | 0) * GW + (x / C | 0)] === LOT && build.every(q => Math.abs(q.x - x) > q.w * .5 + 40 || y < q.y - 330 || y > q.y + 30)) prop.push({ k:'tree', x, y, s:rg(.7, 1.15) }); }
  }
  /* 지도 위쪽 가장자리의 건물 줄, 아래쪽은 나무 */
  for (let x = 120; x < MW - 300;) { const w = rg(230, 300); if (R() < .8) build.push({ x:x + w / 2, y:ys[0] - 30, w, k:'b' + (R() * 4 | 0), d:90, f:R() < .5 ? 1 : 0 }); x += w + rg(60, 240); } for (let x = 90; x < MW - 60; x += rg(110, 260)) prop.push({ k:'tree', x, y:MH - rg(20, 90), s:rg(.8, 1.2) });
  for (let i = 0; i < 26; i++) { const r = roads[R() * roads.length | 0], x = r.v ? r.x + (R() < .5 ? 50 : 150) : rg(r.x0 + 250, r.x1 - 250), y = r.v ? rg(r.y0 + 250, r.y1 - 250) : r.y + (R() < .5 ? 40 : 160), c = g[(y / C | 0) * GW + (x / C | 0)]; if (c === ROAD && clearAt(x, y, 330) && prop.every(p => p.k !== 'wreck' || Math.hypot(p.x - x, p.y - y) > 260)) prop.push({ k:'wreck', v:R() * 3 | 0, x, y, s:1, solid:1 }); }
  for (let i = 0; i < GW * GH; i++) if (g[i] === WATER) solid[i] = 1;
  build.forEach(b => fill(b.x - b.w * .43, b.y - b.d, b.x + b.w * .43, b.y, i => solid[i] = 1)); prop.forEach(p => p.solid && fill(p.x - 40, p.y - 25, p.x + 40, p.y + 5, i => solid[i] = 1));
  for (let x = 0; x < GW; x++) solid[x] = solid[(GH - 1) * GW + x] = 1; for (let y = 0; y < GH; y++) solid[y * GW] = solid[y * GW + GW - 1] = 1;
  /* 차가 지나갈 수 있는 칸 (양옆 여유) */
  const wide = solid.slice(); for (let y = 0; y < GH; y++) for (let x = 1; x < GW - 1; x++) if (solid[y * GW + x - 1] || solid[y * GW + x + 1]) wide[y * GW + x] = 1;
  const open = (x, y) => !wide[(y / C | 0) * GW + (x / C | 0)], spot = f => { for (let i = 0; i < 60; i++) { const x = rg(200, MW - 200), y = rg(200, MH - 200); if (open(x, y) && f(x, y)) return { x, y }; } };
  const crates = [], packs = [], far = (L, x, y, r) => L.every(p => Math.hypot(p.x - x, p.y - y) > r);
  for (let i = 0; i < 20; i++) { const p = spot((x, y) => far(crates, x, y, 480) && clearAt(x, y, 260)); if (p) crates.push(p); }
  for (let i = 0; i < 24; i++) { const p = spot((x, y) => far(packs, x, y, 520) && clearAt(x, y, 340) && Math.hypot(st.x - x, st.y - y) > 720); if (p) packs.push({ ...p, n:3 + (R() * 3 | 0) }); }
  return MAPS[ci] = { ci, g, solid, wide, roads, blocks, poi, build, prop, crates, packs, xs, ys };
};
class World extends G.Battle {
  /* o: {ci, st, W, run} */
  constructor(o) {
    super({ ...o, kind:'world', col:0, k:.42, rk:.52 }); const m = this.map = G.cityMap(o.ci), r = o.run, v = this.van;
    this.world = 1; this.costK = 1.7; const T = G.WTUNE[o.ci]; this.hpk *= T[0]; this.dmk *= T[1]; this.nestK = T[2]; this.poi = m.poi.map(p => ({ ...p })); this.crates = m.crates.map(c => ({ ...c })); this.packs = m.packs.map(p => ({ ...p, left:p.n, cd:0 }));
    this.ck = 0; this.route = null; this.seenC = new Uint8Array(24 * 16); this.flow = new Int16Array(GW * GH); this.flowT = 0; this.amb = 9; this.near = null; this.hot = 0; this.fogT = 0; this.cam = { x:0, y:0 }; this.obs = [];
    v.x = m.poi[0].x; v.y = m.poi[0].y + 60; v.ty = v.y; v.hw = 74;
    if (r) { this.carry(r); this.poi.forEach((p, i) => { p.done = (r.poi || [])[i] || 0; p.hpr = (r.hpr || [])[i] || 0; }); this.crates.forEach((c, i) => c.got = (r.cr || [])[i] || 0); this.ck = r.ck || 0; this.kills = r.kills || 0; if (r.x) { v.x = r.x; v.y = r.y; } else this.toCamp(); (r.seen || '').split('').forEach((c, i) => this.seenC[i] = +c); this.played = r.t || 0; if (r.offer) { this.offer = r.offer; this.emit('offer'); } } else this.played = 0;
    if (this.blocked(v.x, v.y)) this.toCamp(); this.stage(); this.camera(1); this.look();
  }
  save() { const v = this.van; return { offer:this.over ? null : this.offer || null, x:Math.round(v.x), y:Math.round(v.y), hp:+(v.hp / v.mhp).toFixed(3), bolt:Math.floor(this.bolt), tiers:this.weps.map(w => w.tier), mul:{ ...this.mul }, cards:{ ...this.cards }, poi:this.poi.map(p => p.done || 0), hpr:this.poi.map(p => p.done ? 0 : +(p.e ? p.e.hp / p.e.mhp : p.hpr || 0).toFixed(2)), cr:this.crates.map(c => c.got || 0), ck:this.ck, kills:this.kills, seen:Array.from(this.seenC).join(''), t:Math.round(this.played + this.t) }; }
  /* 새로 얻은 장비를 달리던 차에 바로 단다 */
  refit(st) { const v = this.van, r = v.hp / v.mhp, T = this.weps.map(w => w.tier); this.st = st; v.mhp = st.hp * (this.mul.hp || 1); v.hp = v.mhp * r; this.weps = st.weapons.map((w, i) => ({ id:w.id, lv:w.lv, tier:T[i] || 1, cd:.3, slot:i, ang:0, kick:0, base:G.WEAPONS[w.id].dmg * Math.pow(1.14, w.lv - 1) })); }
  get nests() { return this.poi.filter(p => p.k === 'nest' && p.done).length; }
  get open() { return this.nests >= 3; }
  stage() { this.wave = this.poi.filter(p => p.done && (p.k === 'nest' || p.k === 'elite')).length * .75; }
  toCamp() { const p = this.poi[this.ck], v = this.van; v.x = p.x; v.y = p.y + 60; v.vx = v.vy = 0; }
  sz() { return this.k; }
  seen(e, m) { m = m || 0; return Math.abs(e.x - this.cam.x - this.W / 2) < this.W / 2 + 40 + m && e.y > this.cam.y - 40 - m && e.y < this.cam.y + 780 + m; }
  cell(x, y) { return clamp(y / C | 0, 0, GH - 1) * GW + clamp(x / C | 0, 0, GW - 1); }
  at(x, y) { return this.map.g[this.cell(x, y)]; }
  blocked(x, y) { const s = this.map.solid; return s[this.cell(x - 46, y - 14)] || s[this.cell(x + 46, y - 14)] || s[this.cell(x, y - 14)] || s[this.cell(x - 46, y + 10)] || s[this.cell(x + 46, y + 10)] || s[this.cell(x, y + 10)]; }
  camera(now) { const v = this.van, c = this.cam, n = this.poi.find(p => p.e && Math.hypot(p.x - v.x, p.y - v.y) < 640), bx = n ? clamp((n.x - v.x) * .3, -150, 150) : 0, by = n ? clamp((n.y - 70 - v.y) * .45, -150, 110) : 0, tx = clamp(v.x + v.vx * .35 + bx - this.W / 2, 0, MW - this.W), ty = clamp(v.y + v.vy * .25 + by - 385, -40, MH - 720), k = now === 1 ? 1 : Math.min(1, now * (n ? 2.2 : 3.2)); c.x += (tx - c.x) * k; c.y += (ty - c.y) * k; }
  look() { const v = this.van, cx = v.x / 250 | 0, cy = v.y / 250 | 0; for (let y = -2; y <= 2; y++) for (let x = -3; x <= 3; x++) { const X = cx + x, Y = cy + y; if (X >= 0 && X < 24 && Y >= 0 && Y < 16) this.seenC[Y * 24 + X] = 1; } }
  known(p) { return p.k === 'nest' || p.k === 'boss' || p.done || p.start || this.seenC[(p.y / 250 | 0) * 24 + (p.x / 250 | 0)]; }
  /* ---------- 길 찾기 ---------- */
  /* 가장 가까운, 차가 설 수 있는 칸 */
  free(px, py) { const W = this.map.wide; let b = -1, bd = 1e9; const cx = px / C | 0, cy = py / C | 0; for (let r = 0; r < 9 && b < 0; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const X = cx + i, Y = cy + j; if (X < 0 || Y < 0 || X >= GW || Y >= GH || W[Y * GW + X]) continue; const d = i * i + j * j; if (d < bd) { bd = d; b = Y * GW + X; } } return b; }
  goTo(x, y, poi) {
    const m = this.map, W = m.wide, s = this.free(this.van.x, this.van.y), t = this.free(x, y); if (s < 0 || t < 0) return false;
    const avoid = this.poi.filter(p => !p.done && p !== poi && (p.k === 'nest' || p.k === 'elite') && Math.hypot(p.x - x, p.y - y) > 300 && Math.hypot(p.x - this.van.x, p.y - this.van.y) > 300).map(p => [p.x / C, p.y / C, p.k === 'nest' ? 13 : 9, p.k === 'nest' ? 9 : 3]), risk = (X, Y) => { let c = 0; for (const a of avoid) { const d = Math.hypot(X - a[0], Y - a[1]); if (d < a[2]) c += a[3]; } return c; };
    const D = new Float32Array(GW * GH).fill(1e9), from = new Int32Array(GW * GH).fill(-1), Q = [[0, s]], tx = t % GW, ty = t / GW | 0; D[s] = 0;
    const push = e => { let i = Q.push(e) - 1; while (i) { const p = (i - 1) >> 1; if (Q[p][0] <= Q[i][0]) break; [Q[p], Q[i]] = [Q[i], Q[p]]; i = p; } }, popQ = () => { const a = Q[0], e = Q.pop(); if (Q.length) { Q[0] = e; let i = 0; for (;;) { let l = i * 2 + 1; if (l >= Q.length) break; if (l + 1 < Q.length && Q[l + 1][0] < Q[l][0]) l++; if (Q[i][0] <= Q[l][0]) break; [Q[l], Q[i]] = [Q[i], Q[l]]; i = l; } } return a; };
    while (Q.length) { const c = popQ()[1]; if (c === t) break; const cx = c % GW, cy = c / GW | 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { if (!i && !j) continue; const X = cx + i, Y = cy + j; if (X < 0 || Y < 0 || X >= GW || Y >= GH) continue; const q = Y * GW + X; if (W[q] || (i && j && (W[cy * GW + X] || W[Y * GW + cx]))) continue; const T = m.g[q], d = D[c] + (i && j ? 1.414 : 1) * ((T === ROAD || T === BRIDGE ? 1 : 1.5) + risk(X, Y)); if (d < D[q] - 1e-4) { D[q] = d; from[q] = c; push([d + Math.hypot(X - tx, Y - ty), q]); } } }
    if (D[t] > 1e8) return false; const p = []; for (let c = t; c >= 0; c = from[c]) p.push([(c % GW + .5) * C, ((c / GW | 0) + .5) * C]); p.reverse(); if (!W[this.cell(x, y)]) p.push([x, y]);
    this.route = { avoid, p, i:0, x:p[p.length - 1][0], y:p[p.length - 1][1], poi:poi ? poi.id : -1, st:0 }; return true;
  }
  clearLine(x0, y0, x1, y1, avoid) { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 25); for (let i = 1; i <= n; i++) { const X = x0 + (x1 - x0) * i / n, Y = y0 + (y1 - y0) * i / n; if (this.blocked(X, Y)) return false; if (avoid) for (const a of avoid) if (Math.hypot(X / C - a[0], Y / C - a[1]) < a[2] - 1 && Math.hypot(x0 / C - a[0], y0 / C - a[1]) >= a[2]) return false; } return true; }
  drive(dt) {
    const r = this.route, v = this.van; if (!r) return [0, 0];
    if (Math.hypot(r.x - v.x, r.y - v.y) < 34) { this.route = null; return [0, 0]; }
    if (r.i < r.p.length - 1) { for (let k = Math.min(r.p.length - 1, r.i + 14); k > r.i; k--) if (this.clearLine(v.x, v.y, r.p[k][0], r.p[k][1], r.avoid)) { r.i = k; break; } }
    const q = r.p[r.i], dx = q[0] - v.x, dy = q[1] - v.y, d = Math.hypot(dx, dy) || 1; if (d < 26 && r.i < r.p.length - 1) r.i++;
    const mv = Math.hypot(v.x - (r.lx || 0), v.y - (r.ly || 0)); if (mv > 40) { r.lx = v.x; r.ly = v.y; r.st = 0; r.far = (r.far || 0) + 1; if (r.far > 8) r.re = 0; } else r.st += dt; if (r.st > 1.1) { r.st = r.far = 0; const c = this.free(v.x, v.y); if (c >= 0) { v.x = (c % GW + .5) * C; v.y = ((c / GW | 0) + .5) * C; } const p = r.poi >= 0 ? this.poi[r.poi] : null; if ((r.re = (r.re || 0) + 1) > 6 || !this.goTo(r.x, r.y, p)) this.route = null; else this.route.re = r.re; }
    const s = Math.min(1, Math.hypot(r.x - v.x, r.y - v.y) / 90 + .25); return [dx / d * s, dy / d * s];
  }
  /* 빈 땅을 누르면 그리로, 적을 누르면 집중 사격 */
  tap(x, y, second) { const e = this.en.filter(e => e.hp > 0).sort((a, b) => Math.hypot(a.x - x, a.y - 30 - y) - Math.hypot(b.x - x, b.y - 30 - y))[0]; if (e && Math.hypot(e.x - x, e.y - (e.E.core ? 55 : 26) - y) < (e.E.core ? 120 : 88)) { this.focus = { x, y, t:6 }; this.emit('focus', { x, y }); return 'focus'; } if (this.hot || second) return ''; if (this.goTo(x, y)) this.emit('go', { x, y }); return 'go'; }
  lane() {} move() {}
  /* 다음 목표 */
  goal() { if (this.open) { const p = this.poi[1]; return { p, t:this.city.land, n:this.nests }; } const v = this.van, p = this.poi.filter(p => p.k === 'nest' && !p.done).sort((a, b) => Math.hypot(a.x - v.x, a.y - v.y) - Math.hypot(b.x - v.x, b.y - v.y))[0]; return { p, t:'둥지 태우기', n:this.nests }; }
  /* ---------- 등장 ---------- */
  put(k, x, y, o) { for (let i = 0; i < 8 && this.map.solid[this.cell(x, y)]; i++) { x += (this.rnd() - .5) * 160; y += (this.rnd() - .5) * 160; } if (this.map.solid[this.cell(x, y)]) return null; const e = this.spawn(k, { back:false, ...o, x, y }); e.hx = x; e.hy = y; e.dir = this.rnd() < .5 ? 1 : -1; return e; }
  ring(n, o) { const v = this.van; for (let i = 0; i < n; i++) { const a = this.rnd() * 6.283, r = this.W * .5 + 90 + this.rnd() * 120, x = clamp(v.x + Math.cos(a) * r, 120, MW - 120), y = clamp(v.y + Math.sin(a) * r * .62, 120, MH - 120); const e = this.put(o && o.k || this.pick(), x, y, o); if (e) e.agg = 1; } }
  poiStep(dt) {
    const v = this.van; let near = null;
    for (const p of this.poi) {
      const d = Math.hypot(p.x - v.x, p.y - v.y);
      if (p.k === 'nest' && !p.done) {
        if (!p.e && d < 1250) { p.e = this.put('nest', p.x, p.y); p.e.poi = p; p.e.hp = p.e.mhp = 1000 * this.nestK * this.hpk * (1 + .22 * this.wave); p.e.hp *= p.hpr || 1; p.sp = 1.2; p.az = 3.5; for (let i = 0; i < 4 + this.ci * .4; i++) this.put(this.pick(), p.x + (this.rnd() - .5) * 420, p.y + (this.rnd() - .5) * 320); }
        else if (p.e && d > 1700) { p.hpr = p.e.hp / p.e.mhp; p.e.gone = 1; p.e = null; }
        else if (!p.e && p.hpr && p.hpr < .7) p.hpr = Math.min(.7, p.hpr + dt * .002);
        if (p.e && d < 640) { if (!p.on) { p.on = 1; this.emit('nest'); } p.sp -= dt; if (p.sp <= 0 && this.en.length < 42) { p.sp = 5.4 - Math.min(1.4, this.wave * .25); const n = Math.round(3 + this.wave * .55 + this.ci * .35); for (let i = 0; i < n; i++) { const e = this.put(this.pick(), p.x + (this.rnd() - .5) * 200, p.y + 50 + this.rnd() * 90, { rise:1 }); if (e) e.agg = 1; } }
          p.az -= dt; if (p.az <= 0 && d < 520) { p.az = 4.2; const n = 1 + (this.wave > 1.4) + (this.wave > 3); for (let i = 0; i < n; i++) this.zone.push({ type:'circ', x:v.x + (i ? (this.rnd() - .5) * 320 : v.vx * .3), y:v.y + (i ? (this.rnd() - .5) * 220 : v.vy * .3), r:72, t:(this.ci ? 1.35 : 1.6) + i * .2, max:(this.ci ? 1.35 : 1.6) + i * .2, dmg:20 * this.dmk }); this.emit('tele'); } }
      } else if (p.k === 'elite' && !p.done) {
        if (!p.e && d < 1200) { p.e = this.put(this.ci > 2 ? 'brute' : this.ci ? 'special' : 'bloater', p.x, p.y, { elite:1 }); p.e.poi = p; for (let i = 0; i < 5; i++) this.put(this.pick(), p.x + (this.rnd() - .5) * 360, p.y + (this.rnd() - .5) * 260); } else if (p.e && d > 1700) { p.e.gone = 1; p.e = null; }
      } else if (p.k === 'camp') { if (d < 170) { near = p; if (this.ck !== p.id) { this.ck = p.id; this.emit('camp', { p }); } if (!this.hot) v.hp = Math.min(v.mhp, v.hp + v.mhp * .10 * dt); } }
      else if (p.k === 'scav' && !p.done) { if (d < 120) { near = p; if (!p.ask) { p.ask = 1; this.emit('scav', { p }); } } else if (d > 260) p.ask = 0; }
      else if (p.k === 'boss') { if (d < 215) { near = p; if (!p.ask) { p.ask = 1; this.emit('gate', { p, open:this.open }); } } else if (d > 330) p.ask = 0; }
    }
    this.near = near;
  }
  finish(p) { p.done = 1; p.e = null; p.on = 0; this.stage(); this.emit('poi', { p }); if (p.k === 'nest') { this.zone.length = 0; this.en.forEach(e => { if (e.hp > 0 && !e.elite && !e.poi && Math.hypot(e.x - p.x, e.y - p.y) < 700) this.hit(e, e.mhp * .8, 'boss'); }); this.van.hp = Math.min(this.van.mhp, this.van.hp + this.van.mhp * .15); if (this.nests === 3) this.emit('unseal'); this.makeOffer(); } }
  kill(e, src) { super.kill(e, src); if (e.pack) e.pack.left--; if (e.poi && !e.poi.done) this.finish(e.poi); }
  packStep(dt) {
    const v = this.van; for (const p of this.packs) { const d = Math.hypot(p.x - v.x, p.y - v.y); if (p.on) { if (d > 1750) { p.on = 0; this.en.forEach(e => { if (e.pack === p) e.gone = 1; }); if (p.left <= 0) p.cd = 110; } } else if (p.cd > 0) { if (d > 1300 && (p.cd -= dt) <= 0) p.left = p.n; } else if (d < 1150 && p.left > 0 && this.en.length < 46) { p.on = 1; const n = p.left; for (let i = 0; i < n; i++) { const e = this.put(this.pick(), p.x + (this.rnd() - .5) * 200, p.y + (this.rnd() - .5) * 150); if (e) e.pack = p; else p.left--; } } }
    /* 소리를 듣고 따라오는 무리 */
    this.amb -= dt; if (this.amb <= 0) { this.amb = 15 + this.rnd() * 8; const c = this.poi.some(p => p.k === 'camp' && Math.hypot(p.x - v.x, p.y - v.y) < 420); if (!c && this.en.length < 26) { const leaf = this.city.fx === 'leaf'; if (leaf && this.rnd() < .6) for (let i = 0; i < 3; i++) { const e = this.put(this.pick(), v.x + (this.rnd() - .5) * 700, v.y + (this.rnd() - .5) * 420, { rise:1 }); if (e) e.agg = 1; } else this.ring(2 + Math.min(4, this.wave * .7 + this.ci * .25)); } }
  }
  /* 적이 건물을 돌아오게 하는 거리장 */
  flowMap() { const F = this.flow, S = this.map.solid, c = this.cell(this.van.x, this.van.y); F.fill(-1); let q = [c], d = 0; F[c] = 0; while (q.length && d < 30) { d++; const nq = []; for (const i of q) { for (const o of [1, -1, GW, -GW]) { const j = i + o; if (j >= 0 && j < F.length && F[j] < 0 && !S[j]) { F[j] = d; nq.push(j); } } } q = nq; } }
  /* ---------- 한 틱 ---------- */
  step(dt) {
    if (this.offer || this.pause || this.over) return; const v = this.van, st = this.st, m = this.map;
    this.t += dt; v.inv = Math.max(0, v.inv - dt); v.nitro = Math.max(0, v.nitro - dt); v.hit *= Math.pow(.02, dt); v.hp = Math.min(v.mhp, v.hp + st.regen * dt);
    for (const s of this.sk) s.cd = Math.max(0, s.cd - dt * st.cd * this.mul.cd); if (this.focus && (this.focus.t -= dt) <= 0) this.focus = null;
    /* 운전 */
    let ix = this.inp.x, iy = this.inp.y; if (ix || iy) this.route = null; else [ix, iy] = this.drive(dt); const l = Math.hypot(ix, iy); if (l > 1) { ix /= l; iy /= l; }
    let bw = 0; for (const e of this.en) if (e.contact) bw += Math.min(4, e.E.w) * (e.elite ? 1.5 : 1); const c = this.at(v.x, v.y), road = c === ROAD || c === BRIDGE, sp = 250 * (road ? 1 : .8) * Math.max(.45, 1 - .07 * bw) * (v.nitro > 0 ? 2.5 : 1), gr = Math.min(1, dt * 6.5 * (this.city.lane || 1));
    if (v.nitro > 0 && !ix && !iy) ix = v.face; if (v.nitro > 0) { const q = Math.hypot(ix, iy) || 1; ix /= q; iy /= q; }
    v.vx += (ix * sp - v.vx) * gr; v.vy += (iy * sp * .86 - v.vy) * gr; if (Math.abs(ix) > .2) v.face = ix > 0 ? 1 : -1;
    const nx = clamp(v.x + v.vx * dt, 110, MW - 110), ny = clamp(v.y + v.vy * dt, 110, MH - 90); if (!this.blocked(nx, v.y)) v.x = nx; else { v.vx *= .2; if (Math.abs(iy) < .6) for (const s of [Math.sign(iy) || 1, -(Math.sign(iy) || 1)]) if (!this.blocked(nx, v.y + s * 30) || !this.blocked(nx, v.y + s * 60)) { if (!this.blocked(v.x, v.y + s * 100 * dt)) v.y += s * 100 * dt; break; } } if (!this.blocked(v.x, ny)) v.y = ny; else { v.vy *= .2; if (Math.abs(ix) < .6) for (const s of [Math.sign(ix) || 1, -(Math.sign(ix) || 1)]) if (!this.blocked(v.x + s * 50, ny) || !this.blocked(v.x + s * 100, ny)) { if (!this.blocked(v.x + s * 120 * dt, v.y)) v.x += s * 120 * dt; break; } }
    v.ty = v.y; this.spd = Math.hypot(v.vx, v.vy) / 250; this.camera(dt); this.scroll = this.cam.x; if ((this.fogT -= dt) <= 0) { this.fogT = .5; this.look(); }
    /* 상자 */
    for (const q of this.crates) if (!q.got && Math.abs(q.x - v.x) < v.hw + 22 && Math.abs(q.y - v.y) < 48) { q.got = 1; const b = Math.round(30 + this.rnd() * 20); this.bolt += b; this.emit('crate', { x:q.x, y:q.y, v:b }); }
    this.poiStep(dt); this.packStep(dt);
    /* 도시 규칙 */
    const fx = this.city.fx; this.song = Math.max(0, this.song - dt);
    if (fx === 'storm' && (this.gust -= dt) <= 0) { this.gust = 11 + this.rnd() * 6; const a = this.rnd() * 6.283; v.vx += Math.cos(a) * 420; v.vy += Math.sin(a) * 300; this.emit('gust', {}); }
    if (fx === 'ember' && (this.gust -= dt) <= 0) { this.gust = 22; this.song = 4; if (this.hot) this.emit('song'); }
    if (fx === 'fog' && (this.bolt2 -= dt) <= 0) { this.bolt2 = 6 + this.rnd() * 5; const e = this.en.filter(e => e.hp > 0 && !e.E.core && this.seen(e))[0]; if (e) { this.emit('thunder', { x:e.x, y:e.y }); this.blast(e.x, e.y, 50, 60 * this.hpk, 'tesla'); } }
    if ((this.flowT -= dt) <= 0) { this.flowT = .35; this.flowMap(); }
    this.foes(dt); this.shots(dt);
  }
  foes(dt) {
    const v = this.van, st = this.st, S = this.map.solid, F = this.flow, aura = this.en.filter(e => e.E.aura && e.hp > 0), safe = this.near && this.near.k === 'camp'; let hot = 0;
    for (const e of this.en) {
      if (e.hp <= 0) continue; e.flash = Math.max(0, e.flash - dt * 7); if (e.rise > 0) { e.rise -= dt * 1.6; continue; }
      if (e.burn > 0) { e.burn -= dt; e.bt = (e.bt || 0) + dt; if (e.bt > .5) { e.bt = 0; this.hit(e, e.bd, 'burn'); if (e.hp <= 0) continue; } }
      e.slow -= dt; if (e.slow <= 0) e.slowK = 1; const stun = e.stun > 0; if (stun) e.stun -= dt;
      const ex = clamp(e.x, v.x - v.hw * .85, v.x + v.hw * .85), dx = ex - e.x, dy = v.y + (e.id % 5 - 2) * 5 - e.y, dist = Math.hypot(dx, dy * 1.15); if (e.E.core) { e.kb = 0; if (dist < 640) hot = 1; continue; }
      const mv = (mx, my) => { if (!S[this.cell(e.x + mx, e.y)]) e.x += mx; if (!S[this.cell(e.x, e.y + my)]) e.y += my; };
      if (e.kb) { mv(e.kb * dt * 5, 0); e.kb *= Math.pow(.002, dt); if (Math.abs(e.kb) < 2) e.kb = 0; }
      /* 어슬렁거리다가 가까이 오거나 맞으면 쫓는다. 멀어지면 포기한다 */
      if (!e.agg) { if (dist < 330 || e.flash > .5) e.agg = 1; else { e.wt = (e.wt || 0) - dt; if (e.wt <= 0) { e.wt = 1.5 + this.rnd() * 3; const far = Math.hypot(e.x - e.hx, e.y - e.hy) > 130, a = far ? Math.atan2(e.hy - e.y, e.hx - e.x) : this.rnd() * 6.283, w = far ? (e.poi ? 90 : 40) : this.rnd() < .55 ? 16 : 0; e.wx = Math.cos(a) * w; e.wy = Math.sin(a) * w; if (w) e.dir = e.wx > 0 ? 1 : -1; } mv(e.wx * dt, e.wy * dt); continue; } }
      if (dist > 980 || safe && dist > 210) { e.agg = 0; if (e.poi) e.hp = Math.min(e.mhp, e.hp + e.mhp * .25); else { e.hx = e.x; e.hy = e.y; } continue; } if (dist < 520) hot = 1;
      let sp = stun ? 0 : e.E.spd * 1.12 * (e.spd / e.E.spd) * e.slowK * this.mul.slow * (this.song > 0 ? 1.5 : 1); if (aura.length && !e.E.aura && aura.some(a => Math.hypot(a.x - e.x, a.y - e.y) < 130)) sp *= 1.35; e.contact = 0;
      if (e.E.ranged && dist < e.E.ranged * .62 + (e.id * 5 % 11 - 5) * 8) { e.dir = dx > 0 ? 1 : -1; e.at -= stun ? 0 : dt; if (e.at <= 0) { e.at = 2.8; this.lob.push({ sx:e.x, sy:e.y - 40, x:v.x + v.vx * .4 + (this.rnd() - .5) * 110, y:v.y + v.vy * .4, t:0, T:1.1, d:e.dmg, r:44, foe:1 }); this.emit('spit', { x:e.x, y:e.y }); } continue; }
      if (dist < 24) { e.contact = 1; if (Math.abs(v.x - e.x) > 6) e.dir = v.x > e.x ? 1 : -1; e.at -= stun ? 0 : dt; mv(v.vx * dt * .55, v.vy * dt * .55); if (e.at <= 0) { if (e.E.boom) { this.hurt(e.dmg, 'boom'); e.hp = 0; if (e.pack) e.pack.left--; if (e.poi && !e.poi.done) this.finish(e.poi); this.emit('kill', { x:e.x, y:e.y, h:e.h, spr:e.spr, dir:e.dir }); this.blast(e.x, e.y, 55, e.mhp * .5, 'boom'); continue; } e.at = 1; this.hurt(e.dmg, 'bite'); this.emit('bite', { x:e.x, y:e.y }); if (this.mul.thorn) this.hit(e, st.ram * .5 * this.mul.thorn, 'thorn'); } }
      else { let ux = dx / (dist || 1), uy = dy / (dist || 1); if (dist > 90 && !e.E.fly) { const cx = e.x / C | 0, cy = e.y / C | 0, f0 = F[cy * GW + cx]; if (f0 > 2) { let bx = 0, by = 0; for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q = F[(cy + j) * GW + cx + i]; if (q >= 0 && q < f0) { bx += i; by += j; } } const q = Math.hypot(bx, by); if (q) { let blk = 0; for (let i = 1; i <= 3; i++) if (S[this.cell(e.x + ux * 45 * i, e.y + uy * 45 * i)]) blk = 1; if (blk) { ux = bx / q; uy = by / q; } } } } if (e.E.fly) { e.x += ux * sp * dt; e.y += uy * sp * dt; } else mv(ux * sp * dt, uy * sp * dt * .95); if (Math.abs(dx) > 4) e.dir = dx > 0 ? 1 : -1; }
      if (v.nitro > 0 && Math.abs(e.x - v.x) < v.hw + 40 && Math.abs(e.y - v.y) < 52 && (!e.ram || this.t - e.ram > .4)) { e.ram = this.t; this.hit(e, st.ram * 2.6, 'ram'); e.kb = 110 / Math.sqrt(e.E.w || .5) * Math.sign(e.x - v.x || 1); this.emit('ram', { x:e.x, y:e.y }); }
    }
    this.hot = hot; const A = this.en; for (let i = 0; i < A.length; i++) { const a = A[i]; if (a.E.core) continue; for (let j = i + 1; j < A.length; j++) { const b = A[j], dy = b.y - a.y, dx = b.x - a.x; if (dy < 14 && dy > -14 && dx < 22 && dx > -22 && !b.E.core) { const s = (dy >= 0 ? 24 : -24) * dt, q = (dx >= 0 ? 20 : -20) * dt; if (!S[this.cell(a.x - q, a.y - s)]) { a.x -= q; a.y -= s; } if (!S[this.cell(b.x + q, b.y + s)]) { b.x += q; b.y += s; } } } }
    this.en = A.filter(e => e.hp > 0 && !e.gone && (e.E.core || e.pack || Math.hypot(e.x - v.x, e.y - v.y) < 1900));
  }
}
Object.assign(G, { World, MW, MH, MC:C, GW, GH, TT:{ LOT, ROAD, WATER, PLAZA, BRIDGE } });
})(typeof window !== 'undefined' ? window.G : globalThis.G);
