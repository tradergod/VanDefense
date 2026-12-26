/* 개발용 서버. 아직 없는 그림은 비슷한 그림으로 대신 보여 준다.  node tools/serve.js [port] */
const http = require('http'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '..', process.argv[3] || 'app/src/main/assets/www');
const T = { html: 'text/html', js: 'text/javascript', css: 'text/css', webp: 'image/webp', woff: 'font/woff' };
http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html'; let f = path.join(root, p); if (!f.startsWith(root)) return r.writeHead(403).end();
  if (!fs.existsSync(f) && p.startsWith('/art/')) { const k = p.slice(5), a = k.startsWith('ground') ? 'ground_paris' : /^(boss|story|map|pano)/.test(k) ? 'boss_tokyo_1' : 'van1'; f = path.join(root, 'art', a + '.webp'); console.log('대체', k); }
  fs.readFile(f, (e, d) => e ? r.writeHead(404).end() : r.writeHead(200, { 'Content-Type': T[f.split('.').pop()] || 'application/octet-stream', 'Cache-Control': 'no-store' }).end(d)); }).listen(+(process.argv[2] || 5177), '127.0.0.1');
