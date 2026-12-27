/* 전투 시뮬레이션 (화면과 무관, 봇 테스트 가능) */
(function (G) {
'use strict';
const TOP = 448, BOT = 626, LANES = [498, 548, 598], VH = 150, VY0 = 580;
const depth = y => (y - VH) / (VY0 - VH);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
class Battle {
  /* o: {ci, kind, col, st, W, hard, endless, seed} */
  constructor(o) {
    /* k = 그림과 몸집의 배율, rk = 무기 사거리 배율 */
    this.k = o.k || .54; this.rk = o.rk || 1; this.inp = { x:0, y:0 };
    Object.assign(this, { ci:o.ci, kind:o.kind, st:o.st, W:o.W || 1280, endless:!!o.endless, city:G.CITIES[o.ci] });
    this.seed = (o.seed || (Math.random() * 1e9)) | 0;
    this.t = 0; this.scroll = 0; this.spd = 1; this.ev = []; this.over = null; this.pause = false;
    const st = this.st, lvl = o.ci + (o.hard || 0) * 7;
    this.hpk = (o.kind === 'elite' ? (o.ci === 3 ? 1.28 : 1.45) : o.kind === 'boss' ? 1.7 : o.endless ? .95 : 2.3) * [.95, 1.3, 1, 1.05, 1.05, 1.1, 1.22][Math.min(6, o.ci)] * Math.pow(1.78, lvl) * (1 + (o.col || 0) * .09) * (lvl === 0 && o.kind === 'battle' ? [.62, .8, 1, 1][o.col || 0] || 1 : 1);
    this.dmk = 1.5 * [.75, .9, 1, 1, 1, 1, 1][Math.min(6, o.ci)] * Math.pow(1.52, lvl) * (1 + (o.col || 0) * .05);
    this.van = { x: this.W * .2, y: 548, ty: 548, vx: 0, vy: 0, face: 1, hw: 185 * this.k, hp: st.hp * (st.start || 1), mhp: st.hp, inv: 0, nitro: 0, hit: 0 };
    this.bolt = st.bolt; this.kills = 0; this.dmgDone = 0; this.took = 0;
    this.mul = { dmg:1, rate:1, crit:0, critd:0, arm:1, greed:1, boom:0, leech:0, cd:1, thorn:0, slow:1, hope:0 }; this.cards = {}; this.offer = null;
    this.weps = st.weapons.map((w, i) => ({ id:w.id, lv:w.lv, tier:1, cd:.3 + i * .13, slot:i, ang:0, kick:0, base:G.WEAPONS[w.id].dmg * Math.pow(1.14, w.lv - 1) }));
    this.sk = G.SKILLS.map(s => ({ id:s.id, cd:0, max:s.cd * (this.city.cd || 1) }));
    this.en = []; this.pr = []; this.lob = []; this.zone = []; this.obs = []; this.q = []; this.focus = null; this.aura = 0; this.song = 0; this.gust = 6; this.bolt2 = 7;
    this.boss = null; this.eid = 1;
    this.len = o.kind === 'elite' ? 8600 : 7600 + Math.min(o.ci, 4) * 250; this.wave = 0; this.waves = o.kind === 'elite' ? 9 : 8; this.cardAt = [.3, .62]; this.crate = 1500;
    if (this.endless) { this.len = 1e9; this.nextWave = 1.5; this.nextCard = 32; }
    if (o.kind === 'boss') this.initBoss();
  }
  rnd() { this.seed = (this.seed * 1664525 + 1013904223) | 0; return (this.seed >>> 0) / 4294967296; }
  /* 그 자리에 선 것의 크기, 화면 안인지, 등장 지점 */
  sz(y) { return this.k * depth(y); }
  seen(e, m) { m = m || 0; return e.x < this.W + 20 + m && e.x > -60 - m; }
  emit(k, a) { this.ev.push(Object.assign({ k }, a)); }
  get prog() { return this.boss ? 0 : clamp(this.scroll / this.len, 0, 1); }
  /* ---------- 등장 ---------- */
  pick() { const w = G.WAVES[this.ci]; let s = 0; for (const k in w) s += w[k]; let r = this.rnd() * s; for (const k in w) { r -= w[k]; if (r <= 0) return k; } return 'walker'; }
  spawn(k, o) {
    const E = G.ENEMY[k]; o = o || {}; const back = o.back !== undefined ? o.back : (k === 'hound' || k === 'runner') && this.rnd() < .3;
    const big = o.elite ? 1.5 : 1, y = o.y || TOP + 14 + this.rnd() * (BOT - TOP - 28);
    const e = { id:this.eid++, k, E, x:o.x !== undefined ? o.x : back ? -90 : this.W + 70 + this.rnd() * 120, y, dir:back ? 1 : -1, spr:E.spr || this.city.ez, h:E.h * big * (.94 + this.rnd() * .12), elite:o.elite,
      hp:E.hp * this.hpk * (o.elite ? 4.2 : 1) * (this.boss || this.endless ? 1 : 1 + .2 * this.wave), spd:E.spd * (.88 + this.rnd() * .24), dmg:E.dmg * this.dmk * (o.elite ? 1.8 : 1), at:.4, slow:0, slowK:1, burn:0, bd:0, stun:0, flash:0, kb:0, ph:this.rnd() * 9, rise:o.rise ? 1 : 0, contact:0 };
    e.mhp = e.hp; this.en.push(e); return e;
  }
  sendWave(n, i) {
    const cnt = Math.round(n); const leaf = this.city.fx === 'leaf';
    for (let j = 0; j < cnt; j++) { const k = this.pick(); this.q.push({ t:this.t + j * (.32 + this.rnd() * .3), k, rise: leaf && this.rnd() < .4 }); }
    if (i !== undefined && i > 2 && i % 3 === 0) this.q.push({ t:this.t + 2, k:this.ci > 1 ? 'brute' : 'bloater' });
  }
  /* ---------- 보스 ---------- */
  initBoss() {
    const hp = 50000 * Math.pow(1.98, this.ci) * [.85, 1.5, 1.6, 1.85, 2, 2, 2.1][this.ci]; this.dmk *= [1.05, 1.2, 1.3, 1.35, 1.35, 1.35, 1.35][this.ci];
    this.boss = { hp, mhp:hp, phase:0, x:this.W * .66, y:270, atk:3.2, tele:null, flash:0, weak:null, weakT:5, inv:2.2, sum:2, n:0, charge:null, chT:26, hurt:0 };
    this.emit('phase', { p:0 });
  }
  bossStep(dt) {
    const b = this.boss, P = b.phase; b.flash = Math.max(0, b.flash - dt * 4); b.hurt *= Math.pow(.05, dt);
    if (b.inv > 0) { b.inv -= dt; if (b.card && b.inv < 1) { b.card = 0; this.makeOffer(); } return; }
    b.sum -= dt; if (b.sum <= 0 && this.en.length < 34) { b.sum = [6.2, 5.6, 4.9][P]; this.sendWave(5 + P * 2 + this.ci * .3); if (P === 2 && this.ci > 0 && this.rnd() < .4) this.q.push({ t:this.t + 1, k:'brute' }); }
    if (b.weak) { b.weak.t -= dt; if (b.weak.t <= 0) b.weak = null; }
    else if ((b.weakT -= dt) <= 0) { b.weakT = 8.5; const a = [[-.05, -110], [.07, -40], [-.09, 20], [.03, 60], [.1, -120]][this.rnd() * 5 | 0]; b.weak = { x:b.x + a[0] * this.W, y:b.y + a[1], t:5.2, max:5.2, on:false }; this.emit('weak', b.weak); }
    /* 큰 공격 : 정해진 시간 안에 피해를 줘서 끊는다 */
    if (b.charge) { b.charge.t -= dt; if (b.charge.need <= 0) { b.charge = null; b.chT = 26 - P * 3; b.weak = b.weak || { x:b.x, y:b.y, t:4, max:4, on:true }; this.emit('break'); }
      else if (b.charge.t <= 0) { b.charge = null; b.chT = 26 - P * 3; this.hurt(46 * this.dmk, 'ult'); this.emit('ult'); } }
    else if (P > 0 && (b.chT -= dt) <= 0) { b.charge = { t:7, max:7, need:b.mhp * .042, mneed:b.mhp * .042 }; this.emit('charge'); }
    b.atk -= dt; if (b.atk > 0 || b.charge) return;
    b.atk = [4.6, 3.9, 3.3][P]; b.n++;
    const r = this.rnd(), v = this.van;
    if (r < .42 || P === 0 && r < .6) { /* 차선 강타 */ const n = P === 2 ? 2 : 1, L = LANES; const c = L.reduce((a, y) => Math.abs(y - v.y) < Math.abs(a - v.y) ? y : a); const set = [c]; if (n > 1) set.push(L.filter(y => y !== c)[this.rnd() * 2 | 0]); set.forEach(y => this.zone.push({ type:'lane', y, r:30, t:1.4, max:1.4, dmg:38 * this.dmk })); this.emit('tele'); }
    else if (r < .8) { for (let i = 0; i < 3 + P; i++) this.zone.push({ type:'circ', x:v.x + (this.rnd() - .5) * 360, y:clamp(v.y + (this.rnd() - .5) * 190, TOP + 20, BOT - 20), r:66, t:1.2 + i * .28, max:1.2 + i * .28, dmg:22 * this.dmk }); this.emit('tele'); }
    else { const w = this.weps[this.rnd() * this.weps.length | 0]; w.jam = 3.2; this.emit('roar', { slot:w.slot }); }
  }
  hitBoss(d, x, y, src) {
    const b = this.boss; if (!b || b.inv > 0 || b.hp <= 0) return; d *= this.st.boss; if (b.weak && b.weak.on) { d *= 1.9; x = b.weak.x; y = b.weak.y; }
    b.hp -= d; b.flash = Math.min(1, b.flash + .25); b.hurt = Math.min(1, b.hurt + d / b.mhp * 14); if (b.charge) b.charge.need -= d; this.dmgDone += d;
    this.emit('dmg', { x:x + (Math.random() - .5) * 60, y:y + (Math.random() - .5) * 40, v:d, big:b.weak && b.weak.on, src });
    const lim = [.68, .36, 0][b.phase] * b.mhp;
    if (b.hp <= lim) { if (b.phase < 2) { b.hp = lim; b.phase++; b.inv = 3.4; b.charge = null; b.weak = null; b.chT = 14; b.atk = 4; this.zone.length = 0; this.van.hp = Math.min(this.van.mhp, this.van.hp + this.van.mhp * .15); this.en.forEach(e => { if (!e.elite) this.hit(e, e.mhp * .6, 'boss'); }); this.emit('phase', { p:b.phase }); b.card = 1; }
      else { b.hp = 0; this.win(); } }
  }
  /* ---------- 피해 ---------- */
  hurt(d, why) {
    const v = this.van; if (v.inv > 0 || this.over) { if (v.inv > 0) this.emit('block', { x:v.x, y:v.y - 100 * this.k }); return; }
    d *= (1 - this.st.arm) * this.mul.arm; v.hp -= d; this.took += d; v.hit = 1; this.emit('hurt', { v:d, why });
    if (v.hp <= 0) { if (this.mul.hope > 0) { this.mul.hope = 0; v.hp = v.mhp * .35; v.inv = 3; this.emit('hope'); this.en.forEach(e => { if (Math.abs(e.x - v.x) < 420 * this.rk) { e.kb = 320 * Math.sign(e.x - v.x || 1); e.stun = 1; } }); } else { v.hp = 0; this.over = 'lose'; this.emit('lose'); } }
  }
  crit(d) { const c = this.st.crit + this.mul.crit; return Math.random() < c ? [d * (this.st.critd + this.mul.critd), 1] : [d, 0]; }
  hit(e, d, src, noNum) {
    if (e.hp <= 0) return; let c = 0; if (src !== 'burn' && src !== 'boss') [d, c] = this.crit(d);
    e.hp -= d; e.flash = 1; this.dmgDone += d; if (!noNum) this.emit('dmg', { x:e.x, y:e.y - e.h * this.sz(e.y) * .8, v:d, big:c, src });
    if (e.hp <= 0) this.kill(e, src);
  }
  kill(e, src) {
    this.kills++; const b = e.E.bolt * (e.elite ? 8 : 1) * this.mul.greed; this.bolt += b; this.emit('kill', { x:e.x, y:e.y, h:e.h, spr:e.spr, dir:e.dir, elite:e.elite, src, fly:e.E.fly });
    if (this.mul.leech) this.van.hp = Math.min(this.van.mhp, this.van.hp + this.van.mhp * .0035 * this.mul.leech);
    if (e.E.boom) this.blast(e.x, e.y, 130 * this.k, e.mhp * .7, 'boom', Math.abs(e.x - this.van.x) < this.van.hw + 95 * this.k && Math.abs(e.y - this.van.y) < 90 * this.k ? e.dmg * .5 : 0);
    else if (this.mul.boom && this.rnd() < .18 * this.mul.boom) this.blast(e.x, e.y, 105 * this.k, e.mhp * .5, 'boom');
  }
  blast(x, y, r, d, src, self) { this.emit('blast', { x, y, r, src }); for (const e of this.en) if (e.hp > 0 && Math.hypot(e.x - x, (e.y - y) * 1.7) < r + 18 * this.k) { this.hit(e, d, src); e.kb += 60 * this.k * Math.sign(e.x - x || 1); } if (self) this.hurt(self, 'boom'); }
  /* ---------- 무기 ---------- */
  target(w, range) {
    const v = this.van, k = this.k; let best = null, bs = 1e9; const fx = this.focus;
    for (const e of this.en) { if (e.hp <= 0 || e.rise > .5 || e.shy) continue; const d = Math.hypot(Math.max(0, Math.abs(e.x - v.x) - v.hw * .8), e.y - v.y); if (d > range || !this.seen(e)) continue; let s = d; if (e.E.ranged) s -= 90 * k; if (e.elite) s -= 40 * k; if (e.E.core) s += 150 * k; if (fx && Math.hypot(e.x - fx.x, e.y - e.h * k * .4 - fx.y) < 150 * k + (e.E.core ? 60 : 0)) s -= 1000; if (s < bs) { bs = s; best = e; } }
    if (this.boss && this.boss.inv <= 0 && this.boss.hp > 0) { const b = this.boss; if (!best || (b.weak && b.weak.on && bs > 70 * k) || bs > 330 * k || (fx && fx.y < 420)) return b; }
    return best;
  }
  fire(w, dt) {
    const B = G.WEAPONS[w.id], id = w.id, t = w.tier, v = this.van; w.kick *= Math.pow(.002, dt); if (w.jam > 0) { w.jam -= dt; return; }
    w.cd -= dt * this.st.rate * this.mul.rate; if (w.cd > 0) return;
    const k = this.k, range = B.range * this.rk * (this.city.range || 1) * (id === 'flame' && t >= 3 ? 1.35 : 1), tg = this.target(w, range); if (!tg) { w.cd = .08; return; }
    let rate = B.rate; if ((id === 'gun' || id === 'rail') && t >= 3) rate *= 1.4; w.cd = 1 / rate; w.kick = 1;
    const isB = tg === this.boss, el = (this.city.el || {})[id] || 1, d = w.base * (1 + .42 * (t - 1)) * this.st.dmg * this.mul.dmg * el;
    const m = this.muzzle(w), tx = isB ? (tg.weak && tg.weak.on ? tg.weak.x : tg.x + (Math.random() - .5) * 120) : tg.x, ty = isB ? (tg.weak && tg.weak.on ? tg.weak.y : tg.y + (Math.random() - .5) * 90) : tg.y - tg.h * this.sz(tg.y) * .5;
    w.ang = Math.atan2(ty - m.y, tx - m.x);
    const E = (k, a) => this.emit(k, Object.assign({ x:m.x, y:m.y, tx, ty, slot:w.slot, t }, a));
    const near = (x, y, r, n, not) => this.en.filter(e => e.hp > 0 && !(not && not.has(e)) && Math.hypot(e.x - x, (e.y - y) * 1.3) < r).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y)).slice(0, n);
    const line = (width, dmg, max) => { const ang = isB ? 0 : Math.atan2(tg.y - v.y, tg.x - v.x), c = Math.cos(ang), s = Math.sin(ang); return this.en.filter(e => { if (e.hp <= 0) return 0; const dx = e.x - v.x, dy = e.y - v.y, a = dx * c + dy * s; return a > 0 && Math.abs(-dx * s + dy * c) < width; }).slice(0, max || 99).forEach(e => this.hit(e, dmg, id)); };
    if (id === 'gun') { E('shot', { w:id }); if (isB) this.hitBoss(d, tx, ty, id); else { this.hit(tg, d, id); if (t >= 5) near(tg.x, tg.y, 80 * k, 5).forEach(e => e !== tg && this.hit(e, d * .5, id, 1)); } }
    else if (id === 'shot') { const n = t >= 3 ? 9 : 6; E('shot', { w:id, n }); if (isB) this.hitBoss(d * n * .62, tx, ty, id); else { const a0 = Math.atan2(tg.y - v.y, tg.x - v.x), L = this.en.filter(e => e.hp > 0 && Math.hypot(e.x - v.x, e.y - v.y) < range + v.hw && Math.abs(Math.atan2(Math.sin(Math.atan2(e.y - v.y, e.x - v.x) - a0), Math.cos(Math.atan2(e.y - v.y, e.x - v.x) - a0))) < .42).sort((p, q) => Math.abs(p.x - v.x) - Math.abs(q.x - v.x)); if (L.length) for (let i = 0; i < n; i++) { const e = L[Math.min(L.length - 1, i % Math.max(1, Math.min(L.length, 5)))]; this.hit(e, d, id, i > 4); e.kb += 34 * k / (e.E.w || .5) * Math.sign(e.x - v.x || 1); if (t >= 5) e.stun = Math.max(e.stun, .45); } } }
    else if (id === 'flame') { E('flame', { r:range }); if (isB) this.hitBoss(d * .8, tx, ty, id); const a0 = isB ? 0 : Math.atan2(tg.y - v.y, tg.x - v.x), c0 = Math.cos(a0), s0 = Math.sin(a0); this.en.forEach(e => { const ex = e.x - v.x, ey = e.y - v.y, al = ex * c0 + ey * s0, ac = Math.abs(ey * c0 - ex * s0); if (e.hp > 0 && al > -20 * k && al < range + v.hw && ac < 60 * k + al * .24) { this.hit(e, d, id, Math.random() < .72); e.burn = 2.5; e.bd = d * (t >= 5 ? 4.5 : 1.5); } }); }
    else if (id === 'saw') { const n = t >= 5 ? 3 : 1; for (let i = 0; i < n; i++) { const a = isB ? -.45 + (i - (n - 1) / 2) * .12 : Math.atan2(tg.y - v.y, tg.x - v.x) + (i - (n - 1) / 2) * .2; this.pr.push({ x:v.x + v.hw * .6 * Math.cos(a), y:isB ? m.y : v.y, vx:Math.cos(a) * 820 * this.rk, vy:Math.sin(a) * 820 * this.rk, d, n:t >= 3 ? 9 : 5, hit:new Set(), life:isB ? 2.2 : 1.3, boss:isB, bd:0 }); } E('saw'); }
    else if (id === 'tesla') { const pts = [[m.x, m.y]], seen = new Set(); let n = t >= 3 ? 7 : 4; if (isB) { pts.push([tx, ty]); this.hitBoss(d * 2.4, tx, ty, id); } else { let c = tg; while (c && n--) { seen.add(c); pts.push([c.x, c.y - c.h * this.sz(c.y) * .5]); this.hit(c, d, id); if (t >= 5) c.stun = Math.max(c.stun, .5); c = near(c.x, c.y, 230 * k, 1, seen)[0]; } } E('zap', { pts }); }
    else if (id === 'mortar') { const n = t >= 5 ? 3 : 1; let c = tg, bn = -1; if (!isB) for (let i = 0; i < 7; i++) { const e = this.en[this.rnd() * this.en.length | 0]; if (!e || e.hp <= 0 || !this.seen(e) || Math.hypot(e.x - v.x, e.y - v.y) > range + v.hw) continue; const q = near(e.x, e.y, 140 * k, 20).length; if (q > bn) { bn = q; c = e; } } for (let i = 0; i < n; i++) this.lob.push({ sx:m.x, sy:m.y, x:isB ? tx : c.x + (i ? (this.rnd() - .5) * 160 * k : 0), y:isB ? ty : c.y, t:0, T:.8 + i * .16, d:d * (n > 1 ? .55 : 1), r:(t >= 3 ? 172 : 124) * k, boss:isB, mine:1 }); E('mortar'); }
    else if (id === 'cryo') { E('ice'); if (isB) this.hitBoss(d * 1.35, tx, ty, id); else near(tg.x, tg.y, 80 * k, 6).forEach(e => { this.hit(e, d * (e === tg ? 1 : .7), id, e !== tg); e.slow = 2; e.slowK = Math.min(e.slowK, t >= 3 ? .38 : .56); if (t >= 5 && this.rnd() < .22 && !e.elite) e.stun = Math.max(e.stun, 1.1); }); }
    else if (id === 'rail') { E('rail'); if (isB) this.hitBoss(d * 1.5, tx, ty, id); line(50 * k, d); if (t >= 5) near(tg.x || tx, tg.y || ty, 170 * k, 8).forEach(e => this.hit(e, d * .45, id, 1)); }
  }
  muzzle(w) { const v = this.van, k = this.k, f = v.face, m = (G.MOUNTS && G.MOUNTS[this.st.tier] || [])[w.slot] || [100 - w.slot * 40, -190]; return { x:v.x + (m[0] + 26) * k * f, y:v.y + (m[1] - 36) * k, mx:v.x + m[0] * k * f, my:v.y + m[1] * k }; }
  /* 달리며 올린 단계와 카드까지 넣은 지금의 힘 */
  power() { const W = this.weps, s = this.st, m = this.mul; return Math.round(W.reduce((q, w) => q + 50 * Math.pow(1.14, w.lv - 1) * (1 + .42 * (w.tier - 1)), 0) * s.dmg * m.dmg * s.rate * m.rate * (1 + (s.crit + m.crit) * (s.critd + m.critd - 1)) + this.van.mhp / 5 / ((1 - s.arm) * m.arm)); }
  upCost(w) { return Math.round([0, 45, 80, 125, 185, 0][w.tier] * (this.costK || 1)); }
  upgrade(i) { const w = this.weps[i]; if (!w || w.tier >= 5) return false; const c = this.upCost(w); if (this.bolt < c) return false; this.bolt -= c; w.tier++; this.emit('tier', { slot:i, t:w.tier }); return true; }
  /* ---------- 스킬 ---------- */
  skill(i) {
    const s = this.sk[i], v = this.van; if (!s || s.cd > 0 || this.over || this.pause) return false; s.cd = s.max; const pw = this.weps.reduce((a, w) => a + w.base * G.WEAPONS[w.id].rate * (1 + .42 * (w.tier - 1)), 0) * this.st.dmg * this.mul.dmg;
    if (s.id === 'strike') { const L = this.en.filter(e => e.hp > 0 && !e.shy && this.seen(e)), k = this.k; for (let i = 0; i < 9; i++) { const e = L.length ? L[this.rnd() * L.length | 0] : null, b = this.boss && this.boss.inv <= 0 && (!e || i % 2); this.lob.push({ sx:v.x - 300 + i * 40, sy:v.y - 700, x:b ? this.boss.x + (this.rnd() - .5) * 220 : e ? e.x + (this.rnd() - .5) * 90 * k : v.x + v.face * (150 + this.rnd() * 300), y:b ? this.boss.y + (this.rnd() - .5) * 120 : e ? e.y : v.y + (this.rnd() - .5) * 80, t:-i * .11, T:.55, d:pw * .85 + 30 * Math.pow(1.3, this.ci), r:150 * k, boss:b, mine:1, big:1 }); } }
    if (s.id === 'nitro') { v.nitro = 1.5; v.inv = Math.max(v.inv, 1.6); }
    if (s.id === 'repair') { v.hp = Math.min(v.mhp, v.hp + v.mhp * .25); v.inv = Math.max(v.inv, 3); }
    this.emit('skill', { id:s.id }); return true;
  }
  move(dy) { this.van.ty = clamp(this.van.ty + dy, 490, 604); }
  laneY() { return this.van.ty; }
  lane(y) { this.van.ty = clamp(y, 490, 604); }
  /* 큰 맵에서 키운 상태(run)를 이어받는다. 강화 단계는 무기가 아니라 칸에 붙는다 */
  carry(r) { this.weps.forEach((q, i) => q.tier = (r.tiers || [])[i] || 1); Object.assign(this.mul, r.mul); this.cards = { ...r.cards }; this.bolt = r.bolt; const v = this.van; v.mhp = this.st.hp * (this.mul.hp || 1); v.hp = v.mhp * Math.max(this.boss ? .75 : .1, r.hp); return this; }
  tap(x, y) { const b = this.boss; if (b && b.weak && !b.weak.on && Math.hypot(x - b.weak.x, y - b.weak.y) < 125) { b.weak.on = true; this.emit('weakhit', { x:b.weak.x, y:b.weak.y }); return 'weak'; } this.focus = { x, y, t:4 }; this.emit('focus', { x, y }); return 'focus'; }
  /* ---------- 카드 ---------- */
  makeOffer() { const L = G.CARDS.filter(c => (this.cards[c.id] || 0) < c.max && !(c.id === 'heal' && this.van.hp > this.van.mhp * .85)), o = []; while (o.length < 3 && L.length) o.push(L.splice(this.rnd() * L.length | 0, 1)[0].id); this.offer = o; this.emit('offer'); }
  take(id) {
    if (!this.offer) return; this.offer = null; this.cards[id] = (this.cards[id] || 0) + 1; const m = this.mul, v = this.van;
    ({ dmg:() => m.dmg += .22, rate:() => m.rate += .16, crit:() => m.crit += .12, critd:() => m.critd += .5, heal:() => v.hp = Math.min(v.mhp, v.hp + v.mhp * .4), arm:() => m.arm *= .86, bolt:() => this.bolt += 90, greed:() => m.greed += .3, boom:() => m.boom++, leech:() => m.leech++, cd:() => m.cd += .25, thorn:() => m.thorn++, slow:() => m.slow *= .82, hope:() => m.hope = 1 })[id]();
  }
  win() { this.over = 'win'; this.emit('win'); this.en.forEach(e => { if (e.hp > 0) { e.hp = 0; this.emit('kill', { x:e.x, y:e.y, h:e.h, spr:e.spr, dir:e.dir }); } }); this.zone.length = 0; }
  /* ---------- 한 틱 ---------- */
  step(dt) {
    if (this.offer || this.pause) return; const v = this.van, st = this.st;
    if (this.over) { this.lob.length = 0; return; }
    this.t += dt; v.inv = Math.max(0, v.inv - dt); v.nitro = Math.max(0, v.nitro - dt); v.hit *= Math.pow(.02, dt); v.hp = Math.min(v.mhp, v.hp + st.regen * dt);
    const ls = 260 * (this.city.lane || 1), ix = this.inp.x, iy = this.inp.y; if (iy) v.ty = clamp(v.y + iy * 60, 490, 604); v.y += clamp(v.ty - v.y, -ls * dt, ls * dt) * (iy ? Math.min(1, Math.abs(iy) * 1.3) : 1); v.vx += (ix * ls * 1.15 - v.vx) * Math.min(1, dt * 7); v.x = clamp(v.x + v.vx * dt, v.hw + 20, this.W * .46);
    for (const s of this.sk) s.cd = Math.max(0, s.cd - dt * st.cd * this.mul.cd);
    if (this.focus && (this.focus.t -= dt) <= 0) this.focus = null;
    /* 이동 */
    let bw = 0; for (const e of this.en) if (e.contact && e.x > v.x) bw += e.E.w * (e.elite ? 2 : 1);
    const want = this.boss ? 0 : v.nitro > 0 ? 3.4 : Math.max(.12, 1 - .13 * bw); this.spd += (want - this.spd) * Math.min(1, dt * 4); const sc = 112 * this.spd * dt; this.scroll += sc;
    /* 진행 */
    if (this.boss) this.bossStep(dt);
    else if (this.endless) { if (this.t > this.nextWave) { this.wave++; this.nextWave = this.t + Math.max(5.5, 9 - this.wave * .06); this.hpk *= 1.05; this.dmk *= 1.02; this.sendWave(6 + Math.min(16, this.wave * .4), this.wave); if (this.wave % 6 === 0) this.q.push({ t:this.t + 1, k:'brute', elite:1 }); } if (this.t > this.nextCard) { this.nextCard = this.t + 32; this.makeOffer(); } }
    else {
      while (this.wave < this.waves && this.prog >= (this.wave + .15) / (this.waves + 1)) { this.wave++; this.sendWave(8 + this.wave * 1.25 + this.ci * .5, this.wave); if (this.kind === 'elite' && (this.wave === 5 || this.wave === 9)) this.q.push({ t:this.t + 1.5, k:this.ci > 2 ? 'brute' : 'special', elite:1 }); }
      if (this.cardAt.length && this.prog >= this.cardAt[0]) { this.cardAt.shift(); this.makeOffer(); }
      if (this.prog >= 1 && !this.en.length && !this.q.length) return this.win();
    }
    if (!this.boss && this.scroll > this.crate && this.prog < .92) { this.crate += 900 + this.rnd() * 700; const y = LANES[this.rnd() * 3 | 0]; this.obs.push({ k:'crate', x:this.W + 60, y }); this.obs.push({ k:'wreck', x:this.W + 80 + this.rnd() * 240, y:LANES.filter(a => a !== y)[this.rnd() * 2 | 0], v:this.rnd() * 3 | 0 }); }
    for (let i = this.obs.length; i--;) { const o = this.obs[i]; o.x -= sc * depth(o.y); if (Math.abs(o.y - v.y) < 27 && o.x < v.x + v.hw + 16 && o.x > v.x - v.hw) { if (o.k === 'crate') { const b = 22 + (this.rnd() * 14 | 0); this.bolt += b; this.emit('crate', { x:o.x, y:o.y, v:b }); } else { if (v.nitro <= 0) this.hurt(13 * this.dmk, 'wreck'); this.emit('crash', { x:o.x, y:o.y }); } this.obs.splice(i, 1); } else if (o.x < -160) this.obs.splice(i, 1); }
    for (let i = this.q.length; i--;) if (this.q[i].t <= this.t) { const q = this.q.splice(i, 1)[0]; this.spawn(q.k, q.rise ? { rise:1, back:false, x:v.x + 260 + this.rnd() * (this.W - v.x - 330), elite:q.elite } : { elite:q.elite }); }
    /* 도시 규칙 */
    const fx = this.city.fx; this.song = Math.max(0, this.song - dt);
    if (fx === 'storm' && (this.gust -= dt) <= 0) { this.gust = 9 + this.rnd() * 5; const d = this.rnd() < .5 ? -52 : 52; this.lane(v.ty + d); this.emit('gust', { d }); }
    if (fx === 'ember' && (this.gust -= dt) <= 0) { this.gust = 14; this.song = 4; this.emit('song'); }
    if (fx === 'fog' && (this.bolt2 -= dt) <= 0) { this.bolt2 = 6 + this.rnd() * 5; const e = this.en.filter(e => e.x < this.W && e.hp > 0)[0]; if (e) { this.emit('thunder', { x:e.x, y:e.y }); this.blast(e.x, e.y, 100 * this.k, 60 * this.hpk, 'tesla'); } }
    /* 적 */
    const aura = this.en.filter(e => e.E.aura && e.hp > 0), nose = v.x + v.hw;
    for (const e of this.en) {
      if (e.hp <= 0) continue; e.flash = Math.max(0, e.flash - dt * 7); if (e.rise > 0) { e.rise -= dt * 1.6; e.x -= sc * depth(e.y); continue; }
      if (e.burn > 0) { e.burn -= dt; e.bt = (e.bt || 0) + dt; if (e.bt > .5) { e.bt = 0; this.hit(e, e.bd, 'burn'); if (e.hp <= 0) continue; } }
      e.slow -= dt; if (e.slow <= 0) e.slowK = 1; const stun = e.stun > 0; if (stun) e.stun -= dt;
      if (e.kb) { e.x += e.kb * dt * 5; e.kb *= Math.pow(.002, dt); if (Math.abs(e.kb) < 2) e.kb = 0; }
      let sp = stun ? 0 : e.spd * e.slowK * (this.song > 0 ? 1.55 : 1); if (e.x > nose) sp *= this.mul.slow; if (aura.length && !e.E.aura && aura.some(a => Math.abs(a.x - e.x) < 260)) sp *= 1.35;
      const px = clamp(e.x, v.x - v.hw, nose), dx = px - e.x, dy = v.y + (e.id % 5 - 2) * 7 - e.y, dist = Math.hypot(dx, dy * 1.2); e.contact = 0;
      if (e.E.ranged && dist < e.E.ranged + (e.id * 5 % 11 - 5) * 20 && e.x > nose) { e.x -= sc * depth(e.y) * .2; e.at -= stun ? 0 : dt; if (e.at <= 0) { e.at = 2.6; this.lob.push({ sx:e.x - 12, sy:e.y - 90 * this.k, x:v.x + (this.rnd() - .5) * 150, y:v.y, t:0, T:1.1, d:e.dmg, r:56, foe:1 }); this.emit('spit', { x:e.x, y:e.y }); } continue; }
      if (dist < 28) { e.contact = 1; e.dir = dx > 0 || e.x < v.x ? 1 : -1; if (e.x > v.x && e.x < nose - 6) e.x -= sc * .5; e.at -= stun ? 0 : dt; if (this.mul.thorn) this.thornT = (this.thornT || 0); if (e.at <= 0) { if (e.E.boom) { this.hurt(e.dmg, 'boom'); e.hp = 0; this.emit('kill', { x:e.x, y:e.y, h:e.h, spr:e.spr, dir:e.dir }); this.blast(e.x, e.y, 120 * this.k, e.mhp * .5, 'boom'); continue; } e.at = 1; this.hurt(e.dmg, 'bite'); this.emit('bite', { x:e.x, y:e.y }); if (this.mul.thorn) this.hit(e, st.ram * .5 * this.mul.thorn, 'thorn'); } }
      else { const f = sp * dt / (dist || 1); e.x += dx * f; e.y += dy * f * 1.1; e.x -= sc * depth(e.y) * (e.dir < 0 ? 1 : .34); if (Math.abs(dx) > 4) e.dir = dx > 0 ? 1 : -1; }
      if (v.nitro > 0 && e.x > v.x - 40 && e.x < nose + 60 && Math.abs(e.y - v.y) < 60) { if (!e.ram || this.t - e.ram > .4) { e.ram = this.t; this.hit(e, st.ram * 2.6, 'ram'); e.kb = 150 / Math.sqrt(e.E.w || .5); this.emit('ram', { x:e.x, y:e.y }); } }
    }
    /* 서로 밀어내기 */
    const A = this.en; for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) { const a = A[i], b = A[j], dy = b.y - a.y, dx = b.x - a.x; if (dy < 13 && dy > -13 && dx < 28 && dx > -28) { const s = dy >= 0 ? 1 : -1; a.y -= s * 22 * dt; b.y += s * 22 * dt; const q = dx >= 0 ? 1 : -1; a.x -= q * 16 * dt; b.x += q * 16 * dt; } }
    for (const e of A) e.y = clamp(e.y, TOP, BOT);
    this.en = A.filter(e => e.hp > 0 && e.x > -260);
    this.shots(dt);
  }
  /* 무기, 탄, 떨어지는 것, 바닥 표식 */
  shots(dt) {
    const v = this.van;
    for (const w of this.weps) this.fire(w, dt);
    for (const p of this.pr) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.boss) { if (!p.bd && p.x > this.boss.x - 90) { p.bd = 1; p.life = 0; this.hitBoss(p.d * 2.6, p.x, p.y, 'saw'); } continue; } for (const e of this.en) if (e.hp > 0 && !p.hit.has(e.id) && Math.abs(e.x - p.x) < 40 * this.k && Math.abs(e.y - p.y) < 36 * this.k) { p.hit.add(e.id); this.hit(e, p.d, 'saw'); if (--p.n <= 0) { p.life = 0; break; } } }
    this.pr = this.pr.filter(p => p.life > 0);
    for (const l of this.lob) { l.t += dt; if (l.t >= l.T) { l.dead = 1; if (l.foe) { this.emit('blast', { x:l.x, y:l.y, r:l.r, src:'acid' }); if (Math.abs(l.y - v.y) < 34 && Math.abs(l.x - v.x) < v.hw + 20) this.hurt(l.d, 'acid'); } else if (l.boss) { this.emit('blast', { x:l.x, y:l.y, r:l.r, src:'mortar' }); this.hitBoss(l.d * 1.5, l.x, l.y, 'mortar'); } else this.blast(l.x, l.y, l.r, l.d, 'mortar'); } }
    this.lob = this.lob.filter(l => !l.dead);
    for (const z of this.zone) { z.t -= dt; if (z.t <= 0) { z.dead = 1; this.emit('slam', z); if (z.type === 'lane' ? Math.abs(v.y - z.y) < z.r + 2 : Math.abs(v.y - z.y) < z.r * .5 + 8 && Math.abs(v.x - z.x) < z.r * .8 + v.hw * .6) this.hurt(z.dmg, 'slam'); } }
    this.zone = this.zone.filter(z => !z.dead);
  }
}
Object.assign(G, { Battle, depth, clamp, TOP, BOT });
})(typeof window !== 'undefined' ? window.G : globalThis.G);
