/* 속도 재기 : 도로와 보스의 무거운 장면을 화질마다 실제로 돌려 초당 몇 장이 나오는지 재고, 알맞은 화질을 정한다 */
(function (G) {
'use strict';
const R = G.R, U = G.U, box = document.getElementById('bm'), raf = () => new Promise(r => requestAnimationFrame(r)), med = (a, q = .5) => a.length ? a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, a.length * q | 0)] : 0, f0 = v => Math.round(v), f1 = v => v.toFixed(1);
const SC = [['도로', { ci:1, kind:'world', bench:1 }], ['보스', { ci:1, kind:'boss', bench:1, col:5, run:{ hp:1, tiers:[3, 3, 3], mul:{ dmg:1.35, rate:1.15 }, cards:{}, bolt:0 } }]];
/* 마지막 둥지 바로 앞 */
function nestRun() { const P = G.cityMap(1).poi, i = P.map(p => p.k).lastIndexOf('nest'), p = P[i]; return { rv:2, hp:1, tiers:[3, 3, 3], mul:{ dmg:1.35, rate:1.15 }, cards:{}, bolt:0, x:p.gx - 420, off:0, poi:P.map((q, k) => k < i ? 1 : 0), hpr:[], it:[], ck:0, kills:0 }; }
/* 죽지도 끝나지도 않게 붙들고 망자 수를 채운다 */
function hold(b) { b.van.hp = b.van.mhp; b.pause = false; if (b.boss) b.boss.hp = b.boss.mhp * .3; else { const p = b.hold; if (p && p.e) { p.e.hp = p.e.mhp; for (let i = 0; i < 2 && b.en.length < 18; i++) { const e = b.put(b.pick(), p.x + (Math.random() - .5) * 300, p.y + (Math.random() - .5) * 220); if (e) e.agg = 1; } } } }
async function scene(i) {
  const o = { ...SC[i][1] }; if (!i) o.run = nestRun(); G.hold = 1; await G.start(o); const b = G.b; if (!b) throw Error('장면을 불러오지 못했습니다.');
  if (b.boss) { b.boss.phase = 2; b.emit('phase', { p:2 }); } for (let k = 0; k < 420; k++) { hold(b); b.step(1 / 60); if (b.world) b.ev.length = 0; if (k % 60 === 0) await raf(); } for (let k = 0; k < 150; k++) { hold(b); G.step(1 / 60); if (k % 5 === 0) await raf(); } return b;
}
/* gap : 두 장 사이의 가장 짧은 간격. 60장 제한을 풀면 얼마나 여유가 있는지 보인다 */
async function live(b, sec, gap) {
  const d = []; let on = 0; G.gap = gap; G.tap = v => { if (on) d.push(v * 1000); }; G.hold = 0; const t0 = performance.now(); while (performance.now() - t0 < sec * 1000 + 600) { await raf(); if (document.hidden) throw Error('재는 동안 화면이 가려졌습니다. 다시 재 주세요.'); hold(b); if (!on && performance.now() - t0 > 600) on = performance.now(); }
  const wall = performance.now() - on; G.tap = null; G.hold = 1; G.gap = 0; return { fps:d.length / wall * 1000, low:1000 / (med(d, .95) || 1e3), slow:d.filter(v => v > 34).length, n:d.length };
}
G.speed = async () => {
  if (G.bm) return; G.bm = 1; const nl = G.noLv, lv0 = R.lv, n = R.QL.length; G.noLv = 1; let wl = null, k = 0; const N = 2 * n + 4; try { wl = await navigator.wakeLock.request('screen'); } catch (e) {}
  const say = s => { box.querySelector('p').textContent = s; box.querySelector('i').style.width = Math.min(100, k++ / N * 100) + '%'; };
  box.hidden = false; box.className = 'run'; box.innerHTML = '<div><h2>속도를 재는 중</h2><p></p><div class="pg"><i></i></div></div>';
  try {
    const hz = []; let p = await raf(); for (let i = 0; i < 40; i++) { const t = await raf(); hz.push(t - p); p = t; } const H = 1000 / med(hz), C = [[], []], T = [0, 0], F = []; let best = 0;
    for (let i = 0; i < 2; i++) { say(SC[i][0] + ' 장면을 준비합니다.'); const b = await scene(i); for (let l = 0; l < n; l++) { R.level(l); say(SC[i][0] + ' 장면, 화질 ' + R.QL[l].n); C[i].push(await live(b, 2.6, 1000 / 120)); T[l] = R.tris; }
      /* 고른 화질로 게임과 똑같이 60장 제한을 걸고 한 번 더. 못 미치면 한 단계 낮춘다 */
      if (i) { /* 폰은 장수를 60이나 120으로만 맞추므로 60이면 충분하다 */ best = R.QL.findIndex((q, l) => C.every(c => c[l].fps >= 57 && c[l].low >= 50)); if (best < 0) best = n - 1; for (;; best++) { R.level(best); say('보스 장면, 60장 제한'); F[1] = await live(b, 4); if (F[1].fps >= 57 || best >= n - 1) break; } } }
    { const b = await scene(0); for (;; best++) { R.level(best); say('도로 장면, 60장 제한'); F[0] = await live(b, 4); if (F[0].fps >= 57 || best >= n - 1) break; } }
    R.level(best); G.keepLv(best); const lo = Math.min(F[0].fps, F[1].fps), txt = ['그래픽 칩: ' + R.gpu(), `화면: ${innerWidth}x${innerHeight} x${f1(devicePixelRatio || 1)}, ${f0(H)}Hz, HDR ${R.hdr ? '됨' : '안 됨'}`, '', '제한 없이 나오는 초당 장수(최대 120), 괄호는 느릴 때', ...R.QL.map((q, l) => `${q.n} ${q.h}: 도로 ${f0(C[0][l].fps)} (${f0(C[0][l].low)}), 보스 ${f0(C[1][l].fps)} (${f0(C[1][l].low)})`), '', `게임 속도(화질 ${R.q.n}): 도로 ${f1(F[0].fps)}장, 보스 ${f1(F[1].fps)}장`, `끊긴 장면: 도로 ${F[0].slow}/${F[0].n}, 보스 ${F[1].slow}/${F[1].n}`, '재기 방식 4'].join('\n');
    G.speedR = { C, F, best, H }; box.className = ''; box.innerHTML = '<div><h2></h2><p></p><pre></pre><div class="bb"><button data-b="cp">결과 복사</button><button data-b="x">메뉴로</button></div></div>'; box.querySelector('h2').textContent = lo >= 57 ? `화질 "${R.q.n}"으로 초당 60장이 나옵니다` : `가장 가벼운 화질에서 초당 ${f0(lo)}장입니다`; box.querySelector('p').textContent = lo >= 57 ? '이 화질로 맞춰 두었습니다. 결과를 복사하거나 화면을 찍어 보내 주세요.' : '60장에 못 미칩니다. 결과를 복사하거나 화면을 찍어 보내 주세요.'; box.querySelector('pre').textContent = txt;
  } catch (e) { console.error(e); R.level(lv0); box.className = ''; box.innerHTML = '<div><h2>속도를 재지 못했습니다</h2><p></p><div class="bb"><button data-b="x">메뉴로</button></div></div>'; box.querySelector('p').textContent = e.message; }
  G.tap = null; G.gap = 0; G.hold = 0; G.noLv = nl; G.bm = 0; R.resize(); U.title(); if (wl) wl.release().catch(() => {});
};
box.addEventListener('click', async e => { const t = e.target.closest('[data-b]'); if (!t) return; if (t.dataset.b === 'x') { box.hidden = true; return; } const q = box.querySelector('pre'); try { await navigator.clipboard.writeText(q.textContent); t.textContent = '복사했습니다'; } catch (_) { const s = getSelection(), r = document.createRange(); r.selectNodeContents(q); s.removeAllRanges(); s.addRange(r); let ok = false; try { ok = document.execCommand('copy'); } catch (_) {} t.textContent = ok ? '복사했습니다' : '글을 길게 눌러 복사하세요'; } });
})(window.G);
