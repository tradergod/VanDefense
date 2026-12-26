/* 봇이 캠페인을 처음부터 끝까지 플레이해 난이도를 잰다.  node balance.js [skill 0..1] [runs] */
const J = '../app/src/main/assets/www/js/'; for (const f of ['data', 'meta', 'battle']) require(J + f + '.js');
const M = G.M, skill = +(process.argv[2] || .6), runs = +(process.argv[3] || 3), DT = 1 / 30;
function fight(s, ci, k, col) {
  const b = new G.Battle({ ci, kind: k, col, st: M.stats(s), W: 1500 }); s.buff = null; let think = 0;
  while (!b.over && b.t < 420) {
    b.step(DT); b.ev.length = 0;
    if (b.offer) { const pr = ['dmg', 'rate', 'arm', 'crit', 'cd', 'heal', 'leech', 'boom']; b.take(b.offer.slice().sort((x, y) => (pr.indexOf(x) + 1 || 50) - (pr.indexOf(y) + 1 || 50))[Math.random() < skill ? 0 : 1]); }
    if ((think += DT) > 1.1 - skill * .8) { think = 0;
      const w = b.weps.map((w, i) => [b.upCost(w), i]).filter(x => x[0]).sort((a, c) => a[0] - c[0])[0]; if (w) b.upgrade(w[1]);
      const near = b.en.filter(e => Math.abs(e.x - b.van.x) < 420).length;
      if (near > 6 || (b.boss && b.boss.charge)) b.skill(0); if (b.en.filter(e => e.contact).length > 2) b.skill(1); if (b.van.hp < b.van.mhp * .5) b.skill(2);
      if (Math.random() < skill) { if (b.boss && b.boss.weak) b.tap(b.boss.weak.x, b.boss.weak.y); const L = [498, 548, 598], bad = y => b.zone.some(z => Math.abs(z.y - y) < 45) || b.obs.some(o => o.k === 'wreck' && o.x > b.van.x && o.x < b.van.x + 700 && Math.abs(o.y - y) < 32); if (bad(b.van.ty)) { const g = L.filter(y => !bad(y)); if (g.length) b.lane(g.sort((p, q) => Math.abs(p - b.van.y) - Math.abs(q - b.van.y))[0]); } }
    }
  }
  return b;
}
function spend(s) {
  for (const t in G.MODT) { const m = s.mods.filter(m => m.t === t).sort((a, b) => M.modScore(b) - M.modScore(a))[0]; if (m) s.eq[t] = m.id; } const eq = Object.values(s.eq); s.mods.slice().forEach(m => { if (!eq.includes(m.id)) M.scrapMod(s, m.id); });
  for (let g = 0; g < 400; g++) { const W = Object.keys(s.w).filter(k => s.slots.slice(0, M.slotMax(s)).includes(k)), c = [...W.map(k => [M.wCost(s.w[k]), () => M.upW(s, k), s.w[k] - 1.5]), ...Object.keys(s.gear).map(k => [M.gCost(s.gear[k]), () => M.upG(s, k), s.gear[k] + (k === 'plate' ? -1 : k === 'medic' ? 0 : 1)])].sort((a, b) => a[2] - b[2]); if (!c.some(x => M.can(s, x[0]) && x[1]())) break; }
}
const PATH = [['battle', 0], ['battle', 1], ['elite', 2], ['battle', 3], ['elite', 4], ['boss', 5]], out = {};
for (let r = 0; r < runs; r++) { const s = M.fresh();
  for (let ci = 0; ci < 7; ci++) for (const [k, col] of PATH) { const key = G.CITIES[ci].id + ' ' + col + k, o = out[key] = out[key] || { t: 0, hp: 0, loss: 0, n: 0, pw: 0, kills: 0, to: 0 };
    for (let a = 0; a < 12; a++) { spend(s); o.pw += M.power(s); const b = fight(s, ci, k, col); o.n++; o.t += b.t; o.kills += b.kills; if (b.over === 'win') { o.hp += b.van.hp / b.van.mhp; M.grant(s, M.reward(s, ci, k, col, 0, b.st.scrap)); break; } o.loss++; if (!b.over) o.to++; s.scrap += M.reward(s, ci, k, col, 0, 1).scrap * .3; }
    if (k === 'battle' && ci === 0 && !s.w.shot) { s.w.shot = 1; s.slots[1] = 'shot'; } if (col === 3) { s.scrap += 60 * Math.pow(1.78, ci); }
    if (k === 'boss') { s.best++; const w = G.CITIES[ci].reward; if (w) { s.w[w] = Math.max(1, Math.round(Math.max(...Object.values(s.w)) * .8)); const e = M.slotMax(s) - 1; if (!s.slots[e]) s.slots[e] = w; else s.slots[ci % 2] = w; } } }
  out.end = out.end || []; out.end.push(JSON.stringify(s.w) + JSON.stringify(s.gear)); }
let tot = 0; for (const k in out) if (k !== 'end') { const o = out[k]; tot += o.t; console.log(k.padEnd(17), 't', (o.t / o.n).toFixed(0).padStart(4), 'hp', (o.hp / runs * 100).toFixed(0).padStart(4) + '%', 'loss/run', (o.loss / runs).toFixed(1), 'timeout', o.to, 'kills', (o.kills / o.n).toFixed(0), 'power', (o.pw / o.n).toFixed(0)); }
console.log('총 전투 시간(분/회)', (tot / runs / 60).toFixed(0)); console.log(out.end[0]);
if (process.argv[4]) { const N = {}; for (const k in out) if (k !== 'end') { const [c, q] = k.split(' '); (N[c] = N[c] || [])[+q[0]] = Math.round(out[k].pw / out[k].n); } console.log(JSON.stringify(Object.values(N))); }
