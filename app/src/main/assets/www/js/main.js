(function (G) {
'use strict';
const R = G.R, U = G.U, M = G.M, V = G.V, cv = document.getElementById('cv'); let last = 0, acc = 0, hudT = 0;
const fit = () => { document.documentElement.style.fontSize = innerHeight / 36 + 'px'; if (R.gl) { R.resize(); if (G.b) G.b.W = R.W; } };
G.start = async o => {
  await U.fade(async () => { G.b = null; const id = G.CITIES[o.ci].id, W = o.kind === 'world', L = o.kind === 'boss' ? [1, 2, 3].map(i => `boss_${id}_${i}`) : W ? [] : ['pano_' + id]; R.free(['ground_' + id, ...L]); await Promise.all([R.load('ground_' + id, true), W ? R.sheet(id) : 0, ...L.map(k => R.load(k, k[0] === 'p'))]);
    const st = M.stats(M.s), wr = M.s.wr || (M.s.wr = {}); let b; if (W) { R.mask(G.cityMap(o.ci)); b = new G.World({ ci:o.ci, st, W:R.W, run:wr[o.ci] }); U.pend = b.pend = b.offer && wr[o.ci].pend || ''; } else { b = new G.Battle({ ...o, st, W:R.W, hard:0 }); if (o.run) b.carry(o.run); } b.o = o; V.reset(); if (b.boss) b.boss.x = V.bossX(o.ci, 0); G.b = b; if (W) G.saveRun(); U.hud(b); G.A.music(o.kind === 'boss' ? 'boss' : W ? 'map' : 'battle', o.ci); });
};
/* 달리던 자리와 강화를 기억한다 */
G.saveRun = () => { const b = G.b; if (b && b.world && !b.over) { const w = M.s.wr[b.ci] = b.save(); if (b.offer && b.pend) w.pend = b.pend; M.save(); } };
/* 자동 강화 : 가장 싼 것부터 */
let auT = 0, hotT = 0, mus = '';
function helper(b, dt) {
  if ((auT += dt) > .5) { auT = 0; if (M.s.set.auto && !b.offer && !b.pause && !b.over) { let k = -1, c = 1e9; b.weps.forEach((w, i) => { const q = b.upCost(w); if (q && q < c) { c = q; k = i; } }); if (k >= 0 && b.bolt >= c) b.upgrade(k); } }
  if (b.world) { hotT = b.hot ? 3 : hotT - dt; const m = hotT > 0 ? 'battle' : 'map'; if (b !== helper.b || m !== mus) { helper.b = b; mus = m; G.A.music(m, b.ci); } }
}
/* 느린 기기 : 3초 평균이 42프레임에 못 미치면 해상도를 한 단계 낮춘다 */
let sN = 0, sT = 0;
function slowdown(dt) { if (document.hidden || dt <= 0 || !G.b || U.mode !== 'battle') { sN = sT = 0; return; } sN++; sT += dt; if (sT < 3) return; if (sN / sT < 42 && (R.lv || 0) < 2) { R.lv = (R.lv || 0) + 1; R.resize(); } sN = sT = 0; }
function frame(t) {
  requestAnimationFrame(frame); const dt = Math.min(.05, (t - last) / 1000 || 0); last = t; if (!R.ok || !R.atlasT) return; slowdown(dt); const b = G.b;
  if (b && U.mode === 'battle') { acc += dt * V.slow(); let k = 0; while (acc >= 1 / 60 && k++ < 4) { b.step(1 / 60); acc -= 1 / 60; } if (acc > .1) acc = 0; V.events(b, U); if (G.b !== b) return; helper(b, dt); V.draw(b, dt); if ((hudT += dt) > .07) { hudT = 0; U.tick(b); } }
}
/* 입력 : 화면 어디든 누른 채 위아래로 끌면 차가 그만큼 움직인다. 짧게 누르면 그 자리의 적이나 약점을 노린다. 끄는 동안 다른 손가락(p2)으로도 노릴 수 있다 */
let pd = null, p2 = null; const pt = e => [e.clientX / innerWidth * R.W, e.clientY / innerHeight * 720], live = () => G.b && U.mode === 'battle' && !G.b.over;
const begin = (e, w) => { G.A.init(); if (!live()) return; const [x, y] = pt(e); if (pd) { p2 = { x, y, id:e.pointerId, t:performance.now() }; return; } pd = { x, y, l0:G.b.laneY(), mv:0, id:e.pointerId, w, t:performance.now() }; try { cv.setPointerCapture(e.pointerId); } catch (_) {} };
cv.addEventListener('pointerdown', e => begin(e));
/* 단추 위에서 끌어도 운전이 된다 : 끌지 않고 떼면 그 단추가 눌린다. 이미 끌고 있으면 다른 손가락은 바로 눌린다 */
const press = a => { const [k, ...q] = a.split('|'); U.act1(k, ...q); };
document.getElementById('hud').addEventListener('pointerdown', e => { const t = e.target.closest('[data-a]'); if (!t || t.disabled) return; e.preventDefault(); G.A.init(); if (pd || !live()) press(t.dataset.a); else begin(e, t.dataset.a); });
cv.addEventListener('pointermove', e => { if (!pd || pd.id !== e.pointerId) return; if (!live()) { pd = null; return; } const [, y] = pt(e), d = y - pd.y; if (!pd.mv && Math.abs(d) < 14) return; pd.mv = 1; const b = G.b, t = pd.l0 + d * 1.1; b.lane(t); const q = b.laneY(); if (q !== t) { pd.y = y; pd.l0 = q; } });
const poke = (p, second) => { const b = G.b, c = b.world ? b.cam : { x:0, y:0 }; if (live() && !b.pause && !b.offer && performance.now() - p.t < 280) b.tap(p.x + c.x, p.y + c.y, second); };
cv.addEventListener('pointerup', e => { if (p2 && p2.id === e.pointerId) { const [x, y] = pt(e); if (Math.hypot(x - p2.x, y - p2.y) < 32) poke(p2, 1); p2 = null; return; } if (!pd || pd.id !== e.pointerId) return; if (!pd.mv) { if (pd.w !== undefined) { const a = pd.w; pd = null; press(a); return; } poke(pd); } pd = null; }); cv.addEventListener('pointercancel', e => { if (p2 && p2.id === e.pointerId) p2 = null; if (pd && pd.id === e.pointerId) pd = null; });
const held = new Set(), DK = { arrowup:'u', w:'u', arrowdown:'d', s:'d' }, drive = () => { if (G.b) G.b.inp = { x:0, y:held.has('d') - held.has('u') }; };
addEventListener('keydown', e => { const b = G.b; if (!b || U.mode !== 'battle') return; const k = e.key.toLowerCase(); if (DK[k]) { held.add(DK[k]); drive(); } else if (k >= '1' && k <= '6') b.upgrade(k - 1); else if ('zxc'.includes(k)) b.skill('zxc'.indexOf(k)); else if (k === 'm') U.fmap(); else if (k === 'e') { const q = document.querySelector('#hud .near:not([hidden])'); if (q) q.click(); } else if (k === 'escape') document.querySelector('.ps').click(); });
addEventListener('keyup', e => { const k = DK[e.key.toLowerCase()]; if (k) { held.delete(k); drive(); } }); addEventListener('blur', () => { held.clear(); pd = p2 = null; });
document.addEventListener('contextmenu', e => e.preventDefault());
/* 뒤로 가기 (안드로이드) : true면 앱이 처리 */
let bk = -9e9; G.onBack = () => { const st = document.querySelector('.story'); if (st) { if (performance.now() - bk < 2000) { U.toast(''); st.querySelector('.skip').click(); } else { bk = performance.now(); U.toast('한 번 더 누르면 이야기를 건너뛴다'); } return true; } const c = document.querySelector('#pop [data-a="close"],#pop [data-a="resume"],#pop [data-a="pause"],#pop [data-a="updx"],#pop [data-a="updc"]'); if (c) { c.click(); return true; } const w = document.querySelector('#pop [data-a="again"],#pop [data-a="world"],#pop [data-a="tomap"],#pop [data-a^="conq"],#pop [data-a="set"]'); if (w) { w.click(); return true; } if (document.querySelector('#pop .dim')) { if (G.b && G.b.offer) U.toast('카드 한 장을 고른다'); return true; } if (U.mode === 'battle') { document.querySelector('.ps').click(); return true; } const m = document.querySelector('#scr [data-a="back"],#scr [data-a="world"],#scr [data-a="title"]'); if (m) { m.click(); return true; } return false; };
G.onPause = () => { G.A.pause(); G.saveRun(); M.save(); if (G.b && !G.b.over && !G.b.offer && !G.b.pause) document.querySelector('.ps').click(); }; G.onResume = () => G.A.resume();
document.addEventListener('visibilitychange', () => document.hidden ? G.onPause() : G.onResume()); addEventListener('resize', fit);
(async () => { M.load(); fit(); if (!R.init(cv)) { document.getElementById('scr').innerHTML = '<div class="dim"><div class="box panel"><h2>실행할 수 없습니다</h2><p>이 기기는 WebGL2를 지원하지 않습니다. Android System WebView를 업데이트해 주세요.</p></div></div>'; return; } fit(); try { await document.fonts.load('700 20px NotoG'); } catch (e) {} await R.loadAtlas(); U.title(); U.checkUpdate(); requestAnimationFrame(frame); })().catch(e => { document.getElementById('scr').innerHTML = '<div class="dim"><div class="box panel"><h2>불러오지 못했습니다</h2><p></p></div></div>'; document.querySelector('.box p').textContent = e.message; });
})(window.G);
