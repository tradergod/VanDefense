/* 봇이 캠페인을 처음부터 끝까지 플레이해 난이도를 잰다.  node tools/balance.js [skill 0..1] [runs] [need] */
const J = '../app/src/main/assets/www/js/'; for (const f of ['data', 'meta', 'battle', 'world']) require(J + f + '.js');
const M = G.M, skill = +(process.argv[2] || .6), runs = +(process.argv[3] || 1), DT = 1 / 30;
const card = b => { const pr = ['dmg', 'rate', 'arm', 'crit', 'cd', 'heal', 'leech', 'boom']; b.take(b.offer.slice().sort((x, y) => (pr.indexOf(x) + 1 || 50) - (pr.indexOf(y) + 1 || 50))[Math.random() < skill ? 0 : 1]); };
const common = b => { const w = b.weps.map((w, i) => [b.upCost(w), i]).filter(x => x[0]).sort((a, c) => a[0] - c[0])[0]; if (w) b.upgrade(w[1]); const near = b.en.filter(e => Math.hypot(e.x - b.van.x, e.y - b.van.y) < 330).length; if (near > 6 || (b.boss && b.boss.charge)) b.skill(0); if (b.en.filter(e => e.contact).length > 2) b.skill(1); if (b.van.hp < b.van.mhp * .5) b.skill(2); };
function boss(s, ci, run) { const b = new G.Battle({ ci, kind:'boss', col:5, st:M.stats(s), W:1500 }).carry(run); let think = 0; b.p0 = b.power();
  while (!b.over && b.t < 420) { b.step(DT); b.ev.length = 0; if (b.offer) card(b); if ((think += DT) > 1.1 - skill * .8) { think = 0; common(b); if (Math.random() < skill) { if (b.boss.weak) b.tap(b.boss.weak.x, b.boss.weak.y); const bad = y => b.zone.some(z => Math.abs(z.y - y) < 45); if (bad(b.van.ty)) { const g = [498, 548, 598].filter(y => !bad(y)); if (g.length) b.lane(g.sort((p, q) => Math.abs(p - b.van.y) - Math.abs(q - b.van.y))[0]); } } } } return b; }
const S = G.simSpend = s => {
  for (const t in G.MODT) { const m = s.mods.filter(m => m.t === t).sort((a, b) => M.modScore(b) - M.modScore(a))[0]; if (m) s.eq[t] = m.id; } const eq = Object.values(s.eq); s.mods.slice().forEach(m => { if (!eq.includes(m.id)) M.scrapMod(s, m.id); });
  for (let g = 0; g < 400; g++) { const W = Object.keys(s.w).filter(k => s.slots.slice(0, M.slotMax(s)).includes(k)), c = [...W.map(k => [M.wCost(s.w[k]), () => M.upW(s, k), s.w[k] - 1.5]), ...Object.keys(s.gear).map(k => [M.gCost(s.gear[k]), () => M.upG(s, k), s.gear[k] + (k === 'plate' ? -1 : k === 'medic' ? 0 : 1)])].sort((a, b) => a[2] - b[2]); if (!c.some(x => M.can(s, x[0]) && x[1]())) break; } };
/* 한 도시 : 차는 알아서 달린다. 봇은 위아래로 피하고 상자를 줍는다 */
function city(s, ci, log) {
  let run = null, t = 0, dead = 0, kills = 0;
  for (let life = 0; life < 14; life++) {
    S(s); let b = new G.World({ ci, st:M.stats(s), W:1500, run }), think = 0, lost = 0, end = 0;
    while (b.t < 900 && !end) {
      b.step(DT); for (const e of b.ev) { if (e.k === 'hurt') log.dmg[e.why] = (log.dmg[e.why] || 0) + e.v / b.van.mhp; if (e.k === 'poi') { const p = e.p, n = b.poi.filter(q => q.k === p.k && q.done).length; M.grant(s, M.reward(s, ci, p.k === 'elite' ? 'elite' : 'battle', n, 0, b.st.scrap)); if (ci === 0 && !s.w.shot) { s.w.shot = 1; s.slots[1] = 'shot'; } if (p.k === 'nest') log.pw.push(b.power()); } if (e.k === 'camp') { e.p.done = 1; b.mul.dmg += .15; } if (e.k === 'scav') { e.p.done = 1; s.scrap += Math.round(45 * Math.pow(1.78, ci)); } if (e.k === 'gate') end = 1; } b.ev.length = 0;
      if (b.over) { lost = 1; break; } if (b.offer) card(b); if (end) break;
      if ((think += DT) < 1.1 - skill * .8) continue; think = 0; common(b); const v = b.van, c = b.map.py(v.x);
      if (Math.random() < skill) { const W = b.items.filter(q => !q.got && q.x > v.x && q.x < v.x + 420).map(q => ({ k:q.k, o:q.y - b.map.py(q.x) })), cost = o => { let q = Math.abs(o - b.off) * .01; for (const z of b.zone) if (Math.abs(z.x - v.x) < 160 && Math.abs(z.y - c - o) < 52) q += 9; for (const w of W) if (Math.abs(w.o - o) < 46) q += w.k === 'crate' ? -2 : 5; return q; }; b.lane([-105, -55, 0, 55, 105].sort((p, q) => cost(p) - cost(q))[0]); }
      /* 장비를 살 돈이 모이면 정비소에 다녀온다 */
      if (!b.hot && M.can(s, M.wCost(s.w.gun)) && s.w.gun < M.cap(s)) { run = b.save(); S(s); t += b.t; b = new G.World({ ci, st:M.stats(s), W:1500, run }); }
    }
    t += b.t; run = b.save(); kills = b.kills; if (!lost) { if (!end) { log.stuck++; log.at = Math.round(b.van.x); } break; } dead++; run.x = 0; run.hp = .8;
  }
  log.t = t; log.dead = dead; log.kills = kills; log.tiers = run.tiers; log.bolt = run.bolt; let bt = 0, bl = 0, b; for (let a = 0; a < 12; a++) { S(s); b = boss(s, ci, { ...run, hp:1 }); bt += b.t; if (!a) log.bp = b.p0; if (b.over === 'win') break; bl++; s.scrap += M.reward(s, ci, 'boss', 5, 0, 1).scrap * .3; } log.bt = bt / (bl + 1); log.bl = bl; log.bhp = b.van.hp / b.van.mhp;
  M.grant(s, M.reward(s, ci, 'boss', 5, 0, 1)); s.best++; const w = G.CITIES[ci].reward; if (w) { s.w[w] = Math.max(1, Math.round(Math.max(...Object.values(s.w)) * .8)); const e = M.slotMax(s) - 1; if (!s.slots[e]) s.slots[e] = w; else s.slots[ci % 2] = w; } return log;
}
for (let r = 0; r < runs; r++) { const s = M.fresh(); let T = 0; const N = []; for (let ci = 0; ci < 7; ci++) { const pw0 = Math.round(M.power(s)), L = city(s, ci, { dmg:{}, pw:[], stuck:0 }); T += L.t + L.bt; N.push([pw0, ...[0, 1, 2, 3].map(i => L.pw[Math.min(i, L.pw.length - 1)]), L.bp]); const sum = Object.values(L.dmg).reduce((a, b) => a + b, 0) || 1; console.log(G.CITIES[ci].id.padEnd(8), '맵', (L.t / 60).toFixed(1) + '분', '쓰러짐', L.dead, '처치', L.kills, '단계', L.tiers.join(''), '볼트', L.bolt, '| 보스', L.bt.toFixed(0) + '초', '패', L.bl, '남은', (L.bhp * 100).toFixed(0) + '%', '| 전투력', pw0, '→', L.bp, L.stuck ? '멈춤!' + L.at : '', Object.entries(L.dmg).map(([k, v]) => k + (v / sum * 100).toFixed(0)).join(' ')); } console.log('합계', (T / 60).toFixed(0) + '분', JSON.stringify(s.w)); if (process.argv[4]) console.log(JSON.stringify(N)); }
