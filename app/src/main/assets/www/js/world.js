/* 큰 맵 : 도시 하나가 한 판. 캠핑카는 정해진 큰길을 따라 알아서 달리고, 플레이어는 위아래로 피한다 (화면과 무관, 봇 테스트 가능) */
(function (G) {
'use strict';
const C = 50, GW = 280, GH = 56, MW = GW * C, MH = GH * C, clamp = G.clamp, LOT = 0, ROAD = 1, WATER = 2, PLAZA = 3, BRIDGE = 4, SIDE = 110, LN = [-85, 0, 85];
const rng = s => () => { s = (s * 1664525 + 1013904223) | 0; return (s >>> 0) / 4294967296; };
/* 길에서 만나는 순서 */
const STOPS = ['camp', 'nest', 'scav', 'nest', 'camp', 'elite', 'nest', 'scav', 'camp', 'elite', 'nest', 'boss'];
/* 도시마다 길의 굽이와 강이 놓인 자리 */
const PLAN = [{ a:300, r:[.36] }, { a:340, r:[.62] }, { a:240, r:[.2, .74] }, { a:200, r:[.5] }, { a:320, r:[.3] }, { a:280, r:[.44, .8] }, { a:340, r:[.66] }];
/* 도시별 [적 내구도, 적 공격, 둥지 내구도] 배율 : tools/balance.js로 맞춘다 */
G.WTUNE = [[.75, .95, 1.8], [1, 1.25, 2.6], [1.1, 1.3, 2.8], [1.3, 1.35, 3], [1.4, 1.35, 3.1], [1.45, 1.4, 3.2], [1.5, 1.4, 3.4]];
const MAPS = {};
/* 지도 만들기 : 같은 도시는 언제나 같은 지도 */
G.cityMap = ci => {
  if (MAPS[ci]) return MAPS[ci];
  const R = rng(ci * 7919 + 1237), P = PLAN[ci], g = new Uint8Array(GW * GH), solid = new Uint8Array(GW * GH), rg = (a, b) => a + R() * (b - a), fill = (x0, y0, x1, y1, f) => { for (let y = Math.max(0, y0 / C | 0); y < Math.min(GH, y1 / C); y++) for (let x = Math.max(0, x0 / C | 0); x < Math.min(GW, x1 / C); x++) f(y * GW + x, x, y); };
  /* 큰길의 가운데 줄 : 굽이마다 점을 놓고 부드럽게 잇는다 */
  const K = 700, kn = []; let ky = MH / 2 + rg(-200, 200), dir = R() < .5 ? 1 : -1; for (let i = -1; i <= MW / K + 3; i++) { kn.push(ky); if (i < 1 || i > MW / K - 2) continue; let d = dir * rg(.45, 1) * P.a; if (ky + d < 780 || ky + d > MH - 860) { dir = -dir; d = dir * rg(.6, 1) * P.a; } ky += d; if (R() < .55) dir = -dir; }
  const py = x => { const q = clamp(x / K, 0, MW / K) + 1, i = q | 0, t = q - i, a = kn[i - 1], b = kn[i], c = kn[i + 1], d = kn[i + 2]; return b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))); }, sl = x => (py(x + 20) - py(x - 20)) / 40;
  /* 첫 둥지 앞은 조작을 익히도록 길게, 수색과 야영지 사이는 창이 몰리지 않게 벌린다 */
  const gap = STOPS.map((k, i) => i === 0 ? 0 : i === 1 ? 2.2 : k === 'camp' ? 1.25 : 1), tot = gap.reduce((a, b) => a + b); let acc = 0;
  const px = STOPS.map((k, i) => { acc += gap[i]; return i === 0 ? 520 : i === STOPS.length - 1 ? MW - 760 : 520 + (MW - 1280) * acc / tot + rg(-80, 80); }), poi = STOPS.map((k, i) => ({ id:i, k, gx:px[i], x:px[i], y:py(px[i]) - (k === 'camp' ? 235 : k === 'scav' ? 215 : 0), start:i ? 0 : 1 })), far = (x, d) => px.every(p => Math.abs(p - x) > d);
  /* 가로지르는 골목과 강 */
  const xs = []; for (let x = 900 + rg(0, 200); x < MW - 500; x += rg(850, 1200)) { let q = x; for (let n = 0; n < 12 && !far(q, 330); n++) q += 50; if (q < MW - 500 && far(q, 300)) xs.push(Math.round(q / C) * C); }
  const rivers = P.r.map(f => { let x = MW * f; for (let n = 0; n < 60 && !(far(x, 420) && xs.every(q => Math.abs(q - x) > 330)); n++) x += 40; return x; });
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) { const X = x * C + 25, Y = y * C + 25, i = y * GW + x, d = Math.abs(Y - py(X)), s = sl(X), main = d < 165 * Math.sqrt(1 + s * s), rv = rivers.some(q => Math.abs(X - q - Math.sin(Y / 420 + ci) * 70) < 135); g[i] = main ? rv ? BRIDGE : ROAD : rv ? WATER : xs.some(q => Math.abs(X - q) < 80) ? ROAD : LOT; }
  poi.forEach(p => fill(p.x - 290, p.y - 230, p.x + 290, p.y + 230, (i, x, y) => { const dx = (x * C + 25 - p.x) / 280, dy = (y * C + 25 - p.y) / (p.k === 'nest' || p.k === 'elite' ? 215 : 150); if (dx * dx + dy * dy < 1 && g[i] === LOT) g[i] = PLAZA; }));
  /* 길 위아래의 건물과 나무 */
  const build = [], prop = [], lo = (x, w, f) => f(...[-.5, -.25, 0, .25, .5].map(q => py(x + w * q))), okx = (x, w) => xs.every(q => Math.abs(q - x) > w / 2 + 85) && rivers.every(q => Math.abs(q - x) > w / 2 + 215), kind = () => 'b' + (R() * 4 | 0);
  for (const [up, gap, p0] of [[1, 190, .93], [1, 500, .75], [0, 0, .8]]) for (let x = 80; x < MW - 80;) { const w = rg(230, 310), X = x + w / 2; x += w + rg(30, 130); const near = poi.find(p => Math.abs(p.x - X) < w / 2 + (p.k === 'boss' ? 260 : p.k === 'camp' || p.k === 'scav' ? 150 : 60)); if (!okx(X, w) || R() > p0 || up && near && gap < 300) continue; const y = up ? lo(X, w, Math.min) - gap - rg(0, 30) : lo(X, w, Math.max) + 200 + w * 1.1; if (y < 60 || y > MH + 260 || (up && near && near.k === 'boss')) continue; build.push({ x:X, y, w, k:kind(), d:95, f:R() < .5 ? 1 : 0 }); }
  const B = poi[poi.length - 1]; build.push({ x:B.x + 90, y:B.y - 60, w:400, k:'lm', d:120 });
  for (let i = 0; i < 230; i++) { const x = rg(60, MW - 60), up = R() < .5, s = rg(.65, 1.1), y = py(x) + (up ? -rg(185, 420) : 205 + 175 * s + rg(0, 200)); if (y > 90 && y < MH - 10 && okx(x, 40) && poi.every(p => Math.hypot(p.x - x, p.y - y) > 190) && build.every(q => Math.abs(q.x - x) > q.w * .5 + 25 || y < q.y - 300 || y > q.y + 20)) prop.push({ k:'tree', x, y, s }); }
  /* 길 위 : 차선마다 보급 상자와 잔해 */
  const items = []; let last = 9; for (let x = 960; x < MW - 1100; x += rg(240, 340)) { if (poi.some(p => x > p.x - (p.k === 'nest' ? 330 : 240) && x < p.x + 200)) continue; const y = py(x), a = R() * 3 | 0, c = [0, 1, 2].filter(q => q !== a)[R() * 2 | 0]; if (R() < .62) items.push({ k:'crate', x, y:y + LN[a] }); if (R() < .72) { const l = last === c ? a : c; if (l !== a) { const wx = x + rg(-30, 40); items.push({ k:'wreck', v:R() * 3 | 0, x:wx, y:py(wx) + LN[l] }); } last = l; } }
  const packs = []; for (let x = 1100; x < MW - 1200; x += rg(420, 560)) if (far(x, 260)) { const y = py(x) + (R() < .6 ? rg(-110, 110) : rg(-300, 260)); packs.push({ x, y, n:3 + (R() * 3 | 0) }); }
  for (let i = 0; i < GW * GH; i++) if (g[i] === WATER) solid[i] = 1;
  build.forEach(b => fill(b.x - b.w * .43, b.y - b.d, b.x + b.w * .43, b.y, i => { if (g[i] === LOT || g[i] === PLAZA) solid[i] = 1; }));
  for (let x = 0; x < GW; x++) solid[x] = solid[(GH - 1) * GW + x] = 1; for (let y = 0; y < GH; y++) solid[y * GW] = solid[y * GW + GW - 1] = 1;
  return MAPS[ci] = { ci, g, solid, py, sl, xs, rivers, poi, build, prop, items, packs };
};
class World extends G.Battle {
  /* o: {ci, st, W, run} */
  constructor(o) {
    super({ ...o, kind:'world', col:0, k:.42, rk:.52 }); const m = this.map = G.cityMap(o.ci), r = o.run, v = this.van;
    this.world = 1; this.costK = 1.7; const T = G.WTUNE[o.ci]; this.hpk *= T[0]; this.dmk *= T[1]; this.nestK = T[2]; this.poi = m.poi.map(p => ({ ...p })); this.items = m.items.map(c => ({ ...c })); this.packs = m.packs.map(p => ({ ...p }));
    this.ck = 0; this.off = this.offT = 0; this.flow = new Int16Array(GW * GH); this.flowT = 0; this.amb = 7; this.near = null; this.hot = 0; this.hold = null; this.cam = { x:0, y:0 }; this.obs = []; this.played = 0; v.x = m.poi[0].x; v.hw = 74; v.face = 1;
    if (r) { this.carry(r); if (r.rv === 2) { this.poi.forEach((p, i) => { p.done = (r.poi || [])[i] || 0; p.hpr = (r.hpr || [])[i] || 0; }); this.items.forEach((c, i) => c.got = (r.it || [])[i] || 0); this.ck = r.ck || 0; this.kills = r.kills || 0; if (r.x) { v.x = r.x; this.off = this.offT = r.off || 0; } else v.x = this.poi[this.ck].gx + 60; this.played = r.t || 0; if (r.cd) this.cardT = .5; if (r.offer) { this.offer = r.offer; this.emit('offer'); } } }
    for (const p of this.poi) if (p.gx < v.x - 20) p.ask = 1; for (const p of this.packs) if (p.x < v.x + 300) p.on = 1; this.poi[0].ask = 1; v.y = v.ty = m.py(v.x) + this.off; this.stage(); this.camera(1);
  }
  save() { const v = this.van; return { rv:2, cd:this.cardT > 0 ? 1 : 0, offer:this.over ? null : this.offer || null, x:Math.round(v.x), off:Math.round(this.off), hp:+(v.hp / v.mhp).toFixed(3), bolt:Math.floor(this.bolt), tiers:this.weps.map(w => w.tier), mul:{ ...this.mul }, cards:{ ...this.cards }, poi:this.poi.map(p => p.done || 0), hpr:this.poi.map(p => p.done ? 0 : +(p.e ? p.e.hp / p.e.mhp : p.hpr || 0).toFixed(2)), it:this.items.map(c => c.got || 0), ck:this.ck, kills:this.kills, t:Math.round(this.played + this.t) }; }
  /* 새로 얻은 장비를 달리던 차에 바로 단다 */
  refit(st) { const v = this.van, r = v.hp / v.mhp, T = this.weps.map(w => w.tier); this.st = st; v.mhp = st.hp * (this.mul.hp || 1); v.hp = v.mhp * r; this.weps = st.weapons.map((w, i) => ({ id:w.id, lv:w.lv, tier:T[i] || 1, cd:.3, slot:i, ang:0, kick:0, base:G.WEAPONS[w.id].dmg * Math.pow(1.14, w.lv - 1) })); }
  get nests() { return this.poi.filter(p => p.k === 'nest' && p.done).length; }
  get open() { return this.nests >= G.NESTS; }
  stage() { this.wave = this.poi.filter(p => p.done && (p.k === 'nest' || p.k === 'elite')).length * .75; }
  sz() { return this.k; }
  seen(e, m) { m = m || 0; return Math.abs(e.x - this.cam.x - this.W / 2) < this.W / 2 + 40 + m && e.y > this.cam.y - 40 - m && e.y < this.cam.y + 780 + m; }
  cell(x, y) { return clamp(y / C | 0, 0, GH - 1) * GW + clamp(x / C | 0, 0, GW - 1); }
  /* 앞을 넓게 보여 준다. 위아래로 피할 때는 조금만 따라간다 */
  camera(now) { const v = this.van, c = this.cam, tx = clamp(v.x - this.W * .34 + v.vx * .3, 0, MW - this.W), ty = clamp(this.map.py(v.x + 170) + this.off * .35 - 385, 0, MH - 720), k = now === 1 ? 1 : Math.min(1, now * 3); c.x += (tx - c.x) * k; c.y += (ty - c.y) * k; }
  /* ---------- 조작 : 길 안에서 위아래 ---------- */
  laneY() { return this.offT; }
  lane(o) { this.offT = clamp(o, -SIDE, SIDE); }
  move() {}
  tap(x, y) { const e = this.en.filter(e => e.hp > 0).sort((a, b) => Math.hypot(a.x - x, a.y - 30 - y) - Math.hypot(b.x - x, b.y - 30 - y))[0]; if (e && Math.hypot(e.x - x, e.y - (e.E.core ? 55 : 26) - y) < (e.E.core ? 120 : 88)) { this.focus = { x, y, t:6 }; this.emit('focus', { x, y }); return 'focus'; } return ''; }
  /* 길에서 다음에 만나는 곳 */
  next(k) { return this.poi.find(p => (!k || p.k === k) && !p.done && (p.gx > this.van.x - 60 || p.k === 'nest' || p.k === 'elite' && p.e)) || this.poi[this.poi.length - 1]; }
  /* ---------- 등장 ---------- */
  put(k, x, y, o) { for (let i = 0; i < 8 && this.map.solid[this.cell(x, y)]; i++) { x += (this.rnd() - .5) * 160; y += (this.rnd() - .5) * 160; } if (this.map.solid[this.cell(x, y)]) return null; const e = this.spawn(k, { back:false, ...o, x, y }); e.hx = x; e.hy = y; e.dir = this.rnd() < .5 ? 1 : -1; return e; }
  /* 화면 밖에서 온다 : 넷 중 셋은 앞에서 */
  ring(n, o) { const v = this.van; for (let i = 0; i < n; i++) { const f = this.rnd() < .75, x = clamp(f ? this.cam.x + this.W + 50 + this.rnd() * 160 : this.cam.x - 40 - this.rnd() * 60, 120, MW - 120), e = this.put(o && o.k || this.pick(), x, this.map.py(x) + (this.rnd() - .5) * (f ? 420 : 240), o); if (e) e.agg = 1; } }
  poiStep(dt) {
    const v = this.van; let near = null; this.hold = null;
    for (const p of this.poi) {
      const d = p.gx - v.x; if (p.e && !p.done && p.e.hp <= 0) { this.finish(p); continue; }
      if (p.k === 'nest' && !p.done) {
        if (!p.e && d < 1300) { p.e = this.put('nest', p.x, p.y); p.e.poi = p; p.e.hp = p.e.mhp = 1000 * this.nestK * this.hpk * (1 + .22 * this.wave) * (p.id === 1 ? this.ci ? .8 : .45 : 1); p.e.hp *= p.hpr || 1; p.sp = 1.2; p.az = 3; for (let i = 0; i < 4 + this.ci * .4; i++) this.put(this.pick(), p.x + (this.rnd() - .3) * 380, p.y + (this.rnd() - .5) * 260); }
        if (p.e && d < 640) { this.hold = p; if (!p.on) { p.on = 1; this.emit('nest'); } p.sp -= dt; if (p.sp <= 0 && this.en.length < 42) { p.sp = 5.4 - Math.min(1.4, this.wave * .25); const n = Math.round(3 + this.wave * .55 + this.ci * .35); for (let i = 0; i < n; i++) { const e = this.put(this.pick(), p.x + (this.rnd() - .5) * 200, p.y + (this.rnd() - .5) * 190, { rise:1 }); if (e) e.agg = 1; } if (this.rnd() < .4) this.ring(2); }
          p.az -= dt; if (p.az <= 0 && d < 480) { p.az = 4; const n = 1 + (this.wave > 1.4) + (this.wave > 3), c = this.map.py(v.x), L = [v.y - c]; for (let i = 0; i < n; i++) { const o = i ? L[0] > 0 ? L[0] - 105 * i : L[0] + 105 * i : L[0], T = (this.ci ? 1.35 : 1.6) + i * .55; this.zone.push({ type:'circ', x:v.x + v.vx * .8, y:c + clamp(o, -SIDE, SIDE), r:72, t:T, max:T, dmg:20 * this.dmk }); } this.emit('tele'); } }
      } else if (p.k === 'elite' && !p.done) {
        if (!p.e && d < 1200) { p.e = this.put(this.ci > 2 ? 'brute' : this.ci ? 'special' : 'bloater', p.x, p.y, { elite:1 }); p.e.poi = p; for (let i = 0; i < 5; i++) this.put(this.pick(), p.x + (this.rnd() - .5) * 360, p.y + (this.rnd() - .5) * 230); } if (p.e && p.e.x - v.x < 460) { this.hold = p; p.e.agg = 1; }
      } else if ((p.k === 'camp' || p.k === 'scav') && !p.ask && d < 30) { p.ask = 1; near = p; if (p.k === 'camp') { this.ck = p.id; v.hp = Math.min(v.mhp, v.hp + v.mhp * .6); this.en.forEach(e => { if (!e.poi) e.gone = 1; }); this.zone.length = this.lob.length = 0; } this.emit(p.k, { p }); }
      else if (p.k === 'boss' && d < 330) { near = p; if (!p.ask && d < 235) { p.ask = 1; this.emit('gate', { p, open:1 }); } }
    }
    if (near || !this.near || this.near.k === 'boss' || Math.abs(this.near.gx - v.x) > 150) this.near = near;
  }
  finish(p) { p.done = 1; p.e = null; p.on = 0; this.stage(); this.emit('poi', { p }); if (p.k === 'nest') { this.zone.length = 0; this.en.forEach(e => { if (e.hp > 0 && !e.elite && !e.poi && Math.hypot(e.x - p.x, e.y - p.y) < 700) this.hit(e, e.mhp * .8, 'boss'); }); this.van.hp = Math.min(this.van.mhp, this.van.hp + this.van.mhp * .15); if (this.nests === G.NESTS) this.emit('unseal'); this.cardT = .9; this.van.inv = Math.max(this.van.inv, 1); } }
  kill(e, src) { super.kill(e, src); if (e.poi && !e.poi.done) this.finish(e.poi); }
  packStep(dt) {
    const v = this.van; for (const p of this.packs) if (!p.on && p.x - v.x < 1200 && this.en.length < 46) { p.on = 1; for (let i = 0; i < p.n; i++) this.put(this.pick(), p.x + (this.rnd() - .5) * 200, p.y + (this.rnd() - .5) * 130); }
    /* 소리를 듣고 따라오는 무리 */
    this.amb -= dt; if (this.amb <= 0) { this.amb = 8 + this.rnd() * 5; if (!this.hold && this.en.length < 26 && v.x < MW - 1500) { if (this.city.fx === 'leaf' && this.rnd() < .6) for (let i = 0; i < 3; i++) { const x = v.x + 200 + this.rnd() * 500, e = this.put(this.pick(), x, this.map.py(x) + (this.rnd() - .5) * 260, { rise:1 }); if (e) e.agg = 1; } else this.ring(2 + Math.min(4, this.wave * .7 + this.ci * .25)); } }
  }
  /* 적이 건물을 돌아오게 하는 거리장 */
  flowMap() { const F = this.flow, S = this.map.solid, c = this.cell(this.van.x, this.van.y); F.fill(-1); let q = [c], d = 0; F[c] = 0; while (q.length && d < 30) { d++; const nq = []; for (const i of q) { for (const o of [1, -1, GW, -GW]) { const j = i + o; if (j >= 0 && j < F.length && F[j] < 0 && !S[j]) { F[j] = d; nq.push(j); } } } q = nq; } }
  /* ---------- 한 틱 ---------- */
  step(dt) {
    if (this.offer || this.pause || this.over) return; const v = this.van, st = this.st, m = this.map;
    this.t += dt; v.inv = Math.max(0, v.inv - dt); v.nitro = Math.max(0, v.nitro - dt); v.hit *= Math.pow(.02, dt); v.hp = Math.min(v.mhp, v.hp + st.regen * dt);
    for (const s of this.sk) s.cd = Math.max(0, s.cd - dt * st.cd * this.mul.cd); if (this.focus && (this.focus.t -= dt) <= 0) this.focus = null;
    if (this.cardT > 0 && (this.cardT -= dt) <= 0) { this.cardT = 0; this.makeOffer(); return; }
    this.poiStep(dt); if (this.pause || this.offer) return; this.packStep(dt);
    /* 앞으로는 저절로 : 둥지 앞에서 멈추고, 앞을 막은 적이 많으면 느려진다 */
    let bw = 0; for (const e of this.en) if (e.contact && e.x > v.x - 20) bw += Math.min(4, e.E.w) * (e.elite ? 1.5 : 1);
    const H = this.hold, end = this.poi[this.poi.length - 1].gx - 215, gate = H && H.k === 'nest' ? Math.min(end, H.gx - 235) : end, s = m.sl(v.x), ds = Math.sqrt(1 + s * s);
    let sp = 165 * Math.max(.3, 1 - .1 * bw) * (H && H.k === 'elite' ? .22 : 1) * (v.nitro > 0 ? 2.6 : 1); sp = Math.max(0, Math.min(sp, (gate - v.x) * 2.2 * ds));
    this.adv = (this.adv || 0) + (sp - (this.adv || 0)) * Math.min(1, dt * 4); if (v.x >= gate) this.adv = 0; const ox = v.x, oy = v.y; v.x = Math.min(Math.max(v.x, gate), v.x + this.adv / ds * dt);
    /* 위아래 */
    if (this.inp.y) this.offT = clamp(this.off + this.inp.y * 60, -SIDE, SIDE); const ls = 300 * (this.city.lane || 1); this.off += clamp((this.offT - this.off) * 9, -ls, ls) * dt; v.y = v.ty = clamp(m.py(v.x) + this.off, 60, MH - 60);
    v.vx = (v.x - ox) / dt; v.vy = (v.y - oy) / dt; this.spd = v.vx / 165; this.camera(dt); this.scroll = this.cam.x;
    /* 상자와 잔해 */
    for (const q of this.items) if (!q.got && Math.abs(q.x - v.x) < v.hw + 24 && Math.abs(q.y - m.py(q.x) - this.off) < (q.k === 'crate' ? 48 : 38)) { q.got = 1; if (q.k === 'crate') { const b = Math.round(26 + this.rnd() * 18); this.bolt += b; this.emit('crate', { x:q.x, y:q.y, v:b }); } else { if (v.nitro <= 0) { this.hurt(13 * this.dmk, 'wreck'); this.adv *= .35; } this.emit('crash', { x:q.x, y:q.y }); } }
    /* 도시 규칙 */
    const fx = this.city.fx; this.song = Math.max(0, this.song - dt);
    if (fx === 'storm' && (this.gust -= dt) <= 0) { this.gust = 11 + this.rnd() * 6; this.lane(this.offT + (this.offT > 0 ? -90 : 90)); this.emit('gust', {}); }
    if (fx === 'ember' && (this.gust -= dt) <= 0) { this.gust = 22; this.song = 4; if (this.hot) this.emit('song'); }
    if (fx === 'fog' && (this.bolt2 -= dt) <= 0) { this.bolt2 = 6 + this.rnd() * 5; const e = this.en.filter(e => e.hp > 0 && !e.E.core && this.seen(e))[0]; if (e) { this.emit('thunder', { x:e.x, y:e.y }); this.blast(e.x, e.y, 50, 60 * this.hpk, 'tesla'); } }
    if ((this.flowT -= dt) <= 0) { this.flowT = .35; this.flowMap(); }
    this.foes(dt); this.shots(dt);
  }
  foes(dt) {
    const v = this.van, st = this.st, S = this.map.solid, F = this.flow, aura = this.en.filter(e => e.E.aura && e.hp > 0); let hot = 0;
    for (const e of this.en) {
      if (e.hp <= 0) continue; e.flash = Math.max(0, e.flash - dt * 7); if (e.rise > 0) { e.rise -= dt * 1.6; continue; }
      if (e.burn > 0) { e.burn -= dt; e.bt = (e.bt || 0) + dt; if (e.bt > .5) { e.bt = 0; this.hit(e, e.bd, 'burn'); if (e.hp <= 0) continue; } }
      e.slow -= dt; if (e.slow <= 0) e.slowK = 1; const stun = e.stun > 0; if (stun) e.stun -= dt;
      const ex = clamp(e.x, v.x - v.hw * .85, v.x + v.hw * .85), dx = ex - e.x, dy = v.y + (e.id % 5 - 2) * 5 - e.y, dist = Math.hypot(dx, dy * 1.15); if (e.E.core) { e.kb = 0; if (dist < 640) hot = 1; continue; }
      const mv = (mx, my) => { if (!S[this.cell(e.x + mx, e.y)]) e.x += mx; if (!S[this.cell(e.x, e.y + my)]) e.y += my; };
      if (e.kb) { mv(e.kb * dt * 5, 0); e.kb *= Math.pow(.002, dt); if (Math.abs(e.kb) < 2) e.kb = 0; }
      /* 어슬렁거리다가 가까이 오거나 맞으면 쫓는다. 멀어지면 포기한다 */
      if (!e.agg) { if (dist < 420 || e.flash > .5) e.agg = 1; else { e.wt = (e.wt || 0) - dt; if (e.wt <= 0) { e.wt = 1.5 + this.rnd() * 3; const far = Math.hypot(e.x - e.hx, e.y - e.hy) > 130, a = far ? Math.atan2(e.hy - e.y, e.hx - e.x) : this.rnd() * 6.283, w = far ? (e.poi ? 90 : 40) : this.rnd() < .55 ? 16 : 0; e.wx = Math.cos(a) * w; e.wy = Math.sin(a) * w; if (w) e.dir = e.wx > 0 ? 1 : -1; } mv(e.wx * dt, e.wy * dt); continue; } }
      if (dist > 1100) { e.agg = 0; if (e.poi) e.hp = Math.min(e.mhp, e.hp + e.mhp * .25); else { e.hx = e.x; e.hy = e.y; } continue; } if (dist < 520) hot = 1;
      let sp = stun ? 0 : e.E.spd * 1.12 * (e.spd / e.E.spd) * e.slowK * this.mul.slow * (this.song > 0 ? 1.5 : 1); if (aura.length && !e.E.aura && aura.some(a => Math.hypot(a.x - e.x, a.y - e.y) < 130)) sp *= 1.35; e.contact = 0;
      if (e.E.ranged && dist < e.E.ranged * .62 + (e.id * 5 % 11 - 5) * 8) { e.dir = dx > 0 ? 1 : -1; e.at -= stun ? 0 : dt; if (e.at <= 0) { e.at = 2.8; this.lob.push({ sx:e.x, sy:e.y - 40, x:v.x + v.vx * .4 + (this.rnd() - .5) * 110, y:v.y + v.vy * .4, t:0, T:1.1, d:e.dmg, r:44, foe:1 }); this.emit('spit', { x:e.x, y:e.y }); } continue; }
      if (dist < 24) { e.contact = 1; if (Math.abs(v.x - e.x) > 6) e.dir = v.x > e.x ? 1 : -1; e.at -= stun ? 0 : dt; mv(v.vx * dt * .55, v.vy * dt * .55); if (e.at <= 0) { if (e.E.boom) { this.hurt(e.dmg, 'boom'); e.hp = 0; if (e.poi && !e.poi.done) this.finish(e.poi); this.emit('kill', { x:e.x, y:e.y, h:e.h, spr:e.spr, dir:e.dir }); this.blast(e.x, e.y, 55, e.mhp * .5, 'boom'); continue; } e.at = 1; this.hurt(e.dmg, 'bite'); this.emit('bite', { x:e.x, y:e.y }); if (this.mul.thorn) this.hit(e, st.ram * .5 * this.mul.thorn, 'thorn'); } }
      else { let ux = dx / (dist || 1), uy = dy / (dist || 1); if (dist > 90 && !e.E.fly) { const cx = e.x / C | 0, cy = e.y / C | 0, f0 = F[cy * GW + cx]; if (f0 > 2) { let bx = 0, by = 0; for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q = F[(cy + j) * GW + cx + i]; if (q >= 0 && q < f0) { bx += i; by += j; } } const q = Math.hypot(bx, by); if (q) { let blk = 0; for (let i = 1; i <= 3; i++) if (S[this.cell(e.x + ux * 45 * i, e.y + uy * 45 * i)]) blk = 1; if (blk) { ux = bx / q; uy = by / q; } } } } if (e.E.fly) { e.x += ux * sp * dt; e.y += uy * sp * dt; } else mv(ux * sp * dt, uy * sp * dt * .95); if (Math.abs(dx) > 4) e.dir = dx > 0 ? 1 : -1; }
      if (v.nitro > 0 && Math.abs(e.x - v.x) < v.hw + 40 && Math.abs(e.y - v.y) < 52 && (!e.ram || this.t - e.ram > .4)) { e.ram = this.t; this.hit(e, st.ram * 2.6, 'ram'); e.kb = 110 / Math.sqrt(e.E.w || .5) * Math.sign(e.x - v.x || 1); this.emit('ram', { x:e.x, y:e.y }); }
    }
    this.hot = hot; const A = this.en; for (let i = 0; i < A.length; i++) { const a = A[i]; if (a.E.core) continue; for (let j = i + 1; j < A.length; j++) { const b = A[j], dy = b.y - a.y, dx = b.x - a.x; if (dy < 14 && dy > -14 && dx < 22 && dx > -22 && !b.E.core) { const s = (dy >= 0 ? 24 : -24) * dt, q = (dx >= 0 ? 20 : -20) * dt; if (!S[this.cell(a.x - q, a.y - s)]) { a.x -= q; a.y -= s; } if (!S[this.cell(b.x + q, b.y + s)]) { b.x += q; b.y += s; } } } }
    this.en = A.filter(e => e.hp > 0 && !e.gone && (e.E.core || Math.hypot(e.x - v.x, e.y - v.y) < 1900) && (e.poi || e.x > v.x - 1000));
  }
}
Object.assign(G, { World, MW, MH, MC:C, GW, GH, NESTS:4, TT:{ LOT, ROAD, WATER, PLAZA, BRIDGE } });
})(typeof window !== 'undefined' ? window.G : globalThis.G);
