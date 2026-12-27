/* 영구 성장, 저장, 전리품 계산 (화면과 무관) */
(function (G) {
'use strict';
const KEY = G.SAVE || 'lastcamper.save.v1'; /* 3D 화면은 기록을 따로 쓴다 */
const M = G.M = {};
M.fresh = () => ({
  v:1, scrap:60, part:0, cores:0, city:0, best:0, done:{}, at:{}, w:{ gun:1 }, slots:['gun','gun'], gear:{ plate:1, ram:1, engine:1, wheel:1, medic:1, radar:1 },
  mods:[], eq:{ barrel:null, loader:null, power:null, charm:null }, mid:1, seen:{}, tapes:[], buff:null, endless:0, kills:0, runs:0, hard:0, clears:0, supply:0,
  wr:{}, set:{ bgm:.7, sfx:.8, vib:1, dmg:1, q:1, auto:1, calm:0 },
});
M.load = () => { try { const j = JSON.parse(localStorage.getItem(KEY)); if (j && j.v === 1) { const f = M.fresh(); return M.s = Object.assign(f, j, { set:Object.assign(f.set, j.set), gear:Object.assign(f.gear, j.gear), eq:Object.assign(f.eq, j.eq) }); } } catch (e) {} return M.s = M.fresh(); };
M.save = () => { try { localStorage.setItem(KEY, JSON.stringify(M.s)); } catch (e) {} };
M.reset = () => { const set = M.s && M.s.set; M.s = M.fresh(); if (set) M.s.set = set; M.save(); };
M.slotMax = s => 2 + (s.best >= 1) + (s.best >= 3) + (s.best >= 5) + (s.best >= 6);
M.cap = s => 8 + 4 * s.best + (s.clears ? 20 * s.clears : 0);
M.vanTier = s => s.best >= 5 ? 3 : s.best >= 2 ? 2 : 1;
M.wCost = l => ({ scrap: Math.round(28 * Math.pow(1.185, l - 1)), part: l % 4 === 0 ? 1 + (l >> 3) : 0 });
M.gCost = l => ({ scrap: Math.round(24 * Math.pow(1.18, l - 1)), part: l % 5 === 0 ? 1 + (l >> 3) : 0 });
M.can = (s, c) => s.scrap >= c.scrap && s.part >= (c.part || 0);
M.upW = (s, id) => { const l = s.w[id], c = M.wCost(l); if (!l || l >= M.cap(s) || !M.can(s, c)) return false; s.scrap -= c.scrap; s.part -= c.part; s.w[id]++; return true; };
M.upG = (s, id) => { const l = s.gear[id], c = M.gCost(l); if (l >= M.cap(s) || !M.can(s, c)) return false; s.scrap -= c.scrap; s.part -= c.part; s.gear[id]++; return true; };
/* 모듈 */
M.rollMod = (s, ci, luck, rnd) => {
  rnd = rnd || Math.random; const r = rnd() / (1 + luck), t = Object.keys(G.MODT)[rnd() * 4 | 0];
  const rar = r < .035 ? 3 : r < .16 ? 2 : r < .48 ? 1 : 0, R = G.RAR[rar], pool = G.MODA[t].slice(), a = [];
  for (let i = 0; i < R.a && pool.length; i++) { const k = pool.splice(rnd() * pool.length | 0, 1)[0], A = G.AFFIX[k]; a.push([k, Math.max(1, Math.round(A.v * R.m * (1 + ci * .28) * (.8 + rnd() * .4)))]); }
  return { id: s.mid++, t, r: rar, c: ci, a };
};
M.modName = m => m.r === 3 ? G.LEGEND[m.t] : G.RAR[m.r].n + ' ' + G.MODT[m.t];
M.modScore = m => m.a.reduce((q, [k, v]) => q + v / G.AFFIX[k].v * (k === 'scrap' ? .6 : k === 'bolt' ? .6 : 1), 0);
M.modVal = m => Math.round([8, 20, 55, 150][m.r] * (1 + m.c * .8));
M.addMod = (s, m) => { m.n = 1; s.mods.push(m); if (s.mods.length > 40) { const eq = Object.values(s.eq); const l = s.mods.filter(x => !eq.includes(x.id)).sort((a, b) => M.modScore(a) - M.modScore(b))[0]; if (l) M.scrapMod(s, l.id); } };
M.scrapMod = (s, id) => { const i = s.mods.findIndex(m => m.id === id); if (i < 0 || Object.values(s.eq).includes(id)) return 0; const v = M.modVal(s.mods[i]); s.mods.splice(i, 1); s.scrap += v; return v; };
M.eqMods = s => Object.values(s.eq).map(id => s.mods.find(m => m.id === id)).filter(Boolean);
/* 전투에 넘길 능력치 */
M.stats = s => {
  const a = {}; for (const k in G.AFFIX) a[k] = 0;
  M.eqMods(s).forEach(m => m.a.forEach(([k, v]) => a[k] += v));
  const g = s.gear, L = G.GEAR;
  const st = {
    hp: 260 * Math.pow(L.plate.per, g.plate - 1) * (1 + a.hp / 100), ram: 60 * Math.pow(L.ram.per, g.ram - 1),
    cd: 1 + L.engine.add * (g.engine - 1) + a.cd / 100, arm: Math.min(.6, L.wheel.add * (g.wheel - 1) + a.arm / 100),
    regen: 1.3 * Math.pow(L.medic.per, g.medic - 1), crit: .05 + L.radar.add * (g.radar - 1) + a.crit / 100, critd: 1.8 + a.critd / 100,
    dmg: 1 + a.dmg / 100, rate: 1 + a.rate / 100, bolt: 50 + a.bolt, scrap: 1 + a.scrap / 100, boss: 1 + a.boss / 100, tier: M.vanTier(s),
    weapons: s.slots.slice(0, M.slotMax(s)).filter(Boolean).map(id => ({ id, lv: s.w[id] || 1 })),
  };
  const b = s.buff; if (b) { if (b.dmg) st.dmg *= b.dmg; if (b.hp) st.hp *= b.hp; if (b.start) st.start = b.start; if (b.bolt) st.bolt += b.bolt; }
  return st;
};
M.power = s => { const t = M.stats(s); return Math.round((t.weapons.reduce((q, w) => q + 50 * Math.pow(1.14, w.lv - 1), 0) * t.dmg * t.rate * (1 + t.crit * (t.critd - 1)) + t.hp / 5 / (1 - t.arm)) ); };
/* 강화할 수 있는 것이 있나 */
/* 정비소에 볼 것이 있나 : 새 무기, 더 좋은 모듈, 넉넉히 쌓인 고철 */
M.better = (s, m) => { if (s.mods.some(x => x.t === m.t && x.id !== m.id && M.modScore(x) > M.modScore(m))) return false; const e = s.mods.find(x => x.id === s.eq[m.t]); return !Object.values(s.eq).includes(m.id) && (!e || M.modScore(m) > M.modScore(e) * 1.02); };
M.news = s => (s.nw || []).length ? 2 : s.mods.some(m => m.n && M.better(s, m)) || s.slots.slice(0, M.slotMax(s)).some(k => k && s.w[k] < M.cap(s) && s.scrap >= 3 * M.wCost(s.w[k]).scrap && s.part >= (M.wCost(s.w[k]).part || 0)) ? 1 : 0;
M.canUp = s => Object.keys(s.w).some(k => s.slots.slice(0, M.slotMax(s)).includes(k) && s.w[k] < M.cap(s) && M.can(s, M.wCost(s.w[k]))) || Object.keys(s.gear).some(k => s.gear[k] < M.cap(s) && M.can(s, M.gCost(s.gear[k])));
M.reward = (s, ci, kind, col, repeat, scrapMul) => {
  const base = 58 * Math.pow(1.78, ci) * (1 + col * .1) * (kind === 'elite' ? 1.7 : kind === 'boss' ? 3.4 : 1) * (repeat ? .5 : 1) * scrapMul;
  const r = { scrap: Math.round(base), part: kind === 'boss' ? 3 + ci : kind === 'elite' ? 2 + (ci >> 1) : 1 + (ci >> 2), mods: [] };
  if (repeat) r.part = Math.ceil(r.part / 2);
  const n = kind === 'boss' ? 3 : kind === 'elite' ? 2 : 1; for (let i = 0; i < n; i++) r.mods.push(M.rollMod(s, ci, kind === 'boss' ? 1.6 : kind === 'elite' ? .8 : 0));
  return r;
};
M.grant = (s, r) => { s.scrap += r.scrap || 0; s.part += r.part || 0; (r.mods || []).forEach(m => M.addMod(s, m)); };
})(typeof window !== 'undefined' ? window.G : globalThis.G);
