'use strict';
/* SCENE CASE 脚本页
   数据放在 GitHub 仓库 kxun505-505/scene-case 的 script-data 分支（不是网站发布用的 main），
   每次保存 = 一次提交，历史就是这个分支的提交记录。
   读：不用登录（GitHub 公开接口，每小时 60 次）。写：需要在 ⚙ 里填一次 GitHub token（只存在这台设备）。
   提交说明以「用户：」开头 = 你改的；以「Kiro：」开头 = Kiro 推敲后改的。 */

const OWNER = 'kxun505-505', REPO = 'scene-case', BRANCH = 'script-data';
const API = `https://api.github.com/repos/${OWNER}/${REPO}`;
const RAW = `https://raw.githubusercontent.com/${OWNER}/${REPO}/${BRANCH}/`;
const MEDIA = '../';                     // 视频、图片在网站根目录（vid/、img/）
const $ = s => document.querySelector(s);
const main = $('#main');

const st = { index: null, files: {}, view: 'ep', ep: null, editing: false, draft: null, hist: { file: null, list: [], sel: null } };

/* ---------- 小工具 ---------- */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clone = o => JSON.parse(JSON.stringify(o));
function toast(t, ms = 2200) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), ms); }
const tok = () => localStorage.getItem('sc-token') || '';
function b64dec(b) { const bin = atob(b.replace(/\s/g, '')); return new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0))); }
function b64enc(s) { const u = new TextEncoder().encode(s); let bin = ''; for (let i = 0; i < u.length; i += 0x8000) bin += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(bin); }
function getAt(o, path) { return path.reduce((a, k) => a == null ? a : a[k], o); }
function setAt(o, path, v) { const last = path[path.length - 1]; getAt(o, path.slice(0, -1))[last] = v; }
const P = s => s.split('.').map(k => /^\d+$/.test(k) ? +k : k);

/* ---------- GitHub ---------- */
async function gh(path, opt = {}) {
  const h = { Accept: 'application/vnd.github+json', ...(opt.headers || {}) };
  if (tok()) h.Authorization = 'Bearer ' + tok();
  const r = await fetch(API + path, { ...opt, headers: h, cache: 'no-store' });
  if (!r.ok) { const e = new Error(`GitHub ${r.status}`); e.status = r.status; try { e.body = await r.json(); } catch (_) {} throw e; }
  return r.status === 204 ? null : r.json();
}
async function load(file, ref = BRANCH) {
  try {
    const j = await gh(`/contents/${file}?ref=${encodeURIComponent(ref)}`);
    return { data: JSON.parse(b64dec(j.content)), sha: j.sha };
  } catch (e) {
    if (ref !== BRANCH || e.status !== 403) throw e;   // 公开接口次数用完：退回 raw（有几分钟缓存）
    const r = await fetch(RAW + file + '?t=' + Date.now()); if (!r.ok) throw e;
    return { data: await r.json(), sha: null };
  }
}
async function saveFile(file, data, msg) {
  if (!tok()) { settings(true); throw new Error('先在设置里填 token'); }
  const cur = st.files[file];
  const body = { message: msg, content: b64enc(JSON.stringify(data, null, 2) + '\n'), branch: BRANCH };
  if (cur?.sha) body.sha = cur.sha;
  const j = await gh(`/contents/${file}`, { method: 'PUT', body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } });
  st.files[file] = { data, sha: j.content.sha, last: { msg, date: j.commit.committer?.date || new Date().toISOString() } };
  return j;
}
async function lastCommit(file) {
  const l = await gh(`/commits?sha=${BRANCH}&path=${encodeURIComponent(file)}&per_page=1`);
  return l[0] ? { msg: l[0].commit.message, date: l[0].commit.committer.date } : null;
}
const byUser = m => /^用户[:：]/.test(m || '');

/* ---------- 启动 ---------- */
async function boot() {
  try {
    st.index = (await load('index.json')).data;
    const files = [...st.index.episodes.map(e => e.file), st.index.characters];
    await Promise.all(files.map(async f => { st.files[f] = await load(f); }));
    st.ep = new URLSearchParams(location.search).get('ep') || st.index.episodes[0].file;
    files.forEach(f => lastCommit(f).then(c => { st.files[f].last = c; renderEps(); if (st.view === 'ep' && f === st.ep && !st.editing) render(); }).catch(() => {}));
    render();
  } catch (e) { main.innerHTML = `<p class="muted">载入失败：${esc(e.message)}。刷新再试。</p>`; }
}

/* ---------- 顶部 ---------- */
$('#tabs').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (st.editing && !confirm('还没保存，放弃修改？')) return;
  stopEdit(); st.view = b.dataset.v; render();
});
$('#gear').addEventListener('click', () => settings());
function renderEps() {
  const box = $('#eps');
  if (st.view !== 'ep' || !st.index) { box.innerHTML = ''; return; }
  box.innerHTML = st.index.episodes.map(e => {
    const pend = byUser(st.files[e.file]?.last?.msg);
    return `<button data-f="${esc(e.file)}" class="${e.file === st.ep ? 'on' : ''}">第 ${e.no} 集${pend ? '<i class="dot" title="有新修改，待推敲"></i>' : ''}</button>`;
  }).join('');
}
$('#eps').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (st.editing && !confirm('还没保存，放弃修改？')) return;
  stopEdit(); st.ep = b.dataset.f; history.replaceState(null, '', '?ep=' + encodeURIComponent(st.ep)); render(); scrollTo(0, 0);
});

function render() {
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.v === st.view));
  renderEps();
  $('#edit').style.display = st.view === 'hist' ? 'none' : '';
  if (st.view === 'ep') main.innerHTML = epHTML(st.editing ? st.draft : st.files[st.ep].data, st.editing, st.files[st.ep].last);
  else if (st.view === 'chars') main.innerHTML = charsHTML(st.editing ? st.draft : st.files[st.index.characters].data, st.editing);
  else renderHist();
  if (st.editing) main.querySelectorAll('textarea').forEach(grow);
}

/* ---------- 剧集 ---------- */
const STATUS = ['未开始', '写作中', '待推敲', '已推敲', '出图中', '已出片', '要重出'];
const pillCls = s => s === '已出片' ? 'done' : (s === '要重出' || s === '待推敲') ? 'redo' : '';
function thumb(img, vid, cap, wide) {
  if (!img && !vid) return '';
  const bg = img ? `style="background-image:url('${esc(MEDIA + img)}')"` : '';
  return `<button class="thumb${wide ? ' wide' : ''}" ${bg} data-vid="${esc(vid || '')}" data-img="${esc(img || '')}" data-cap="${esc(cap || '')}">
    ${vid ? '<span class="play">▶</span>' : ''}<span class="cap">${vid ? '视频' : '首帧'}</span></button>`;
}
function fld(label, v) { return v ? `<div class="f"><b>${label}</b><div>${esc(v)}</div></div>` : ''; }
function epHTML(ep, ed, last) {
  if (!ep) return '';
  if (ed) return epEditHTML(ep);
  const pend = byUser(last?.msg) ? `<span class="pend">你改过，等 Kiro 推敲</span>` : '';
  return `<h1><small>第 ${ep.no} 集</small>${esc(ep.title)}</h1>${pend}
    <p class="logline">${esc(ep.logline)}</p>
    ${ep.shots.map(s => s.kind === 'play' ? `
      <div class="card play"><div class="chead"><span class="id">${esc(s.id)}</span><span class="ctitle">玩：${esc(s.title)}</span></div>
        ${fld('玩家做什么', s.scene)}${fld('线索 / 反馈', s.notes)}
        ${lines(s.lines)}</div>` : `
      <div class="card"><div class="chead"><span class="id">${esc(s.id)}</span><span class="ctitle">${esc(s.title)}</span>
          <span class="pill ${pillCls(s.status)}">${esc(s.status || '')}</span><span class="dur">${s.dur ? esc(s.dur) + 's' : ''}</span></div>
        <div class="media">${thumb(s.firstFrame, s.video, s.id + ' ' + s.title)}
          <div class="minfo">${fld('情景', s.scene)}${fld('镜头', s.camera)}${fld('声音', s.sound)}</div></div>
        ${lines(s.lines)}${fld('备注', s.notes)}
        ${s.imagePrompt ? `<details><summary>首帧出图提示词（Codex）</summary><pre>${esc(s.imagePrompt)}</pre></details>` : ''}
        ${s.videoPrompt ? `<details><summary>视频提示词（Wan）</summary><pre>${esc(s.videoPrompt)}</pre></details>` : ''}
      </div>`).join('')}`;
}
function lines(ls) {
  if (!ls?.length) return '';
  return `<div class="lines">${ls.map(l => `<div class="ln"><div class="who">${esc(l.who)}</div><div class="txt">${esc(l.text)}</div>
    ${l.zh ? `<div class="zh">${esc(l.zh)}</div>` : ''}${l.situation ? `<div class="sit">${esc(l.situation)}</div>` : ''}</div>`).join('')}</div>`;
}
const ta = (path, v, cls = '') => `<textarea class="${cls}" data-p="${path}" rows="1">${esc(v)}</textarea>`;
const inp = (path, v) => `<input data-p="${path}" value="${esc(v)}">`;
function epEditHTML(ep) {
  return `<div class="ed"><label>第几集</label>${inp('no', ep.no)}<label>标题</label>${inp('title', ep.title)}
    <label>这一集讲什么</label>${ta('logline', ep.logline)}
    ${ep.shots.map((s, i) => `<div class="card ${s.kind === 'play' ? 'play' : ''}">
      <div class="row"><div><label>编号</label>${inp(`shots.${i}.id`, s.id)}</div>
        <div><label>类型</label><select data-p="shots.${i}.kind"><option value="video"${s.kind !== 'play' ? ' selected' : ''}>剧情视频</option><option value="play"${s.kind === 'play' ? ' selected' : ''}>玩法</option></select></div>
        ${s.kind === 'play' ? '' : `<div><label>秒数</label>${inp(`shots.${i}.dur`, s.dur)}</div>`}</div>
      <label>标题</label>${inp(`shots.${i}.title`, s.title)}
      ${s.kind === 'play' ? `<label>玩家做什么</label>${ta(`shots.${i}.scene`, s.scene)}<label>线索 / 反馈</label>${ta(`shots.${i}.notes`, s.notes)}` : `
        <label>状态</label><select data-p="shots.${i}.status">${STATUS.map(x => `<option${x === s.status ? ' selected' : ''}>${x}</option>`).join('')}</select>
        <div class="media">${thumb(s.firstFrame, s.video, s.id)}<div class="minfo">
          <label>情景</label>${ta(`shots.${i}.scene`, s.scene)}<label>镜头</label>${ta(`shots.${i}.camera`, s.camera)}<label>声音</label>${ta(`shots.${i}.sound`, s.sound)}</div></div>`}
      ${(s.lines || []).map((l, j) => `<div class="ln"><label>角色</label>${inp(`shots.${i}.lines.${j}.who`, l.who)}
          <label>台词（英文，屏幕字幕）</label>${ta(`shots.${i}.lines.${j}.text`, l.text, 'txt')}
          <label>中文意思</label>${ta(`shots.${i}.lines.${j}.zh`, l.zh)}
          <label>情景说明（说这句时在发生什么）</label>${ta(`shots.${i}.lines.${j}.situation`, l.situation)}
          <div class="tools"><button data-a="up" data-p="shots.${i}.lines" data-i="${j}">上移</button><button data-a="down" data-p="shots.${i}.lines" data-i="${j}">下移</button>
            <button class="del" data-a="del" data-p="shots.${i}.lines" data-i="${j}">删这句</button></div></div>`).join('')}
      <button class="add" data-a="addLine" data-p="shots.${i}.lines">＋ 加一句对话</button>
      ${s.kind === 'play' ? '' : `<label>备注</label>${ta(`shots.${i}.notes`, s.notes)}
        <details><summary>首帧出图提示词（Codex，可不改，Kiro 会按剧情重写）</summary>${ta(`shots.${i}.imagePrompt`, s.imagePrompt, 'mono')}</details>
        <details><summary>视频提示词（Wan，可不改）</summary>${ta(`shots.${i}.videoPrompt`, s.videoPrompt, 'mono')}</details>`}
      <div class="tools"><button data-a="up" data-p="shots" data-i="${i}">整段上移</button><button data-a="down" data-p="shots" data-i="${i}">整段下移</button>
        <button class="del" data-a="del" data-p="shots" data-i="${i}">删掉这段</button></div>
    </div>`).join('')}
    <button class="add" data-a="addShot" data-p="shots">＋ 加一段剧情视频</button>
    <button class="add" data-a="addPlay" data-p="shots">＋ 加一段玩法</button></div>`;
}

/* ---------- 人设 ---------- */
function charsHTML(cs, ed) {
  if (!cs) return '';
  if (ed) return `<div class="ed"><h1>人设</h1>${cs.characters.map((c, i) => `<div class="card">
      <div class="row"><div><label>名字</label>${inp(`characters.${i}.name`, c.name)}</div><div><label>年龄</label>${inp(`characters.${i}.age`, c.age)}</div></div>
      <label>身份</label>${ta(`characters.${i}.role`, c.role)}
      <div class="media">${thumb(c.refImg, '', c.name, true)}<div class="minfo"><label>长相 / 穿着</label>${ta(`characters.${i}.look`, c.look)}</div></div>
      <label>性格</label>${ta(`characters.${i}.personality`, c.personality)}
      <label>说话声音</label>${ta(`characters.${i}.voice`, c.voice)}
      <label>在案子里的作用 / 秘密</label>${ta(`characters.${i}.secret`, c.secret)}
      <label>备注</label>${ta(`characters.${i}.notes`, c.notes)}
      <details><summary>设定图提示词（Codex）</summary>${ta(`characters.${i}.imagePrompt`, c.imagePrompt, 'mono')}</details>
      <div class="tools"><button data-a="up" data-p="characters" data-i="${i}">上移</button><button data-a="down" data-p="characters" data-i="${i}">下移</button>
        <button class="del" data-a="del" data-p="characters" data-i="${i}">删掉这个人</button></div></div>`).join('')}
    <button class="add" data-a="addChar" data-p="characters">＋ 加一个人物</button></div>`;
  return `<h1>人设</h1>${cs.characters.map(c => `<div class="card"><div class="char">${thumb(c.refImg, '', c.name, true)}
      <div class="minfo"><div class="who2">${esc(c.name)} <span class="muted">${esc(c.age)}</span></div><div>${esc(c.role)}</div>
        ${c.status ? `<span class="pill ${pillCls(c.status)}">${esc(c.status)}</span>` : ''}</div></div>
      ${fld('长相 / 穿着', c.look)}${fld('性格', c.personality)}${fld('说话声音', c.voice)}${fld('在案子里的作用 / 秘密', c.secret)}${fld('备注', c.notes)}
      ${c.imagePrompt ? `<details><summary>设定图提示词（Codex）</summary><pre>${esc(c.imagePrompt)}</pre></details>` : ''}</div>`).join('')}`;
}

/* ---------- 编辑 ---------- */
const curFile = () => st.view === 'chars' ? st.index.characters : st.ep;
function grow(t) { t.style.height = 'auto'; t.style.height = t.scrollHeight + 2 + 'px'; }
$('#edit').addEventListener('click', () => {
  if (!tok()) { settings(true); return; }
  st.editing = true; st.draft = clone(st.files[curFile()].data); document.body.classList.add('editing'); render();
});
function stopEdit() { st.editing = false; st.draft = null; document.body.classList.remove('editing'); }
$('#cancel').addEventListener('click', () => { if (confirm('放弃这次修改？')) { stopEdit(); render(); } });
main.addEventListener('input', e => {
  const p = e.target.dataset.p; if (!p || !st.editing) return;
  let v = e.target.value; if (['no', 'age'].includes(p.split('.').pop()) && /^\d+$/.test(v)) v = +v;
  setAt(st.draft, P(p), v); if (e.target.tagName === 'TEXTAREA') grow(e.target);
});
main.addEventListener('change', e => { if (st.editing && e.target.tagName === 'SELECT' && e.target.dataset.p.endsWith('.kind')) render(); });
main.addEventListener('click', e => {
  const t = e.target.closest('.thumb'); if (t) { preview(t.dataset.vid, t.dataset.img, t.dataset.cap); return; }
  const b = e.target.closest('button[data-a]'); if (!b || !st.editing) return;
  const arr = getAt(st.draft, P(b.dataset.p)) || (setAt(st.draft, P(b.dataset.p), []), getAt(st.draft, P(b.dataset.p)));
  const i = +b.dataset.i;
  switch (b.dataset.a) {
    case 'up': if (i > 0) [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]]; break;
    case 'down': if (i < arr.length - 1) [arr[i + 1], arr[i]] = [arr[i], arr[i + 1]]; break;
    case 'del': if (!confirm('确定删掉？')) return; arr.splice(i, 1); break;
    case 'addLine': arr.push({ who: '', text: '', zh: '', situation: '' }); break;
    case 'addShot': arr.push({ id: 'V' + arr.filter(s => s.kind !== 'play').length, kind: 'video', title: '', status: '未开始', dur: 5, scene: '', camera: '', sound: '', lines: [] }); break;
    case 'addPlay': arr.push({ id: 'P' + (arr.filter(s => s.kind === 'play').length + 1), kind: 'play', title: '', scene: '', notes: '', lines: [] }); break;
    case 'addChar': arr.push({ id: 'new' + Date.now() % 1e5, name: '', age: '', role: '', look: '', personality: '', voice: '', secret: '', notes: '' }); break;
  }
  const y = scrollY; render(); scrollTo(0, y);
});
$('#save').addEventListener('click', async () => {
  const file = curFile();
  if (JSON.stringify(st.draft) === JSON.stringify(st.files[file].data)) { toast('没有改动'); return; }
  const note = prompt('这次改了什么？（一句话，会写进历史）', '');
  if (note === null) return;
  const b = $('#save'); b.disabled = true; b.textContent = '保存中…';
  try {
    await saveFile(file, st.draft, `用户：${note.trim() || '修改' + (st.view === 'chars' ? '人设' : '第 ' + st.draft.no + ' 集')}`);
    stopEdit(); render(); toast('已保存。跟 Kiro 说一声「脚本改了」', 3500);
  } catch (e) {
    if (e.status === 409 || e.status === 422) { toast('刚才别处也改过。已重新载入，你的改动还在，再点保存', 4500); st.files[file] = { ...(await load(file)), last: st.files[file].last }; }
    else if (e.status === 401 || e.status === 403 || e.status === 404) { toast('token 没有写权限，检查设置', 4000); settings(true); }
    else toast('保存失败：' + e.message, 4000);
  } finally { b.disabled = false; b.textContent = '保存'; }
});

/* ---------- 预览 ---------- */
const modal = $('#modal'), mbox = $('#mbox');
function openModal(html, cls = '') { mbox.className = 'box ' + cls; mbox.innerHTML = html; modal.classList.add('on'); }
function closeModal() { modal.classList.remove('on'); mbox.innerHTML = ''; }
modal.addEventListener('click', e => { if (e.target === modal || e.target.closest('[data-close]')) closeModal(); });
function preview(vid, img, cap) {
  if (vid) openModal(`<video src="${esc(MEDIA + vid)}" poster="${esc(img ? MEDIA + img : '')}" controls autoplay playsinline></video><div class="vt">${esc(cap)} · 点外面关闭</div>`, 'vid');
  else if (img) openModal(`<img src="${esc(MEDIA + img)}" alt=""><div class="vt">${esc(cap)} · 点外面关闭</div>`, 'vid');
}

/* ---------- 设置 ---------- */
function settings(need) {
  openModal(`<h3>GitHub token</h3>
    <p class="muted">${need ? '修改和保存需要 token。' : ''}只用填一次，存在这台设备上，不会上传到别处。</p>
    <ol><li>打开 <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">新建 token</a></li>
      <li>Repository access 选 Only select repositories → <b>scene-case</b></li>
      <li>Permissions → Contents 选 <b>Read and write</b></li><li>生成后复制，粘到下面</li></ol>
    <input id="tk" placeholder="github_pat_…" value="${esc(tok())}" autocomplete="off" autocapitalize="off" spellcheck="false">
    <div class="acts"><button class="ghost" data-close>关闭</button><button class="primary" id="tkSave">保存并测试</button></div>`);
  $('#tkSave').onclick = async () => {
    const v = $('#tk').value.trim(); if (v) localStorage.setItem('sc-token', v); else localStorage.removeItem('sc-token');
    if (!v) { closeModal(); return; }
    try { const r = await gh(''); if (r.permissions?.push) { toast('可以保存了'); closeModal(); } else toast('这个 token 没有写权限', 3500); }
    catch (e) { toast('token 不对：' + e.message, 3500); }
  };
}

/* ---------- 历史 ---------- */
const LABEL = { no: '集号', title: '标题', logline: '简介', id: '编号', kind: '类型', status: '状态', dur: '秒数', scene: '情景', camera: '镜头', sound: '声音',
  notes: '备注', who: '角色', text: '台词', zh: '中文', situation: '情景说明', imagePrompt: '出图提示词', videoPrompt: '视频提示词', firstFrame: '首帧图', video: '视频',
  name: '名字', age: '年龄', role: '身份', look: '长相', personality: '性格', voice: '声音', secret: '作用 / 秘密', refImg: '设定图' };
function flat(o, pre = [], out = {}) {
  if (o && typeof o === 'object') { for (const k of Object.keys(o)) flat(o[k], [...pre, k], out); if (Array.isArray(o) && !o.length) out[pre.join('.')] = ''; }
  else out[pre.join('.')] = o == null ? '' : String(o);
  return out;
}
function label(path, a, b) {
  const p = P(path), out = []; let cur = b ?? a;
  for (let i = 0; i < p.length; i++) {
    const k = p[i], next = cur?.[k];
    if (typeof k === 'number') {
      const par = p[i - 1];
      if (par === 'shots') out.push(next?.id || (getAt(a, p.slice(0, i + 1))?.id) || `第 ${k + 1} 段`);
      else if (par === 'characters') out.push(next?.name || getAt(a, p.slice(0, i + 1))?.name || `第 ${k + 1} 人`);
      else if (par === 'lines') out.push(`第 ${k + 1} 句`);
      else out.push(k + 1);
    } else if (!['shots', 'lines', 'characters'].includes(k)) out.push(LABEL[k] || k);
    cur = next;
  }
  return out.join(' · ');
}
function diffHTML(a, b) {
  const fa = flat(a || {}), fb = flat(b || {}), keys = [...new Set([...Object.keys(fa), ...Object.keys(fb)])];
  const ch = keys.filter(k => (fa[k] ?? '') !== (fb[k] ?? ''));
  if (!ch.length) return '<p class="muted">内容没有变化。</p>';
  return ch.map(k => `<div class="dl"><b>${esc(label(k, a, b))}</b>${fa[k] ? `<div class="o">${esc(fa[k])}</div>` : ''}${fb[k] ? `<div class="n">${esc(fb[k])}</div>` : ''}</div>`).join('');
}
function fileName(f) { if (f === st.index.characters) return '人设'; const e = st.index.episodes.find(x => x.file === f); return e ? `第 ${e.no} 集 · ${e.title}` : f; }
async function renderHist() {
  const H = st.hist; H.file = H.file || st.ep;
  const opts = [...st.index.episodes.map(e => e.file), st.index.characters].map(f => `<option value="${esc(f)}"${f === H.file ? ' selected' : ''}>${esc(fileName(f))}</option>`).join('');
  main.innerHTML = `<h1>历史</h1><select class="hsel" id="hf">${opts}</select><div id="hl"><p class="muted">载入中…</p></div>`;
  $('#hf').onchange = e => { H.file = e.target.value; H.sel = null; H.list = []; renderHist(); };
  try {
    if (!H.list.length || H.list.file !== H.file) { H.list = await gh(`/commits?sha=${BRANCH}&path=${encodeURIComponent(H.file)}&per_page=60`); H.list.file = H.file; }
    $('#hl').innerHTML = H.list.map((c, i) => {
      const m = c.commit.message, u = byUser(m), d = new Date(c.commit.committer.date);
      return `<button class="cm${H.sel === i ? ' on' : ''}" data-i="${i}"><span class="who3${u ? ' u' : ''}">${u ? '你' : 'Kiro'}</span>
        <span class="when">${d.toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
        <span class="msg">${esc(m.replace(/^(用户|Kiro)[:：]\s*/, ''))}</span></button>${H.sel === i ? '<div id="hd" class="diff"><p class="muted">对比中…</p></div>' : ''}`;
    }).join('') || '<p class="muted">还没有记录。</p>';
    $('#hl').onclick = e => { const b = e.target.closest('.cm'); if (b) { H.sel = H.sel === +b.dataset.i ? null : +b.dataset.i; renderHist(); } };
    if (H.sel != null) showDiff(H.sel);
  } catch (e) { $('#hl').innerHTML = `<p class="muted">载入失败：${esc(e.message)}</p>`; }
}
async function showDiff(i) {
  const H = st.hist, c = H.list[i], prev = H.list[i + 1];
  const [a, b] = await Promise.all([prev ? load(H.file, prev.sha).then(x => x.data).catch(() => null) : null, load(H.file, c.sha).then(x => x.data)]);
  const hd = $('#hd'); if (!hd) return;
  hd.innerHTML = `<div class="muted" style="font-size:13px">${prev ? '和上一版比：红色是删掉的，绿色是新的' : '第一版'}</div>${prev ? diffHTML(a, b) : ''}
    <div class="tools"><button data-a2="view">看这一版全文</button>${i ? '<button data-a2="restore">恢复到这一版</button>' : ''}</div>`;
  hd.onclick = async e => {
    const x = e.target.closest('[data-a2]'); if (!x) return; e.stopPropagation();
    if (x.dataset.a2 === 'view') openModal((H.file === st.index.characters ? charsHTML(b) : epHTML(b)) + '<div class="acts"><button class="ghost" data-close>关闭</button></div>');
    else if (confirm('把当前内容恢复成这一版？（会新记一条历史，不会删掉别的）')) {
      try { st.files[H.file] = { ...st.files[H.file], ...(await load(H.file)) }; await saveFile(H.file, b, `用户：恢复到 ${new Date(c.commit.committer.date).toLocaleString('zh-CN')} 那一版`); H.list = []; H.sel = null; toast('已恢复'); renderHist(); }
      catch (err) { toast('恢复失败：' + err.message, 3500); }
    }
  };
}

boot();
