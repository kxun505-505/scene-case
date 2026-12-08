// 只测案情板：?t=board
// 自动试玩第 1 关：从来电一路玩到登录占位，截关键帧，打印计时。
// 用法（在 wt-pub 根目录）：
//   NODE_PATH=../pw/node_modules PLAYWRIGHT_BROWSERS_PATH=../pw/browsers ../node/bin/node proto/scene-case01/tools/play.js [输出目录] [webkit|chromium]
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const OUT = path.resolve(process.argv[2] || path.join(ROOT, 'tools/shots'));
const ENGINE = process.argv[3] || 'webkit';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png', '.ttf': 'font/ttf', '.mp4': 'video/mp4' };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]);
  const f = path.join(ROOT, u === '/' ? '/index.html' : u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('no'); }
  const type = MIME[path.extname(f)] || 'application/octet-stream', size = fs.statSync(f).size;
  const m = /bytes=(\d*)-(\d*)/.exec(req.headers.range || '');   // WebKit 放视频要支持 Range
  if (m) {
    const a = m[1] ? +m[1] : size - +m[2], b = m[1] && m[2] ? +m[2] : size - 1;
    res.writeHead(206, { 'content-type': type, 'accept-ranges': 'bytes', 'content-range': `bytes ${a}-${b}/${size}`, 'content-length': b - a + 1 });
    return fs.createReadStream(f, { start: a, end: b }).pipe(res);
  }
  res.writeHead(200, { 'content-type': type, 'accept-ranges': 'bytes', 'content-length': size });
  fs.createReadStream(f).pipe(res);
});
const pw = require('playwright');
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${server.address().port}/index.html?diag&t=board`;
  const b = await pw[ENGINE].launch();
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: ENGINE !== 'firefox', hasTouch: true })).newPage();
  const errs = [];
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('pageerror', e => errs.push(String(e)));
  const shot = async n => { await p.screenshot({ path: path.join(OUT, n + '.png') }); console.log('shot', n); };
  const scene = n => p.waitForFunction(s => window.__scene === s, n, { timeout: 60000 });
  const markSeen = k => p.waitForFunction(k => k in window.__marks, k, { timeout: 60000 });
  const drag = async (x0, y0, x1, y1, steps = 14) => { await p.mouse.move(x0, y0); await p.mouse.down(); for (let i = 1; i <= steps; i++) { await p.mouse.move(x0 + (x1 - x0) * i / steps, y0 + (y1 - y0) * i / steps); await sleep(16); } await p.mouse.up(); };

  await p.goto(url, { waitUntil: 'load' }); await sleep(800);
  await scene('board'); await markSeen('boardStart'); await sleep(600); await shot('13-board');
  const center = sel => p.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, sel);
  const evs = await p.$$('.ev');
  const ruby = await center('#pRuby'), walter = await center('#pWalter');
  for (let i = 1; i < evs.length; i++) {   // evs[1] 弹壳 → Walter，其余 → Ruby
    const to = i === 1 ? walter : ruby, wrong = i === 1 ? ruby : walter;
    const r = await evs[i].boundingBox();
    if (i === 1) { await drag(r.x + r.width / 2, r.y + r.height / 2, wrong[0], wrong[1]); await sleep(900); }   // 先拖错一次
    const r2 = await evs[i].boundingBox();
    await drag(r2.x + r2.width / 2, r2.y + r2.height / 2, to[0], to[1]); await sleep(700);
  }
  await markSeen('boardDone'); await sleep(1500); await shot('14-board-done');
  await sleep(4600); await shot('15-board-linger');
  console.log('marks', JSON.stringify(await p.evaluate(() => window.__marks)));
  console.log('lines', await p.evaluate(() => [...document.querySelectorAll('#strings line')].map(l => l.getAttribute('stroke-dasharray') || 'solid').join(',')));
  console.log('errors', errs.length ? errs : 'none');
  await b.close(); server.close();
})();
