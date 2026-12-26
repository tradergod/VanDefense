(function (G) {
'use strict';
const R = G.R, U = G.U, M = G.M, V = G.V, cv = document.getElementById('cv'); let last = 0, acc = 0, hudT = 0;
const fit = () => { document.documentElement.style.fontSize = innerHeight / 36 + 'px'; if (R.gl) R.resize(); };
G.preload = async ci => { const id = G.CITIES[ci].id, L = ['pano_' + id, 'ground_' + id]; await Promise.all(L.map(k => R.load(k, true))); };
G.start = async o => {
  await U.fade(async () => { G.b = null; const id = G.CITIES[o.ci].id, L = o.kind === 'boss' ? [1, 2, 3].map(i => `boss_${id}_${i}`) : ['pano_' + id]; R.free(['ground_' + id, ...L]); await Promise.all([R.load('ground_' + id, true), ...L.map(k => R.load(k, k[0] === 'p'))]);
    const b = new G.Battle({ ...o, st:M.stats(M.s), W:R.W, hard:0 }); b.o = o; V.reset(); if (b.boss) b.boss.x = V.bossX(o.ci, 0); G.b = b; U.hud(b); G.A.music(o.kind === 'boss' ? 'boss' : 'battle', o.ci); });
};
/* 느린 기기 : 3초 평균이 42프레임에 못 미치면 해상도를 한 단계 낮춘다 */
let sN = 0, sT = 0;
function slowdown(dt) { if (document.hidden || dt <= 0 || !G.b || U.mode !== 'battle') { sN = sT = 0; return; } sN++; sT += dt; if (sT < 3) return; if (sN / sT < 42 && (R.lv || 0) < 2) { R.lv = (R.lv || 0) + 1; R.resize(); } sN = sT = 0; }
function frame(t) {
  requestAnimationFrame(frame); const dt = Math.min(.05, (t - last) / 1000 || 0); last = t; if (!R.ok || !R.atlasT) return; slowdown(dt); const b = G.b;
  if (b && U.mode === 'battle') { acc += dt * V.slow(); let k = 0; while (acc >= 1 / 60 && k++ < 4) { b.step(1 / 60); acc -= 1 / 60; } if (acc > .1) acc = 0; V.events(b, U); if (G.b !== b) return; V.draw(b, dt); if ((hudT += dt) > .07) { hudT = 0; U.tick(b); } }
}
/* 입력 */
let pd = null; const pt = e => [e.clientX / innerWidth * R.W, e.clientY / innerHeight * 720];
cv.addEventListener('pointerdown', e => { G.A.init(); const b = G.b; if (!b || U.mode !== 'battle') return; const [x, y] = pt(e); pd = { x, y, y0:b.van.ty, mv:0, id:e.pointerId }; try { cv.setPointerCapture(e.pointerId); } catch (_) {} });
cv.addEventListener('pointermove', e => { if (!pd || !G.b || pd.id !== e.pointerId) return; const [, y] = pt(e), d = y - pd.y; if (Math.abs(d) > 14) pd.mv = 1; if (pd.mv) G.b.lane(pd.y0 + d * 1.1); });
cv.addEventListener('pointerup', e => { if (pd && !pd.mv && G.b) G.b.tap(pd.x, pd.y); pd = null; }); cv.addEventListener('pointercancel', () => pd = null);
addEventListener('keydown', e => { const b = G.b; if (!b || U.mode !== 'battle') return; const k = e.key.toLowerCase(); if (k === 'arrowup' || k === 'w') b.move(-50); else if (k === 'arrowdown' || k === 's') b.move(50); else if (k >= '1' && k <= '6') b.upgrade(k - 1); else if ('zxc'.includes(k)) b.skill('zxc'.indexOf(k)); else if (k === 'escape') document.querySelector('.ps').click(); });
document.addEventListener('contextmenu', e => e.preventDefault());
/* 뒤로 가기 (안드로이드) : true면 앱이 처리 */
G.onBack = () => { const st = document.querySelector('.story'); if (st) { st.querySelector('.skip').click(); return true; } const c = document.querySelector('#pop [data-a="close"],#pop [data-a="resume"],#pop [data-a="pause"],#pop [data-a="updx"],#pop [data-a="updc"]'); if (c) { c.click(); return true; } if (document.querySelector('#pop .dim')) return true; if (U.mode === 'battle') { document.querySelector('.ps').click(); return true; } const m = document.querySelector('#scr [data-a="back"],#scr [data-a="world"],#scr [data-a="title"]'); if (m) { m.click(); return true; } return false; };
G.onPause = () => { G.A.pause(); M.save(); if (G.b && !G.b.over && !G.b.offer && !G.b.pause) document.querySelector('.ps').click(); }; G.onResume = () => G.A.resume();
document.addEventListener('visibilitychange', () => document.hidden ? G.onPause() : G.onResume()); addEventListener('resize', fit);
(async () => { M.load(); fit(); if (!R.init(cv)) { document.getElementById('scr').innerHTML = '<div class="dim"><div class="box panel"><h2>실행할 수 없습니다</h2><p>이 기기는 WebGL2를 지원하지 않습니다. Android System WebView를 업데이트해 주세요.</p></div></div>'; return; } fit(); try { await document.fonts.load('700 20px NotoG'); } catch (e) {} await R.loadAtlas(); U.title(); U.checkUpdate(); requestAnimationFrame(frame); })().catch(e => { document.getElementById('scr').innerHTML = '<div class="dim"><div class="box panel"><h2>불러오지 못했습니다</h2><p></p></div></div>'; document.querySelector('.box p').textContent = e.message; });
})(window.G);
