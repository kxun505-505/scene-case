'use strict';
/* SCENE CASE · Case 01 RED HEEL · 第 1 关 demo
   规则：第 1 关没有文字引导（没有"点这里/拖到这里"、箭头、手指图标）。
   只靠光、声音、动作、对焦引导。字幕（CASE TYPE + 黄竖线 + 打字声）只放剧情台词。
   剧情段都能跳过（右上 Skip），跳过不丢核心线索。 */

const $ = s => document.querySelector(s);
const app = $('#app');
const Q = new URLSearchParams(location.search);
const AR = 941 / 1672;                       // 场景图 9:16
const SRC = { 'char-jo': [1672, 941], 'char-ruby': [1672, 941], 'char-walter': [1672, 941], 's4-living': [941, 1672] };

/* 画面里的点位（占图宽、图高的比例） */
const HAND = { x: .42, y: .64, r: .24 };      // s3b Ruby 伸出的手
const BOOTS = { x: .42, y: .88, r: .24 };     // s6 Walter 的泥靴
const CLUES = {
  boot:   { x: .22,  y: .795, f: .30, who: 'walter' },
  pearls: { x: .425, y: .514, f: .30, who: 'ruby' },
  heel:   { x: .112, y: .50,  f: .22, who: 'ruby' },
  glass:  { x: .64,  y: .495, f: .26, who: 'ruby' },
  phone:  { x: .32,  y: .66,  f: .24, who: 'ruby' },
  casing: { x: .735, y: .311, f: .16, who: null },
};

/* ---------- 计时（?diag 显示） ---------- */
const T0 = performance.now();
const marks = {};
function mark(k) { if (!(k in marks)) marks[k] = ((performance.now() - T0) / 1000).toFixed(1); diag(); }
function diag() {
  if (!Q.has('diag')) return;
  const d = $('#diag'); d.style.display = 'block';
  d.textContent = Object.entries(marks).map(([k, v]) => `${k} ${v}s`).join('\n');
}
window.__marks = marks;

/* ---------- 声音：全部用 WebAudio 现做（环境声，不用叮咚提示音） ---------- */
const A = {
  ctx: null,
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const c = this.ctx = new C();
    this.out = c.createGain(); this.out.gain.value = .9; this.out.connect(c.destination);
    const n = c.sampleRate * 2, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    this.nb = b;
    if (this._rain) this.rain(this._rain);
    if (this._drone) { this._drone = 0; this.drone(true); }
  },
  t() { return this.ctx.currentTime; },
  noise(dur, { type = 'bandpass', f = 2000, q = 1, g = .3, at = 0, atk = .002 } = {}) {
    if (!this.ctx) return; const c = this.ctx, s = c.createBufferSource(), fl = c.createBiquadFilter(), ga = c.createGain(), t = this.t() + at;
    s.buffer = this.nb; fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    ga.gain.setValueAtTime(0, t); ga.gain.linearRampToValueAtTime(g, t + atk); ga.gain.exponentialRampToValueAtTime(.0001, t + dur);
    s.connect(fl).connect(ga).connect(this.out); s.start(t, Math.random()); s.stop(t + dur + .05);
  },
  tone(f, dur, { type = 'sine', g = .2, at = 0, to = null, atk = .004 } = {}) {
    if (!this.ctx) return; const c = this.ctx, o = c.createOscillator(), ga = c.createGain(), t = this.t() + at;
    o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    ga.gain.setValueAtTime(0, t); ga.gain.linearRampToValueAtTime(g, t + atk); ga.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(ga).connect(this.out); o.start(t); o.stop(t + dur + .05);
  },
  ring() { [659, 784, 988, 784, 659, 784, 988, 1175].forEach((f, i) => this.tone(f, .28, { g: .09, at: i * .11, type: 'triangle' })); },
  type() { this.noise(.018, { f: 2200 + Math.random() * 1500, q: 3, g: .07 + Math.random() * .05 }); },
  shutter() { this.noise(.035, { type: 'highpass', f: 2500, g: .5 }); this.tone(140, .04, { g: .25 }); this.noise(.05, { type: 'highpass', f: 1800, g: .35, at: .07 }); },
  softShutter() { this.noise(.03, { type: 'highpass', f: 3000, g: .18 }); },
  click() { this.noise(.02, { type: 'highpass', f: 1500, g: .35 }); },
  heart() { this.tone(62, .16, { g: .55, to: 40 }); this.tone(58, .14, { g: .4, to: 38, at: .24 }); },
  ding() { this.tone(1318, 1.1, { g: .12 }); this.tone(1046, 1.3, { g: .1, at: .28 }); },
  buzz() { this.tone(150, .22, { type: 'sawtooth', g: .05 }); this.tone(150, .22, { type: 'sawtooth', g: .05, at: .32 }); },
  power() { this.tone(110, .6, { type: 'sawtooth', g: .12, to: 28 }); this.noise(.5, { type: 'lowpass', f: 240, g: .6 }); },
  thunder() { this.noise(2.8, { type: 'lowpass', f: 180, g: .7, atk: .25 }); this.noise(1.2, { type: 'lowpass', f: 600, g: .25, at: .05, atk: .05 }); },
  bang() { this.noise(.35, { type: 'lowpass', f: 400, g: .9 }); this.tone(70, .3, { g: .5, to: 40 }); },
  siren() { [0, 1.1].forEach(a => { this.tone(620, .55, { g: .025, at: a, to: 900, atk: .2 }); this.tone(900, .5, { g: .025, at: a + .55, to: 620, atk: .05 }); }); },
  pin() { this.noise(.025, { f: 1800, q: 2, g: .3 }); this.tone(260, .05, { g: .15 }); },
  snap() { this.noise(.02, { f: 3000, q: 2, g: .35 }); this.tone(420, .05, { g: .12, type: 'triangle' }); },
  stamp() { this.noise(.12, { type: 'lowpass', f: 500, g: .8 }); this.tone(80, .15, { g: .4 }); },
  rain(v) {
    this._rain = v; if (!this.ctx) return; const c = this.ctx;
    if (!this.rg) {
      const s = c.createBufferSource(); s.buffer = this.nb; s.loop = true;
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1400;
      const f2 = c.createBiquadFilter(); f2.type = 'highpass'; f2.frequency.value = 200;
      this.rg = c.createGain(); this.rg.gain.value = 0; s.connect(f).connect(f2).connect(this.rg).connect(this.out); s.start();
    }
    this.rg.gain.cancelScheduledValues(this.t()); this.rg.gain.linearRampToValueAtTime(v, this.t() + 1.2);
  },
  drone(on) {   // 线索没找全时一直响，找全就停
    if (on === !!this._drone && this.dg) return; this._drone = on ? 1 : 0; if (!this.ctx) return; const c = this.ctx;
    if (!this.dg) {
      this.dg = c.createGain(); this.dg.gain.value = 0; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420;
      f.connect(this.dg).connect(this.out);
      [55, 82.4, 110.3].forEach((hz, i) => { const o = c.createOscillator(); o.type = i ? 'sine' : 'triangle'; o.frequency.value = hz; o.detune.value = i * 3; o.connect(f); o.start(); });
    }
    this.dg.gain.cancelScheduledValues(this.t()); this.dg.gain.linearRampToValueAtTime(on ? .05 : 0, this.t() + (on ? 2.5 : 1.5));
  },
};
addEventListener('pointerdown', () => A.init(), true);

/* ---------- 跳过 + 等待 ---------- */
let skipping = false;
const waiters = new Set();
function sleep(ms) {
  return new Promise(r => {
    if (skipping) return r();
    const done = () => { clearTimeout(t); waiters.delete(done); r(); };
    const t = setTimeout(done, ms); waiters.add(done);
  });
}
function doSkip() { skipping = true; [...waiters].forEach(f => f()); }
$('#skip').addEventListener('pointerdown', e => { e.stopPropagation(); doSkip(); });
async function drama(fn) {   // 剧情段：可跳过
  skipping = false; $('#skip').classList.add('on');
  try { await fn(); } finally { if (skipping) vid.pause(); $('#skip').classList.remove('on'); skipping = false; hideSub(); }
}

/* ---------- 字幕：CASE TYPE ---------- */
const sub = $('#sub'), subWho = $('#subWho'), subLine = $('#subLine');
let sayId = 0;
async function say(who, text, { hold = 1300, top = false } = {}) {
  const id = ++sayId;
  sub.classList.toggle('top', top); subWho.textContent = who || ''; subLine.textContent = ''; sub.classList.add('on');
  for (const ch of text) {
    if (skipping || id !== sayId) break;
    subLine.textContent += ch; if (ch !== ' ') A.type();
    await sleep(/[.,!?…—]/.test(ch) ? 150 : 34);
  }
  if (id !== sayId) return;
  subLine.textContent = text; await sleep(hold);
}
function hideSub() { sub.classList.remove('on'); }
function aside(who, text) { say(who, text, { hold: 1200 }).then(() => { if (!skipping) hideSub(); }); }   // 不挡操作的一句

/* ---------- 画面摆放 ---------- */
function box() { return app.getBoundingClientRect(); }
function fit(stage, pan = .5) {
  const W = app.clientWidth, H = app.clientHeight; let sw, sh;
  if (W / H > AR) { sw = W; sh = W / AR; } else { sh = H; sw = H * AR; }
  Object.assign(stage, { _w: sw, _h: sh, _x: (W - sw) * pan, _y: (H - sh) / 2, _pan: pan });
  stage.style.setProperty('--u', sw / 100 + 'px');
  Object.assign(stage.style, { width: sw + 'px', height: sh + 'px', left: stage._x + 'px', top: stage._y + 'px' });
}
function crop(el, key, cx, cy, f) {
  const [iw, ih] = SRC[key]; const w = el.clientWidth, h = el.clientHeight; if (!w) return;
  const bw = w / f, bh = bw * ih / iw;
  cx = Math.min(Math.max(cx, w / 2 / bw), 1 - w / 2 / bw); cy = Math.min(Math.max(cy, h / 2 / bh), 1 - h / 2 / bh);
  Object.assign(el.style, { backgroundImage: `url(img/${key}.jpg)`, backgroundSize: `${bw}px ${bh}px`, backgroundPosition: `${-(cx * bw - w / 2)}px ${-(cy * bh - h / 2)}px` });
}
function cropAll(root = document) { root.querySelectorAll('.crop[data-img]').forEach(el => crop(el, el.dataset.img, +el.dataset.cx, +el.dataset.cy, +el.dataset.f)); }
let cur = null;
function show(id, { cut = false } = {}) {
  document.querySelectorAll('.scr').forEach(s => { s.classList.toggle('cut', cut); s.classList.toggle('show', s.id === id); });
  cur = id; requestAnimationFrame(() => { document.querySelectorAll('.stage').forEach(s => fit(s, s._pan ?? .5)); cropAll(); });
}
addEventListener('resize', () => { document.querySelectorAll('.stage').forEach(s => fit(s, s._pan ?? .5)); cropAll(); });

/* 预载 */
['s0-desk-end', 's1-jo-car', 's2-tower', 's3-ruby-elevator', 's3b-ruby-hand', 's4-living', 's5-dark', 's6-walter', 's7-phone', 's8-board', 'char-jo', 'char-ruby', 'char-walter']
  .forEach(k => { const i = new Image(); i.src = `img/${k}.jpg`; });

/* ---------- 剧：静帧 + 慢推镜头（Seedance 片段到位前的替身） ---------- */
const film = $('#film'), filmStage = $('#filmStage'), filmImg = $('#filmImg'), focusImg = $('#focusImg');
function shot(key, { k0 = 1, k1 = 1.12, dur = 7, ox = '50%', oy = '50%' } = {}) {
  film.classList.remove('slow', 'freeze', 'vid'); vid.pause(); clipT.name = '';
  filmImg.src = focusImg.src = `img/${key}.jpg`;
  // 慢推放在容器上，图本身不动（WebKit 里正在动画的图上遮罩会失效）
  const im = filmStage; im.classList.remove('kb'); void im.offsetWidth;
  im.style.setProperty('--k0', k0); im.style.setProperty('--k1', k1);
  im.style.setProperty('--kd', dur + 's'); im.style.setProperty('--ox', ox); im.style.setProperty('--oy', oy);
  im.classList.add('kb');
}
function setFocus(p) {
  for (const f of [$('#focus'), $('#vig')]) {
    f.style.setProperty('--fx', p.x * 100 + '%'); f.style.setProperty('--fy', p.y * 100 + '%');
    f.style.setProperty('--fr', p.r * filmStage._w * .55 + 'px');
  }
}

/* ---------- 剧：Wan 视频片段 ----------
   静帧垫底，视频真正开始播放（playing）才盖上去；视频出错就一直看静帧，流程照走。
   字幕按视频的播放进度出（at），视频卡住就等，没视频就按墙钟时间。
   声音：碰屏幕之前只能静音自动播放；滑动接听那一下（手势里）直接起 V1，之后的片段都能带声音。 */
const vid = $('#filmVid');
const CLIPS = ['v0-desk', 'v1-jo-car', 'v2-tower', 'v3-ruby-elevator', 'v4-ruby-hand'];
const blobs = {};
let vidSound = false;
const clipT = { name: '', t0: 0, ok: false, play: false };
function clip(name, { loop = false, play = true } = {}) {
  film.classList.remove('vid'); Object.assign(clipT, { name, t0: performance.now(), ok: false, play });
  vid.loop = loop; vid.src = blobs[name] || `vid/${name}.mp4`; vid.dataset.name = name;
  if (play) vplay(); else vid.load();
}
function vplay() {
  clipT.t0 = performance.now(); clipT.play = true; vid.muted = !vidSound;
  const p = vid.play();
  if (p) p.catch(() => { if (!vid.muted) { vid.muted = true; vid.play().catch(() => {}); } });
}
vid.addEventListener('playing', () => { if (vid.dataset.name === clipT.name) { clipT.ok = true; film.classList.add('vid'); } });
vid.addEventListener('error', () => {   // blob 放不了就退回网络地址；网络也不行就留在静帧
  const n = vid.dataset.name;
  if (n && blobs[n] && vid.src === blobs[n]) { delete blobs[n]; vid.src = `vid/${n}.mp4`; if (clipT.play) vplay(); else vid.load(); }
  else film.classList.remove('vid');
});
function vt() {   // 当前片段播到第几秒
  const wall = (performance.now() - clipT.t0) / 1000;
  return clipT.ok ? (vid.ended ? 99 : Math.max(vid.currentTime, wall - 4)) : wall;
}
async function at(t, stop) { while (!skipping && !(stop && stop()) && vt() < t) await sleep(40); }
addEventListener('pointerdown', () => { vidSound = true; if (vid.muted && !vid.paused) vid.muted = false; }, true);
/* 后面几段先整段下载成 blob，播的时候不用等网络 */
function preloadClips() {
  CLIPS.slice(1).reduce((p, n) => p.then(() => fetch(`vid/${n}.mp4`).then(r => r.ok ? r.blob() : null)
    .then(b => { if (b) blobs[n] = URL.createObjectURL(new Blob([b], { type: 'video/mp4' })); }).catch(() => {})), Promise.resolve());
}
/* 等玩家点画面里的某处（stage 比例坐标）。timeout 到了返回 false */
function tapAt(stage, p, timeout = 0) {
  return new Promise(res => {
    let to = timeout ? setTimeout(() => end(false), timeout) : 0;
    const on = e => {
      const b = box(), x = e.clientX - b.left - stage._x, y = e.clientY - b.top - stage._y;
      const dx = x - p.x * stage._w, dy = y - p.y * stage._h;
      if (Math.hypot(dx, dy) < p.r * stage._w) end(true);
    };
    const end = v => { clearTimeout(to); app.removeEventListener('pointerdown', on); res(v); };
    app.addEventListener('pointerdown', on);
  });
}

/* ---------- 0. 夜班办公桌：首帧手机已经显示 Jo 的来电，只有手机在震。
   玩家点一下，马上拿起手机（V0 带声音，手势里放 iOS 才肯出声）；不点，2 秒后自己拿起（静音播，之后第一次碰屏幕再出声） ---------- */
function rainFx() {   // 窗户上的雨丝：斜着往下落，跑到 film 没有 buzz 为止
  const c = $('#rain'), g = c.getContext('2d'), drops = [];
  const size = () => { c.width = filmStage._w; c.height = filmStage._h; };
  size(); for (let i = 0; i < 160; i++) drops.push({ x: Math.random(), y: Math.random() * .3, v: .5 + Math.random() * .7, l: .008 + Math.random() * .014, a: .12 + Math.random() * .25 });
  let t0 = performance.now();
  const step = t => {
    if (!film.classList.contains('buzz')) { g.clearRect(0, 0, c.width, c.height); return; }
    if (c.width !== Math.round(filmStage._w)) size();
    const dt = Math.min(.05, (t - t0) / 1000); t0 = t; const W = c.width, H = c.height;
    g.clearRect(0, 0, W, H); g.lineCap = 'round';
    for (const d of drops) {
      d.y += d.v * dt * .5; d.x -= d.v * dt * .04; if (d.y > .29) { d.y = .02 + Math.random() * .04; d.x = .2 + Math.random() * .82; }
      g.strokeStyle = `rgba(215,228,255,${d.a})`; g.lineWidth = Math.max(1, W / 500);
      g.beginPath(); g.moveTo(d.x * W, d.y * H); g.lineTo((d.x + d.l * .12) * W, (d.y - d.l) * H); g.stroke();
    }
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
async function sceneDesk() {
  show('film', { cut: true }); fit(filmStage); shot('s0-desk-call', { k0: 1, k1: 1 }); mark('load');
  clip('v0-desk', { play: false }); preloadClips();
  film.classList.add('buzz'); rainFx();
  const vib = () => { try { navigator.vibrate && navigator.vibrate([300, 700, 300]); } catch (e) {} };
  vib(); const iv = setInterval(vib, 1600);
  const tapped = await new Promise(res => {
    const on = () => { clearTimeout(t); res(true); }, t = setTimeout(() => { app.removeEventListener('pointerdown', on); res(false); }, 2000);
    app.addEventListener('pointerdown', on, { once: true });
  });
  clearInterval(iv); film.classList.remove('buzz'); mark(tapped ? 'deskTap' : 'deskAuto');
  try { navigator.vibrate && navigator.vibrate(0); } catch (e) {}
  if (tapped) { A.init(); vidSound = true; }
  vplay();
}

/* ---------- 1. 来电：V0 播完停在最后一帧，来电界面贴进手机屏幕里（按屏幕四个角做透视），在屏幕上滑动接听 ---------- */
/* V0 最后一帧手机屏幕的四个角（占视频宽、高的比例；左上 右上 右下 左下），tools 里的 composite.js 逐帧量出来的 */
const V0_END = [[0.0912, 0.1725], [0.6376, 0.1234], [0.9211, 0.8223], [0.3575, 0.892]];
function quadCSS(w, ht, q) {   // 把 w×h 的矩形贴到四边形 q（像素）上的 matrix3d
  const src = [[0, 0], [w, 0], [w, ht], [0, ht]], A = [], B = [];
  for (let i = 0; i < 4; i++) { const [u, v] = src[i], [x, y] = q[i]; A.push([u, v, 1, 0, 0, 0, -u * x, -v * x]); B.push(x); A.push([0, 0, 0, u, v, 1, -u * y, -v * y]); B.push(y); }
  for (let c = 0; c < 8; c++) {
    let m = c; for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[m][c])) m = r;
    [A[c], A[m]] = [A[m], A[c]]; [B[c], B[m]] = [B[m], B[c]];
    for (let r = 0; r < 8; r++) if (r !== c) { const f = A[r][c] / A[c][c]; for (let k = c; k < 8; k++) A[r][k] -= f * A[c][k]; B[r] -= f * B[c]; }
  }
  const h = B.map((b, i) => b / A[i][i]);
  return `matrix3d(${h[0]},${h[3]},0,${h[6]},${h[1]},${h[4]},0,${h[7]},0,0,1,0,${h[2]},${h[5]},0,1)`;
}
function placeCall() { $('#pcall').style.transform = quadCSS(600, 1276, V0_END.map(([x, y]) => [x * filmStage._w, y * filmStage._h])); }
async function sceneCall() {
  fit(filmStage);
  await new Promise(res => { const t = setInterval(() => { const d = vid.duration || 5; if (vid.ended || (clipT.ok && vid.currentTime >= d - .06) || (!clipT.ok && vt() > 7)) { clearInterval(t); res(); } }, 40); });
  if (!clipT.ok) { shot('s0-desk-end', { k0: 1, k1: 1 }); }   // 视频没放出来：直接切到最后一帧的静帧
  placeCall(); addEventListener('resize', placeCall);
  const pc = $('#pcall'), knob = $('#pKnob'), slide = $('#pSlide'); crop($('.pc-ava'), 'char-jo', .2, .3, .24);
  pc.classList.add('on', 'ring'); mark('call');
  let ringing = true;
  const ring = () => { if (!ringing) return; A.ring(); try { navigator.vibrate && navigator.vibrate([350, 150, 350]); } catch (e) {} };
  ring(); const iv = setInterval(ring, 1600);
  await new Promise(res => {
    let x0 = 0, dx = 0, on = false;
    const max = () => slide.clientWidth - knob.clientWidth - 2;
    let sc = 1;   // 来电界面是按 600px 宽做的再缩放贴进视频，手指移动的距离要换算回来
    const down = e => { on = true; x0 = e.clientX; dx = 0; sc = slide.getBoundingClientRect().width / slide.clientWidth || 1; knob.classList.add('drag'); knob.classList.remove('back'); };
    const move = e => { if (!on) return; dx = Math.min(Math.max((e.clientX - x0) / sc, 0), max()); knob.style.transform = `translateX(${dx}px)`; };
    const up = () => {
      if (!on) return; on = false;
      if (dx > max() * .7) {
        film.removeEventListener('pointerdown', down); removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
        knob.classList.add('back'); knob.style.transform = `translateX(${max()}px)`;
        vidSound = true; shot('s1-jo-car', { k0: 1, k1: 1 }); clip('v1-jo-car');   // 在手势里起 V1：iOS 才肯带声音放
        res(); return;
      }
      knob.classList.add('back'); knob.style.transform = ''; dx = 0;
      setTimeout(() => knob.classList.remove('drag', 'back'), 380);
    };
    film.addEventListener('pointerdown', down); addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  });
  ringing = false; clearInterval(iv); pc.classList.remove('ring'); A.click(); mark('answer');
  try { navigator.vibrate && navigator.vibrate(0); } catch (e) {}
  await sleep(250); pc.classList.remove('on'); removeEventListener('resize', placeCall);
}

/* ---------- 2. Jo 在车里 ---------- */
async function sceneJo() {
  show('film'); fit(filmStage);
  if (clipT.name !== 'v1-jo-car') { shot('s1-jo-car', { k0: 1, k1: 1 }); clip('v1-jo-car'); }
  A.rain(.03);
  await drama(async () => {   // 台词时间对着 V1 里 Jo 开口的位置
    await at(.4);  await say('Jo', 'Still at your desk? We have a body.', { hold: 0 });
    await at(3.15); await say('Jo', 'Marisol Tower, Collins Avenue. The penthouse.', { hold: 0 });
    await at(6.9); await say('Jo', 'Sending you a photo.', { hold: 0 });
    await at(8);
  });
}

/* ---------- 3. Jo 发来的照片 ---------- */
async function scenePhoto() {
  const note = $('#note'); crop($('#noteThumb'), 's4-living', .5, .5, 1);
  $('#noteThumb').style.background = 'url(img/s2-tower.jpg) center 30%/cover';
  note.classList.remove('grow'); note.classList.add('on'); A.buzz(); A.init();
  const nudge = setInterval(() => { note.classList.remove('nudge'); void note.offsetWidth; note.classList.add('nudge'); A.buzz(); }, 2600);
  await new Promise(r => note.addEventListener('pointerdown', r, { once: true }));
  clearInterval(nudge); mark('photo'); A.click();
  note.classList.add('grow');
  shot('s2-tower', { k0: 1, k1: 1 }); clip('v2-tower');
  setTimeout(() => note.classList.remove('on', 'grow', 'nudge'), 600);
}

/* ---------- 4. 大楼 → 电梯门开 → Ruby ---------- */
async function sceneTower() {
  const doors = $('#doors');
  await drama(async () => {
    if (!clipT.ok) A.siren();          // V2 自带警笛
    await at(3.7);                     // V2 放完
    doors.classList.remove('open'); doors.style.display = 'block';
    shot('s3-ruby-elevator', { k0: 1, k1: 1 }); clip('v3-ruby-elevator', { play: false });
    A.ding(); await sleep(800);
    doors.classList.add('open'); await sleep(450); if (!skipping) vplay();
    await at(.35); await say('Ruby', 'Help me! Somebody broke in—', { hold: 0 });
    await at(2.6); await say('Ruby', 'He shot Dean! He shot him!', { hold: 0 });
    await at(4.9);
  });
  doors.style.display = 'none'; doors.classList.remove('open');
}

/* ---------- 5. Ruby 伸手捡珍珠：慢动作 + 对焦，点她的手 ---------- */
async function sceneHand() {
  shot('s3b-ruby-hand', { k0: 1.02, k1: 1.1, dur: 6, ox: HAND.x * 100 + '%', oy: HAND.y * 100 + '%' });
  clip('v4-ruby-hand', { loop: true });   // 慢动作来回循环，没有声轨，心跳用 WebAudio
  setFocus(HAND); A.rain(.05);
  await sleep(120); film.classList.add('slow'); mark('hand');
  const hb = setInterval(() => A.heart(), 900); A.heart();
  const hit = await tapAt(filmStage, HAND, 3000);
  clearInterval(hb); film.classList.add('freeze'); vid.pause(); A.rain(.1);
  if (hit) { A.snap(); mark('handTap'); } else mark('handTimeout');
  await drama(async () => {
    if (hit) {
      await say('Ruby', 'Okay… okay. They\'re my pearls.');
      await say('Jo', 'Good. Nobody touches anything.');
    } else {
      await say('Jo', 'Don\'t touch that!', { hold: 700 });
      await say('Ruby', 'Okay… They\'re my pearls.');
      await say('Jo', 'Nobody touches anything.');
    }
  });
  film.classList.remove('slow');
}

/* ---------- 6. 搜证：断电，只剩 Jo 的手电 ---------- */
const search = $('#search'), sStage = $('#searchStage'), beam = $('#beam'), vfDot = $('#vfDot');
const found = new Set();
const S = { px: null, py: null, auto: null, pan: .5, panT: .5, bx: 0, by: 0, live: false, lastHit: 0, misses: 0, onFind: null };
function stagePt(sx, sy) { return { x: sx - sStage._x, y: sy - sStage._y }; }
function setBeam(x, y) {   // stage 像素
  S.bx = x; S.by = y;
  sStage.style.setProperty('--bx', x + 'px'); sStage.style.setProperty('--by', y + 'px');
  vfDot.style.left = (x + sStage._x) + 'px'; vfDot.style.top = (y + sStage._y) + 'px';
}
function loop() {
  if (cur === 'search') {
    S.pan += (S.panT - S.pan) * .07; fit(sStage, S.pan);
    sStage.style.setProperty('--br', sStage._w * .2 + 'px');
    if (S.auto) {
      const a = S.auto, k = Math.min((performance.now() - a.t0) / a.d, 1), e = k < .5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
      setBeam((a.x0 + (a.x1 - a.x0) * e) * sStage._w, (a.y0 + (a.y1 - a.y0) * e) * sStage._h);
      if (k >= 1 && !a.done) { a.done = true; vfDot.classList.remove('af'); void vfDot.offsetWidth; vfDot.classList.add('af'); A.click(); }
    } else if (S.px != null) { const p = stagePt(S.px, S.py - 10); setBeam(p.x, p.y); }
    else setBeam(S.bx, S.by);
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
function glide(u, v, d = 1500) {   // Jo 自己移动手电
  S.auto = { x0: S.bx / sStage._w, y0: S.by / sStage._h, x1: u, y1: v, t0: performance.now(), d, done: false };
  S.panT = Math.min(Math.max((u - .5) * 2.2 + .5, 0), 1);
}
function placeMarker(id, n) {
  const c = CLUES[id], m = document.createElement('div');
  m.className = 'marker'; m.style.left = c.x * 100 + '%'; m.style.top = (c.y + .028) * 100 + '%'; m.innerHTML = `<b>${n}</b>`;
  $('#markers').appendChild(m);
}
function shoot(sx, sy) {
  const p = stagePt(sx, sy - 10); let best = null, bd = 1e9;
  for (const [id, c] of Object.entries(CLUES)) {
    if (found.has(id) || !S.allowed.has(id)) continue;
    const d = Math.hypot(p.x - c.x * sStage._w, p.y - c.y * sStage._h); if (d < bd) { bd = d; best = id; }
  }
  const tol = Math.max(42, sStage._w * .085);
  vfDot.classList.remove('af'); void vfDot.offsetWidth; vfDot.classList.add('af');
  if (best && bd < tol) {
    found.add(best); A.shutter(); const fl = $('#flash'); fl.classList.remove('go'); void fl.offsetWidth; fl.classList.add('go');
    placeMarker(best, found.size); S.lastHit = performance.now(); mark('clue' + found.size);
    S.onFind && S.onFind(best);
  } else {
    A.softShutter(); search.classList.add('miss'); setTimeout(() => search.classList.remove('miss'), 380);
    if (++S.misses % 3 === 0) aside('Jo', ['Nothing there.', 'Keep looking.', 'No. Look closer.'][(S.misses / 3 - 1) % 3]);
  }
}
(() => {
  let t0 = 0, x0 = 0, y0 = 0, moved = 0;
  search.addEventListener('pointerdown', e => {
    if (!S.live) return; const b = box();
    S.auto = null; t0 = performance.now(); x0 = e.clientX; y0 = e.clientY; moved = 0;
    S.px = e.clientX - b.left; S.py = e.clientY - b.top; S.panT = S.px / app.clientWidth; S.lastHit = Math.max(S.lastHit, performance.now() - 2500);
    search.setPointerCapture?.(e.pointerId);
  });
  search.addEventListener('pointermove', e => {
    if (!S.live || S.px == null) return; const b = box();
    S.px = e.clientX - b.left; S.py = e.clientY - b.top; S.panT = S.px / app.clientWidth; moved = Math.max(moved, Math.hypot(e.clientX - x0, e.clientY - y0));
  });
  const up = e => {
    if (!S.live || S.px == null) return;
    if (moved < 14 && performance.now() - t0 < 500) shoot(S.px, S.py);
    S.px = null; S.lastHit = Math.max(S.lastHit, performance.now() - 2000);
  };
  search.addEventListener('pointerup', up); search.addEventListener('pointercancel', () => { S.px = null; });
})();
/* 找到 need 件（且 must 里的都找到）才返回。闲着太久，Jo 的手电自己照过去 */
function hunt(need, must = []) {
  return new Promise(res => {
    const check = () => {
      if (found.size >= need && must.every(m => found.has(m))) { clearInterval(iv); S.onFind = null; res(); }
    };
    S.onFind = check;
    const iv = setInterval(() => {
      if (!S.live || S.px != null) return;
      const left = [...S.allowed].filter(id => !found.has(id));
      const wait = left.length <= 2 ? 4500 : 8000;
      if (performance.now() - S.lastHit < wait || (S.auto && !S.auto.done) || (S.auto && performance.now() - S.auto.t0 < 6000)) return;
      const pick = must.find(m => !found.has(m)) || left.sort((a, b) => Math.hypot(CLUES[a].x * sStage._w - S.bx, CLUES[a].y * sStage._h - S.by) - Math.hypot(CLUES[b].x * sStage._w - S.bx, CLUES[b].y * sStage._h - S.by))[0];
      if (pick) { glide(CLUES[pick].x, CLUES[pick].y - .01, 1700); S.lastHit = performance.now() - wait + 6000; }
    }, 400);
    check();
  });
}
async function sceneSearch1() {
  show('search', { cut: true }); S.pan = S.panT = .5; fit(sStage, .5);
  search.classList.remove('off', 'torch'); $('#vf').classList.remove('on'); vfDot.classList.remove('on');
  S.allowed = new Set(Object.keys(CLUES));
  await drama(async () => { await sleep(500); await say('Jo', 'Look first.', { hold: 900 }); });
  // 断电：闪三下，黑
  for (const d of [90, 70, 140, 60, 220]) { search.classList.toggle('off'); await sleep(d); }
  search.classList.add('off'); A.power(); A.thunder(); A.rain(.14); app.classList.add('shake'); setTimeout(() => app.classList.remove('shake'), 520);
  await sleep(700);
  // Jo 的手电亮起，从门口扫到泥鞋印
  setBeam(.92 * sStage._w, .97 * sStage._h); A.click(); search.classList.add('torch');
  $('#vf').classList.add('on'); vfDot.classList.add('on'); mark('torch');
  await sleep(300); glide(CLUES.boot.x, CLUES.boot.y - .01, 1600);
  A.drone(true); S.live = true; S.lastHit = performance.now() + 2000;
  await hunt(3, ['boot']);
  S.live = false; S.px = null;
}

/* ---------- 7. Walter 冲进来认罪（可互动：点他的泥靴） ---------- */
async function sceneWalter() {
  A.bang(); app.classList.add('shake'); setTimeout(() => app.classList.remove('shake'), 520); A.drone(false);
  await sleep(250);
  show('film', { cut: true }); fit(filmStage);
  shot('s6-walter', { k0: 1.0, k1: 1.07, dur: 4, ox: '50%', oy: '35%' });
  await drama(async () => {
    await say('Walter', 'It was me! I shot him!', { hold: 500 });
    await say('Walter', 'He was a burglar — I swear!', { hold: 500 });
  });
  // 慢动作，只有泥靴清楚
  shot('s6-walter', { k0: 1.07, k1: 1.16, dur: 5, ox: BOOTS.x * 100 + '%', oy: BOOTS.y * 100 + '%' });
  setFocus(BOOTS); await sleep(100); film.classList.add('slow'); mark('boots');
  const hb = setInterval(() => A.heart(), 1000); A.heart();
  let hit = await tapAt(filmStage, BOOTS, 4500);
  if (!hit) {   // 不点：镜头再推近泥靴，继续等
    shot('s6-walter', { k0: 1.16, k1: 1.32, dur: 3, ox: BOOTS.x * 100 + '%', oy: BOOTS.y * 100 + '%' });
    hit = await tapAt(filmStage, BOOTS, 0);
  }
  clearInterval(hb); film.classList.add('freeze');
  A.shutter(); const fl = $('#flash'); fl.classList.remove('go'); void fl.offsetWidth; fl.classList.add('go'); mark('bootsTap');
  const cmp = document.createElement('div'); cmp.className = 'pol cmp';
  Object.assign(cmp.style, { position: 'absolute', width: '34%', left: '8%', top: '18%', zIndex: 15, transform: 'rotate(-4deg) translateY(-30px)', opacity: 0, transition: 'all .5s cubic-bezier(.3,.7,.3,1)' });
  cmp.innerHTML = '<div class="crop" data-img="s4-living" data-cx=".22" data-cy=".795" data-f=".34"></div>';
  film.appendChild(cmp); cropAll(cmp);
  requestAnimationFrame(() => { cmp.style.opacity = 1; cmp.style.transform = 'rotate(-4deg)'; A.pin(); });
  await drama(async () => {
    await sleep(500);
    await say('Jo', 'Same boots. And the mud is still wet.');
    await say('Jo', 'You just walked in, Mr. Lane.');
    await say('Walter', 'I… I…', { hold: 900 });
  });
  cmp.remove(); film.classList.remove('slow', 'freeze');
}

async function sceneSearch2() {
  show('search', { cut: true }); fit(sStage, S.pan);
  S.allowed = new Set(Object.keys(CLUES));
  $('#markers').innerHTML = ''; [...found].forEach((id, i) => placeMarker(id, i + 1));
  search.classList.add('off', 'torch'); $('#vf').classList.add('on'); vfDot.classList.add('on');
  if (!S.bx) setBeam(sStage._w / 2, sStage._h * .6);
  A.drone(true); A.rain(.12); S.live = true; S.lastHit = performance.now();
  await hunt(Object.keys(CLUES).length);
  S.live = false; A.drone(false); mark('allClues');
  await drama(async () => {
    await sleep(600);
    await say('Jo', 'Bag it all. Let\'s see what the phone says.');
  });
}

/* ---------- 8. 拼碎屏手机 ---------- */
async function scenePhone() {
  show('phone'); fit($('#phoneStage')); A.rain(.06);
  const scr = $('#phScreen'); scr.querySelectorAll('.shard').forEach(s => s.remove()); $('#phLit').classList.remove('on');
  const parts = [
    { cp: 'polygon(0 0, 62% 0, 44% 38%, 0 52%)', x: -78, y: -96, r: -14 },
    { cp: 'polygon(62% 0, 100% 0, 100% 64%, 55% 58%, 44% 38%)', x: 84, y: -40, r: 12, demo: true },
    { cp: 'polygon(0 52%, 44% 38%, 55% 58%, 100% 64%, 100% 100%, 0 100%)', x: -26, y: 150, r: 8 },
  ];
  const els = parts.map(p => {
    const s = document.createElement('div'); s.className = 'shard'; s.style.clipPath = s.style.webkitClipPath = p.cp;
    s.style.transform = `translate(${p.x}px,${p.y}px) rotate(${p.r}deg)`; scr.appendChild(s); p.el = s; return s;
  });
  window.__parts = parts;
  await sleep(1000);
  // Jo 先放好一块（示范）
  const demo = parts.find(p => p.demo); demo.el.style.transition = 'transform 1.1s cubic-bezier(.4,0,.2,1)';
  demo.el.style.transform = 'none'; await sleep(1100); demo.el.classList.add('set'); demo.set = true; A.snap(); demo.el.style.transition = '';
  mark('phoneStart');
  await new Promise(res => {
    parts.filter(p => !p.set).forEach(p => {
      let on = false, sx = 0, sy = 0, bx = p.x, by = p.y;
      p.el.addEventListener('pointerdown', e => { if (p.set) return; on = true; sx = e.clientX; sy = e.clientY; bx = p.x; by = p.y; p.el.classList.add('drag'); p.el.setPointerCapture?.(e.pointerId); e.stopPropagation(); });
      p.el.addEventListener('pointermove', e => { if (!on) return; p.x = bx + e.clientX - sx; p.y = by + e.clientY - sy; p.el.style.transform = `translate(${p.x}px,${p.y}px) rotate(${p.r * .6}deg)`; });
      const up = () => {
        if (!on) return; on = false; p.el.classList.remove('drag');
        if (Math.hypot(p.x, p.y) < 34) { p.set = true; p.x = p.y = 0; p.el.style.transform = 'none'; p.el.classList.add('set'); A.snap(); if (parts.every(q => q.set)) res(); }
        else p.el.style.transform = `translate(${p.x}px,${p.y}px) rotate(${p.r}deg)`;
      };
      p.el.addEventListener('pointerup', up); p.el.addEventListener('pointercancel', up);
    });
  });
  mark('phoneDone'); await sleep(350); A.buzz(); $('#phLit').classList.add('on');
  await drama(async () => {
    await sleep(2400);
    await say('Jo', '23:41. Eleven minutes before his heart stopped.', { top: true, hold: 1600 });
  });
}

/* ---------- 9. 案情板：证据都指向 Walter，Jo 结案；只有玩家把 Ruby 的东西钉到她身上 ---------- */
async function sceneBoard() {
  const st = $('#boardStage'); show('board'); fit(st); A.rain(.05);
  await sleep(60); cropAll(st);
  const ev = $('#evid'); ev.innerHTML = ''; $('#strings').innerHTML = '';
  const items = [
    { id: 'boot', to: 'walter', x: 10, y: 60 }, { id: 'casing', to: 'walter', x: 30, y: 61 },
    { id: 'heel', to: 'ruby', x: 51, y: 60 }, { id: 'glass', to: 'ruby', x: 71, y: 61 },
    { id: 'pearls', to: 'ruby', x: 40, y: 75 },
  ];
  const sus = { ruby: $('#pRuby'), walter: $('#pWalter') }; const count = { ruby: 0, walter: 0 };
  items.forEach((it, i) => {
    const e = document.createElement('div'); e.className = 'ev'; e.style.left = it.x + '%'; e.style.top = it.y + '%';
    e.style.transform = `rotate(${[-5, 3, -2, 6, -3][i]}deg)`;
    const c = CLUES[it.id]; e.innerHTML = `<div class="crop" data-img="s4-living" data-cx="${c.x}" data-cy="${c.y}" data-f="${c.f}"></div>`;
    ev.appendChild(e); it.el = e;
  });
  cropAll(st);
  const pinTo = it => {   // 钉到嫌犯照片下面，拉红线。Walter 是 Jo 认的实线；Ruby 是玩家自己的虚线
    const p = sus[it.to], n = count[it.to]++;
    const px = parseFloat(p.style.left), py = parseFloat(p.style.top);
    it.el.style.left = (px + (n % 2 ? 15 : -2)) + '%'; it.el.style.top = (py + 19 + Math.floor(n / 2) * 13 + (n % 2) * 2) + '%';
    it.el.style.transform = `rotate(${n % 2 ? 5 : -4}deg) scale(.82)`; it.el.classList.add('done'); it.done = true; A.pin();
    setTimeout(() => {
      const sv = $('#strings'), r = st.getBoundingClientRect(), a = p.getBoundingClientRect(), b = it.el.getBoundingClientRect();
      const l = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      l.setAttribute('x1', a.left + a.width / 2 - r.left); l.setAttribute('y1', a.top - r.top);
      l.setAttribute('x2', b.left + b.width / 2 - r.left); l.setAttribute('y2', b.top + 4 - r.top);
      if (it.to === 'ruby') { l.setAttribute('stroke-dasharray', '5 6'); l.style.opacity = '.7'; }
      sv.appendChild(l);
    }, 480);
  };
  await sleep(1100);
  pinTo(items[0]); await sleep(700);   // Jo 示范：鞋印 → Walter
  aside('Jo', 'The mud is his.');
  mark('boardStart');
  let rubyPins = 0;
  await new Promise(res => {
    items.filter(it => !it.done).forEach(it => {
      const e = it.el; let on = false, sx = 0, sy = 0, l0 = 0, t0 = 0;
      e.addEventListener('pointerdown', ev2 => {
        if (it.done) return; on = true; sx = ev2.clientX; sy = ev2.clientY; l0 = e.offsetLeft; t0 = e.offsetTop;
        e.classList.add('drag'); e.setPointerCapture?.(ev2.pointerId);
      });
      e.addEventListener('pointermove', ev2 => {
        if (!on) return; e.style.left = (l0 + ev2.clientX - sx) + 'px'; e.style.top = (t0 + ev2.clientY - sy) + 'px';
        const over = hitSus(ev2); Object.entries(sus).forEach(([k, p]) => p.classList.toggle('hot', k === over));
      });
      const up = ev2 => {
        if (!on) return; on = false; e.classList.remove('drag'); Object.values(sus).forEach(p => p.classList.remove('hot'));
        const over = hitSus(ev2);
        if (over === it.to) {
          pinTo(it);
          if (it.id === 'casing') aside('Jo', 'His gun. He said so himself.');
          if (it.to === 'ruby' && ++rubyPins === 1) aside('Jo', 'Her things. She practically lived here.');   // Jo 不当回事
          if (items.every(q => q.done)) res(); return;
        }
        if (over) { sus[over].classList.remove('no'); void sus[over].offsetWidth; sus[over].classList.add('no'); A.softShutter(); aside('Jo', 'Look again.'); }
        e.style.left = it.x + '%'; e.style.top = it.y + '%';
      };
      e.addEventListener('pointerup', up); e.addEventListener('pointercancel', up);
    });
  });
  function hitSus(ev2) {
    for (const [k, p] of Object.entries(sus)) {
      const r = p.getBoundingClientRect(), m = 18;
      if (ev2.clientX > r.left - m && ev2.clientX < r.right + m && ev2.clientY > r.top - m && ev2.clientY < r.bottom + m * 3) return k;
    }
    return null;
  }
  mark('boardDone');
  await drama(async () => {
    await sleep(700);
    await say('Jo', 'His boots. His gun. His confession.');
    await say('Jo', 'Case closed. Go home, detective.', { hold: 1400 });
  });
  hideSub();
  // 没有字：Jo 走了，镜头停在 Ruby 的照片上，一声心跳
  sus.ruby.animate([{ transform: 'rotate(-2deg) scale(1)' }, { transform: 'rotate(-2deg) scale(1.08)' }], { duration: 2200, easing: 'ease-out', fill: 'forwards' });
  sus.walter.animate([{ opacity: 1 }, { opacity: .55 }], { duration: 2200, fill: 'forwards' });
  await sleep(900); A.heart(); await sleep(1500);
}

/* ---------- 10. 结尾 + 登录占位 ---------- */
async function sceneEnd() {
  show('end'); A.rain(.08); $('#sheet').classList.remove('on'); $('#soon').classList.remove('on');
  await sleep(700); $('#endBox').classList.add('on'); await sleep(900); A.stamp(); mark('end');
  await sleep(1800); $('#sheet').classList.add('on');
  $('#sheet').querySelectorAll('.sb').forEach(b => b.onclick = () => { $('#sheet').classList.remove('on'); setTimeout(() => $('#soon').classList.add('on'), 350); });
  $('#replay').onclick = () => location.href = location.pathname + (Q.has('diag') ? '?diag' : '');
}

window.__dbg = { HAND, BOOTS, CLUES, S, sStage, filmStage, found }; window.__clip = clipT; window.__blobs = blobs;   // 给自动试玩脚本用

/* ---------- 流程 ---------- */
const FLOW = [
  ['desk', sceneDesk],
  ['call', sceneCall], ['jo', sceneJo], ['photo', scenePhoto], ['tower', sceneTower], ['hand', sceneHand],
  ['search', sceneSearch1], ['walter', sceneWalter], ['search2', sceneSearch2], ['phone', scenePhone], ['board', sceneBoard], ['end', sceneEnd],
];
(async () => {
  const start = Math.max(0, FLOW.findIndex(f => f[0] === Q.get('t')));
  if (start > FLOW.findIndex(f => f[0] === 'search')) ['boot', 'pearls', 'heel'].forEach(id => found.add(id));
  if (start > FLOW.findIndex(f => f[0] === 'search2')) Object.keys(CLUES).forEach(id => found.add(id));
  for (const [name, fn] of FLOW.slice(start)) { window.__scene = name; await fn(); }
})();
