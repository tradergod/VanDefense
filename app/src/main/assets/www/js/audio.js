/* 합성 음향 : 외부 음원 없이 WebAudio로 생성 */
(function (G) {
'use strict';
const A = G.A = { on:false }; let c, bus, mus, fx, comp, nb, last = {}, cur = null, timer = 0, next = 0, step = 0, rev;
A.init = () => { if (c) { if (c.state === 'suspended') c.resume(); return; } const X = window.AudioContext || window.webkitAudioContext; if (!X) return; c = new X(); comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; comp.connect(c.destination); bus = c.createGain(); bus.connect(comp); mus = c.createGain(); fx = c.createGain(); mus.connect(bus); fx.connect(bus);
  nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const ir = c.createBuffer(2, c.sampleRate * 2.4, c.sampleRate); for (let k = 0; k < 2; k++) { const q = ir.getChannelData(k); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / q.length, 3); } rev = c.createConvolver(); rev.buffer = ir; const rg = c.createGain(); rg.gain.value = .45; rev.connect(rg); rg.connect(mus); A.vol(); A.on = true; timer = setInterval(tick, 60); if (cur) next = c.currentTime + .1; };
A.vol = () => { if (!c) return; const s = G.M.s.set; mus.gain.value = s.bgm * .55; fx.gain.value = s.sfx * .6; };
A.pause = () => c && c.suspend(); A.resume = () => c && c.resume();
const env = (g, t, a, p, d) => { g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(p, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); };
const osc = (ty, f0, f1, d, p, o, t, a) => { t = t || c.currentTime; const q = c.createOscillator(), g = c.createGain(); q.type = ty; q.frequency.setValueAtTime(f0, t); if (f1 !== f0) q.frequency.exponentialRampToValueAtTime(Math.max(18, f1), t + d); env(g, t, a || .003, p, d); q.connect(g); g.connect(o || fx); q.start(t); q.stop(t + d + .05 + (a || 0)); return g; };
const noi = (ty, f0, f1, d, p, Q, o, t, a) => { t = t || c.currentTime; const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = nb; f.type = ty; f.Q.value = Q || .7; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + d); env(g, t, a || .002, p, d); s.connect(f); f.connect(g); g.connect(o || fx); s.start(t, Math.random()); s.stop(t + d + .05 + (a || 0)); };
const SF = {
  gun:[.055, () => { noi('bandpass', 1900, 500, .07, .34, .8); osc('square', 190, 60, .05, .12); }], shot:[.12, () => { noi('lowpass', 3800, 260, .24, .75); osc('sine', 130, 40, .16, .5); }],
  flame:[.17, () => noi('bandpass', 620, 300, .26, .22, .6, 0, 0, .05)], zap:[.09, () => { noi('highpass', 3200, 1200, .12, .26); osc('sawtooth', 1200, 160, .12, .13); }], ice:[.13, () => { osc('triangle', 2100, 900, .16, .12); noi('highpass', 5200, 3000, .1, .08); }],
  rail:[.1, () => { osc('sawtooth', 2400, 60, .5, .28); noi('bandpass', 3000, 200, .5, .36); }], mortar:[.1, () => { osc('sine', 160, 45, .22, .6); noi('lowpass', 900, 200, .14, .3); }], saw:[.12, () => { osc('sawtooth', 640, 980, .16, .1); noi('bandpass', 4200, 2600, .16, .14, 3); }],
  boom:[.07, () => { noi('lowpass', 1500, 60, .6, .8); osc('sine', 95, 28, .5, .75); }], acid:[.12, () => { noi('bandpass', 900, 300, .25, .26, 2); osc('sine', 400, 120, .2, .12); }], die:[.09, () => { osc('sawtooth', 120 + Math.random() * 50, 46, .34, .13); noi('lowpass', 700, 150, .22, .2); }],
  hurt:[.12, () => { noi('lowpass', 1200, 200, .16, .5); osc('square', 90, 45, .13, .25); }], ram:[.1, () => { noi('lowpass', 2300, 120, .3, .7); osc('triangle', 210, 50, .24, .45); }], coin:[.05, () => { osc('triangle', 880, 880, .1, .2); osc('triangle', 1320, 1320, .2, .2, 0, c.currentTime + .07); }],
  slam:[.15, () => { osc('sine', 74, 22, .9, 1); noi('lowpass', 800, 50, .9, .85); }], tele:[.3, () => { osc('sawtooth', 220, 330, .36, .14); osc('sawtooth', 233, 350, .36, .12); }], roar:[.4, () => { for (let i = 0; i < 3; i++) osc('sawtooth', 82 + i * 7, 38 + i * 3, 1.5, .26, 0, 0, .16); noi('bandpass', 420, 130, 1.5, .6, 1.2, 0, 0, .12); }],
  weak:[.2, () => { osc('sine', 660, 660, .14, .2); osc('sine', 990, 990, .2, .2, 0, c.currentTime + .1); }], crit:[.1, () => { osc('square', 520, 1400, .16, .15); noi('highpass', 2600, 900, .22, .4); }], tap:[.05, () => osc('sine', 720, 480, .06, .14)], ui:[.04, () => { osc('triangle', 420, 300, .07, .22); noi('bandpass', 2400, 1200, .03, .1); }],
  wind:[.5, () => noi('bandpass', 300, 900, 1.5, .5, 1.1, 0, 0, .5)], thunder:[.4, () => { noi('highpass', 1600, 400, .2, .4); noi('lowpass', 480, 40, 1.9, .95, .6, 0, c.currentTime + .05); }], heal:[.2, () => [523, 659, 784, 1046].forEach((f, i) => osc('sine', f, f, .4, .16, 0, c.currentTime + i * .07))], nitro:[.3, () => { noi('bandpass', 260, 2400, 1.3, .6, .8, 0, 0, .1); osc('sawtooth', 70, 240, 1.2, .26); }],
  whistle:[.3, () => osc('sine', 1900, 500, .8, .18)], up:[.08, () => [392, 523, 784].forEach((f, i) => osc('triangle', f, f, .3, .22, 0, c.currentTime + i * .06))], loot:[.1, () => { osc('sine', 1046, 1046, .7, .18); osc('sine', 1568, 1568, .9, .14, 0, c.currentTime + .09); noi('highpass', 6000, 4000, .3, .06); }], legend:[.2, () => { osc('sine', 98, 98, 1.6, .5); [523, 784, 1046, 1568].forEach((f, i) => osc('triangle', f, f, 1.4, .15, 0, c.currentTime + i * .09)); }],
};
A.sfx = k => { if (!A.on || !SF[k] || c.state !== 'running') return; const t = c.currentTime; if (t - (last[k] || 0) < SF[k][0]) return; last[k] = t; SF[k][1](); };
/* 윤이의 자장가 (자작 선율) : 라단조 오음계 */
const LUL = [[69, 2], [72, 1], [74, 3], [72, 1], [69, 2], [67, 3], [65, 2], [67, 1], [69, 3], [62, 3], [69, 2], [72, 1], [74, 2], [77, 1], [76, 2], [72, 1], [74, 3], [69, 2], [67, 1], [65, 2], [64, 1], [62, 6]];
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
const bell = (m, t, p, o) => { osc('sine', hz(m), hz(m), 1.5, p, o, t); osc('sine', hz(m) * 3.01, hz(m) * 3.01, .5, p * .22, o, t); };
A.lullaby = short => { if (!A.on) return; let t = c.currentTime + .05; LUL.slice(0, short ? 6 : 99).forEach(([m, d]) => { bell(m + 12, t, .11, rev); bell(m + 12, t, .08, mus); t += d * .3; }); };
/* 음악 : 장면별 순차 재생 */
const SC = { menu:{ bpm:66, drum:0, root:38 }, map:{ bpm:72, drum:.35, root:38 }, battle:{ bpm:112, drum:1, root:38 }, boss:{ bpm:134, drum:1.4, root:36 }, sad:{ bpm:60, drum:0, root:41 }, end:{ bpm:76, drum:0, root:41 } };
const CH = [[0, 3, 7], [-4, 0, 3], [-2, 2, 5], [-5, -1, 2]], CHM = [[0, 4, 7], [-3, 0, 4], [5, 9, 12], [-5, -1, 2]];
A.music = (k, ci) => { if (cur && cur.k === k && cur.ci === ci) return; cur = { k, ci:ci || 0 }; step = 0; if (c) next = c.currentTime + .15; };
function tick() {
  if (!cur || c.state !== 'running') return; const s = SC[cur.k], sp = 60 / s.bpm / 4; if (next < c.currentTime - 1) next = c.currentTime + .05;
  while (next < c.currentTime + .25) { const i = step % 64, bar = i >> 4, t = next, root = s.root + [0, 2, -1, 3, -2, 1, 0][cur.ci % 7], maj = cur.k === 'end', ch = (maj ? CHM : CH)[bar], k = cur.k;
    if (i % 16 === 0) { ch.forEach((n, j) => { const g = osc(k === 'boss' || k === 'battle' ? 'sawtooth' : 'triangle', hz(root + 12 + n), hz(root + 12 + n) * 1.003, sp * 15, k === 'boss' ? .05 : k === 'battle' ? .04 : .09, rev, t, sp * 4); }); osc('sine', hz(root + ch[0]), hz(root + ch[0]), sp * 14, .34, mus, t, .06); }
    if (s.drum >= 1) { const pat = k === 'boss' ? [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0, 0, 1, 1, 0] : [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0]; if (pat[i % 16]) { osc('sine', 118, 36, .26, .6, mus, t); noi('lowpass', 500, 90, .12, .24, .7, mus, t); } if (i % 16 === 8 || (k === 'boss' && i % 16 === 15)) noi('bandpass', 1500, 500, .2, .3, .7, mus, t); if (i % 2 === 0) noi('highpass', 7600, 6000, .03, i % 4 ? .035 : .06, .7, mus, t); const o = [0, 0, 12, 0, 7, 0, 10, 7][i % 8]; if (i % 2 === 0 || k === 'boss') osc('sawtooth', hz(root + ch[0] + o), hz(root + ch[0] + o), sp * 1.3, k === 'boss' ? .085 : .06, mus, t); if (bar === 3 && i % 16 > 11) osc('sine', 170 - (i % 4) * 22, 60, .18, .42, mus, t); }
    else if (s.drum && i % 16 === 0) osc('sine', 82, 34, .5, .5, mus, t);
    if (k === 'menu' || k === 'sad' || k === 'end' || k === 'map') { let a = 0; const m = step % 96; for (const [n, d] of LUL) { if (a * 2 === m) { bell(n + 12 + (s.root - 38), t, k === 'map' ? .045 : .1, rev); bell(n + (s.root - 38), t, k === 'map' ? .03 : .07, mus); break; } a += d; } }
    else if (i % 32 === 20 && step % 128 > 63) bell(root + 36 + ch[1], t, .05, rev);
    if (k === 'end' && i % 4 === 0) osc('triangle', hz(root + 24 + ch[(i >> 2) % 3]), hz(root + 24 + ch[(i >> 2) % 3]), .7, .06, rev, t);
    next += sp; step++; }
}
})(window.G);
