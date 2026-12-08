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
  const url = `http://127.0.0.1:${server.address().port}/index.html?diag`;
  const b = await pw[ENGINE].launch();
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: ENGINE !== 'firefox', hasTouch: true })).newPage();
  const errs = [];
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('pageerror', e => errs.push(String(e)));
  const shot = async n => { await p.screenshot({ path: path.join(OUT, n + '.png') }); console.log('shot', n); };
  const scene = n => p.waitForFunction(s => window.__scene === s, n, { timeout: 60000 });
  const markSeen = k => p.waitForFunction(k => k in window.__marks, k, { timeout: 60000 });
  const drag = async (x0, y0, x1, y1, steps = 14) => { await p.mouse.move(x0, y0); await p.mouse.down(); for (let i = 1; i <= steps; i++) { await p.mouse.move(x0 + (x1 - x0) * i / steps, y0 + (y1 - y0) * i / steps); await sleep(16); } await p.mouse.up(); };

  await p.goto(url, { waitUntil: 'load' }); await sleep(1500); await shot('00-desk');
  await p.mouse.click(195, 420); await markSeen('deskTap');                       // 点一下，V0 带声音开播
  console.log('v0', await p.evaluate(() => ({ muted: document.querySelector('#filmVid').muted })));
  await sleep(2500); await shot('00b-v0');
  await markSeen('call'); await sleep(700); await shot('01-call');
  const k = await p.locator('#pKnob').boundingBox();
  await drag(k.x + k.width / 2, k.y + k.height / 2, k.x + k.width / 2 + 160, k.y + k.height / 2);
  await scene('jo'); await sleep(2600); await shot('02-jo');
  console.log('vid', await p.evaluate(() => ({ name: __clip.name, ok: __clip.ok, t: document.querySelector('#filmVid').currentTime.toFixed(2), muted: document.querySelector('#filmVid').muted })));
  await scene('photo'); await sleep(900); await shot('03-note');
  await p.locator('#note').click();
  await scene('tower'); await sleep(2000); await shot('03b-tower'); await sleep(4200); await shot('04-ruby');
  console.log('vid', await p.evaluate(() => ({ name: __clip.name, ok: __clip.ok, t: document.querySelector('#filmVid').currentTime.toFixed(2), blobs: Object.keys(__blobs) })));
  await p.locator('#skip').click({ force: true });           // 试一下跳过
  await scene('hand'); await sleep(1300); await shot('05-hand');
  console.log('vid', await p.evaluate(() => ({ name: __clip.name, ok: __clip.ok, t: document.querySelector('#filmVid').currentTime.toFixed(2) })));
  const hp = await p.evaluate(() => { const { HAND, filmStage: s } = __dbg; return [s._x + HAND.x * s._w, s._y + HAND.y * s._h]; });
  await p.mouse.click(hp[0], hp[1]);
  await scene('search'); await markSeen('torch'); await sleep(2600); await shot('06-torch');

  const tapClue = async id => {
    await sleep(1400);
    const xy = await p.evaluate(id => { const { CLUES, sStage: s } = __dbg; const c = CLUES[id]; return [s._x + c.x * s._w, s._y + c.y * s._h + 10]; }, id);
    await p.mouse.click(Math.max(4, xy[0]), xy[1]);
  };
  await p.mouse.click(200, 300); await sleep(300);           // 先点错一次
  for (const id of ['boot', 'pearls', 'glass']) await tapClue(id);
  await sleep(300); await shot('07-markers');
  await scene('walter'); await markSeen('boots'); await sleep(1500); await shot('08-walter');
  const bp = await p.evaluate(() => { const { BOOTS, filmStage: s } = __dbg; return [s._x + BOOTS.x * s._w, s._y + BOOTS.y * s._h]; });
  await p.mouse.click(bp[0], Math.min(bp[1], 830));
  await sleep(1600); await shot('09-boots');
  await scene('search2'); await sleep(800);
  for (const id of ['phone', 'heel', 'casing']) await tapClue(id);
  await sleep(500); await shot('10-allclues');

  await scene('phone'); await markSeen('phoneStart'); await sleep(300); await shot('11-phone');
  const cent = [[.2, .22], null, [.45, .8]];
  for (let i of [0, 2]) {
    const d = await p.evaluate(i => { const r = document.querySelector('#phScreen').getBoundingClientRect(); const q = __parts[i]; return { r: { x: r.x, y: r.y, w: r.width, h: r.height }, x: q.x, y: q.y }; }, i);
    const sx = d.r.x + cent[i][0] * d.r.w + d.x, sy = d.r.y + cent[i][1] * d.r.h + d.y;
    await drag(sx, sy, sx - d.x, sy - d.y); await sleep(400);
  }
  await markSeen('phoneDone'); await sleep(1600); await shot('12-msg');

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
  await scene('end'); await sleep(4200); await shot('15-login');
  await p.locator('#later').click(); await sleep(900); await shot('16-later');

  const marks = await p.evaluate(() => window.__marks);
  console.log('marks', JSON.stringify(marks));
  console.log('errors', errs.length ? errs : 'none');
  await b.close(); server.close();
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
