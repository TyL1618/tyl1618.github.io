#!/usr/bin/env node
// 產生 x/index.html：小網頁專區的總覽頁（零相依，Node 18+）
//
//   node tools/build-x-index.mjs
//
// 掃描 x/ 底下每個資料夾的 index.html（略過底線開頭的資料夾），標題取自 <title>。
// 說明、分類、日期、是否隱藏寫在 x/_index.json（底線開頭，Jekyll 不輸出，線上看不到）：
//   { "<資料夾>": { "desc": "一句話說明", "tag": "分類", "date": "YYYY-MM-DD", "hidden": true } }
// hidden: true 的頁面不會出現在總覽（含客戶或私人內容的頁面用）。
// nopreview: true 則列在總覽，但縮圖不載入頁面內容（改顯示占位）。
// 沒寫設定的頁面也會列出（用標題，分類「未分類」）。

import { readFileSync, writeFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const xdir = join(root, 'x');
const cfg = existsSync(join(xdir, '_index.json')) ? JSON.parse(readFileSync(join(xdir, '_index.json'), 'utf8')) : {};
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const pages = [];
let hidden = 0;
for (const name of readdirSync(xdir).sort()) {
  if (name.startsWith('_') || name.startsWith('.')) continue;
  const file = join(xdir, name, 'index.html');
  if (!statSync(join(xdir, name)).isDirectory() || !existsSync(file)) continue;
  const c = cfg[name] || {};
  if (c.hidden) { hidden++; continue; }
  const html = readFileSync(file, 'utf8');
  const title = (html.match(/<title>([^<]*)<\/title>/) || [, name])[1].trim();
  const metaDesc = (html.match(/<meta[^>]+(?:name="description"|property="og:description")[^>]+content="([^"]*)"/) || [, ''])[1];
  pages.push({
    name, title,
    desc: c.desc || metaDesc || '',
    tag: c.tag || '未分類',
    nopreview: !!c.nopreview,
    date: c.date || new Date(statSync(file).mtimeMs).toISOString().slice(0, 10),
  });
}
pages.sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));
const tags = [...new Set(pages.map((p) => p.tag))];

const cards = pages.map((p) => `
    <a class="card" href="./${esc(p.name)}/" data-tag="${esc(p.tag)}" data-q="${esc((p.title + ' ' + p.desc + ' ' + p.tag).toLowerCase())}">
      <div class="thumb${p.nopreview ? ' np' : ''}">${p.nopreview ? '<span>不顯示預覽</span>' : `<iframe src="./${esc(p.name)}/" sandbox="" loading="lazy" tabindex="-1" aria-hidden="true" title=""></iframe>`}</div>
      <div class="body">
        <div class="meta"><span class="tag">${esc(p.tag)}</span><time>${esc(p.date)}</time></div>
        <h2>${esc(p.title)}</h2>
        <p>${esc(p.desc)}</p>
        <div class="path">x/${esc(p.name)}/</div>
      </div>
    </a>`).join('\n');

const chips = ['全部', ...tags].map((t, i) => `<button class="chip${i ? '' : ' on'}" data-tag="${i ? esc(t) : ''}">${esc(t)}</button>`).join('');

const out = `<!DOCTYPE html>
<html lang="zh-Hant">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex, nofollow, noarchive">
<meta name="color-scheme" content="light dark">
<title>小網頁專區</title>
<style>
:root{--bg:#f6f5f1;--card:#fff;--ink:#1f2328;--mut:#6b7280;--line:#e4e1d8;--accent:#4f46e5;--soft:#eef0ff;--shadow:0 1px 2px rgba(0,0,0,.05),0 8px 24px -12px rgba(0,0,0,.15)}
@media(prefers-color-scheme:dark){:root{--bg:#121417;--card:#1b1e23;--ink:#e8eaed;--mut:#9aa1ab;--line:#2a2e35;--accent:#8b93ff;--soft:#242850;--shadow:0 1px 2px rgba(0,0,0,.4),0 10px 28px -14px rgba(0,0,0,.7)}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);line-height:1.6;font:15px/1.6 -apple-system,"Noto Sans TC","PingFang TC","Microsoft JhengHei",system-ui,sans-serif;-webkit-font-smoothing:antialiased}
.wrap{max-width:1120px;margin:0 auto;padding:max(44px,env(safe-area-inset-top)) 20px 72px}
header{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:14px;margin-bottom:22px}
h1{margin:0;font-size:30px;letter-spacing:.02em;line-height:1.2}
h1 small{display:block;font-size:12.5px;font-weight:500;letter-spacing:.14em;color:var(--accent);text-transform:uppercase;margin-bottom:6px}
.count{color:var(--mut);font-size:14px}
.count b{color:var(--ink);font-size:20px;font-variant-numeric:tabular-nums}
.tools{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:22px}
.search{flex:1 1 240px;max-width:340px;padding:9px 14px;border-radius:999px;border:1px solid var(--line);background:var(--card);color:var(--ink);font:inherit;outline:none}
.search:focus{border-color:var(--accent);box-shadow:0 0 0 3px var(--soft)}
.chips{display:flex;flex-wrap:wrap;gap:8px}
.chip{border:1px solid var(--line);background:var(--card);color:var(--mut);padding:6px 14px;border-radius:999px;font:inherit;font-size:13.5px;cursor:pointer;transition:.15s}
.chip:hover{color:var(--ink);border-color:var(--accent)}
.chip.on{background:var(--accent);border-color:var(--accent);color:#fff}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(310px,1fr));gap:18px}
.card{display:flex;flex-direction:column;background:var(--card);border:1px solid var(--line);border-radius:16px;overflow:hidden;color:inherit;text-decoration:none;box-shadow:var(--shadow);transition:transform .18s,border-color .18s}
.card:hover{transform:translateY(-3px);border-color:var(--accent)}
.card:focus-visible{outline:3px solid var(--accent);outline-offset:2px}
.thumb{position:relative;aspect-ratio:16/10;overflow:hidden;background:linear-gradient(135deg,var(--soft),var(--bg));border-bottom:1px solid var(--line)}
.thumb.np{display:flex;align-items:center;justify-content:center;color:var(--mut);font-size:13px;letter-spacing:.08em}
.thumb iframe{position:absolute;top:0;left:0;width:1280px;height:800px;border:0;transform-origin:0 0;pointer-events:none;background:#fff}
.body{padding:14px 16px 16px;display:flex;flex-direction:column;gap:6px;flex:1}
.meta{display:flex;justify-content:space-between;align-items:center;font-size:12.5px;color:var(--mut)}
.tag{background:var(--soft);color:var(--accent);padding:1px 10px;border-radius:999px;font-weight:600}
h2{margin:2px 0 0;font-size:17.5px;line-height:1.35}
.body p{margin:0;color:var(--mut);font-size:14px;flex:1}
.path{font:12px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:var(--mut);opacity:.8;word-break:break-all}
.empty{display:none;text-align:center;color:var(--mut);padding:60px 0}
.foot{margin-top:40px;color:var(--mut);font-size:12.5px;border-top:1px solid var(--line);padding-top:14px}
@media(prefers-reduced-motion:reduce){.card,.chip{transition:none}.card:hover{transform:none}}
</style>
</head>
<body>
<div class="wrap">
  <header>
    <h1><small>Mini Pages</small>小網頁專區</h1>
    <div class="count"><b id="n">${pages.length}</b> 個頁面</div>
  </header>
  <div class="tools">
    <input class="search" id="q" type="search" placeholder="搜尋標題、說明、分類…" autocomplete="off">
    <div class="chips" id="chips">${chips}</div>
  </div>
  <main class="grid" id="grid">${cards}
  </main>
  <div class="empty" id="empty">沒有符合的頁面</div>
  <p class="foot">此頁由 <code>tools/build-x-index.mjs</code> 依 <code>x/_index.json</code> 產生；不會被搜尋引擎收錄，也不連到個人網站。</p>
</div>
<script>
(function(){
  var cards=[].slice.call(document.querySelectorAll('.card')),q=document.getElementById('q'),tag='',
      n=document.getElementById('n'),empty=document.getElementById('empty');
  function apply(){
    var s=q.value.trim().toLowerCase(),c=0;
    cards.forEach(function(el){
      var ok=(!tag||el.dataset.tag===tag)&&(!s||el.dataset.q.indexOf(s)>-1);
      el.style.display=ok?'':'none'; if(ok)c++;
    });
    n.textContent=c; empty.style.display=c?'none':'block';
  }
  q.addEventListener('input',apply);
  document.getElementById('chips').addEventListener('click',function(e){
    var b=e.target.closest('.chip'); if(!b)return;
    [].forEach.call(document.querySelectorAll('.chip'),function(x){x.classList.toggle('on',x===b)});
    tag=b.dataset.tag; apply();
  });
  function fit(){
    [].forEach.call(document.querySelectorAll('.thumb'),function(t){
      var f=t.firstElementChild; if(!f||f.tagName!=='IFRAME')return; f.style.transform='scale('+(t.clientWidth/1280)+')';
    });
  }
  fit(); addEventListener('resize',fit);
  if(window.ResizeObserver)new ResizeObserver(fit).observe(document.getElementById('grid'));
})();
</script>
</body>
</html>
`;
writeFileSync(join(xdir, 'index.html'), out);
console.log(`已產生 x/index.html：${pages.length} 個頁面` + (hidden ? `，${hidden} 個設為隱藏` : ''));
