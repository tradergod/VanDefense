/* 앱 내 업데이트 화면. GitHub 배포판에서만 window.Native 가 있고, 웹과 스토어판에서는 아무것도 하지 않는다. */
(function (G) {
'use strict';
const U = G.U, N = window.Native, esc = s => String(s).replace(/[&<>"]/g, c => '&#' + c.charCodeAt(0) + ';'), pop = () => document.getElementById('pop');
let manual = false, open = false;
const foot = (...b) => `<div class="foot">${b.map(([k, t, alt]) => `<button class="btn${alt ? ' alt' : ''}" data-a="${k}">${t}</button>`).join('')}</div>`;
const show = (h, ...b) => { open = true; U.box(h + foot(...b), 'upd'); };
const offer = () => { const i = U.nv; show(`<h2>새 버전 ${esc(i.v)}</h2><p class="notes">${esc(i.notes || '더 나은 게임으로 고쳤습니다.').replace(/\n/g, '<br>')}</p><p class="dim2">지금 버전 ${esc(N.version())} · 내려받기 ${(i.size / 1048576).toFixed(1)}MB · 기록은 그대로 남습니다</p>`, ['updx', '나중에', 1], ['updgo', '지금 업데이트']); };
const ERR = m => /checksum|package|manifest|large/.test(m) ? '받은 파일이 올바르지 않아 설치하지 않았습니다. 잠시 뒤 다시 시도해 주세요.' : m === 'open' ? '시스템 설정 화면을 열지 못했습니다.' : '인터넷 연결을 확인한 뒤 다시 시도해 주세요.';
/* 앱이 부르는 함수 */
U.update = e => {
  if (e.s === 'new') { U.nv = e; const free = U.mode === 'title' && !pop().innerHTML; if (U.mode === 'title' && !document.querySelector('.title [data-a="upd"]')) document.querySelector('.title .row').insertAdjacentHTML('beforeend', `<button class="btn alt" data-a="upd">새 버전 ${esc(e.v)}</button>`); if (manual || free) offer(); manual = false; }
  else if (e.s === 'latest') { if (manual) U.toast('최신 버전입니다'); manual = false; }
  else if (e.s === 'perm') show('<h2>설치 허용이 필요합니다</h2><p>처음 한 번만 설정에서 <b>이 출처 허용</b>을 켜 주세요. 켜고 돌아오면 업데이트가 이어집니다.</p>', ['updx', '나중에', 1], ['updok', '설정 열기']);
  else if (e.s === 'down') { const b = document.querySelector('.upd .upbar i'); if (b) { b.style.width = e.p + '%'; document.querySelector('.upd .pc').textContent = e.p + '%'; } else if (open && !e.p) show(`<h2>내려받는 중</h2><div class="upbar"><i></i></div><p class="pc">0%</p>`, ['updc', '취소', 1]); }
  else if (e.s === 'ready') show("<h2>설치 준비 완료</h2><p>설치 화면에서 <b>업데이트</b>를 누르면 새 버전으로 바뀝니다. 끝나면 <b>열기</b>를 눌러 이어서 달리세요.</p>", ['updx', '나중에', 1], ['updgo', '설치 화면 열기']);
  else if (e.s === 'error') { if (e.m === 'cancelled') { if (open) close(); } else if (open) show(`<h2>업데이트하지 못했습니다</h2><p>${ERR(e.m)}</p>`, ['updx', '닫기', 1], ['updgo', '다시 시도']); else if (manual) U.toast('인터넷 연결을 확인해 주세요', 1); manual = false; }
};
const close = () => { open = false; U.close(); };
U.act({ upd:() => offer(), updgo:() => N.install(), updok:() => N.allow(), updc:() => { N.cancel(); close(); }, updx:close, updchk:() => { manual = true; U.toast('새 버전을 확인하는 중'); N.check(); } });
/* 설정 화면의 한 줄. 전투 중에는 버전만 보여 준다. */
U.verRow = () => N ? `<div class="row ver"><span>버전 ${esc(N.version())}</span>${U.mode === 'battle' ? '' : U.nv ? `<button class="btn alt sm" data-a="upd">새 버전 ${esc(U.nv.v)}</button>` : '<button class="btn alt sm" data-a="updchk">업데이트 확인</button>'}</div>` : '';
U.checkUpdate = () => { if (N) N.check(); };
})(window.G);
