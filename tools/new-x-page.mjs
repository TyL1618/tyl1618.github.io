#!/usr/bin/env node
// 在 x/ 專區建立一個新的小網頁（零相依，Node 18+）
//
//   node tools/new-x-page.mjs <英文短名> "<頁面標題>" ["<一句話說明>"] ["<分類>"]
//   例：node tools/new-x-page.mjs quote-abc "報價說明" "給客戶的報價整理" 整理
//
// 會建立 x/<短名>-<4 碼隨機>/index.html（從 x/_template/index.html 複製），
// 登記到 x/_index.json，重新產生 x/index.html 總覽，並印出路徑與網址。
// 隨機碼是為了讓網址不好猜；頁面本身是 noindex、不連到個人網站、不進 sitemap。

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const [name, title, desc = '', tag = '未分類'] = process.argv.slice(2);
if (!name || !title || !/^[a-z0-9][a-z0-9-]*$/.test(name)) {
  console.error('用法：node tools/new-x-page.mjs <英文短名（小寫、數字、-）> "<頁面標題>" ["<說明>"] ["<分類>"]');
  process.exit(1);
}
const alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789';
const rand = Array.from(randomBytes(4), (b) => alphabet[b % alphabet.length]).join('');
const slug = `${name}-${rand}`;
const dir = join(root, 'x', slug);
if (existsSync(dir)) { console.error('已存在：' + dir); process.exit(1); }

const d = new Date();
const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const html = readFileSync(join(root, 'x', '_template', 'index.html'), 'utf8')
  .replaceAll('{{TITLE}}', esc(title))
  .replaceAll('{{DATE}}', date);

mkdirSync(dir, { recursive: true });
writeFileSync(join(dir, 'index.html'), html);
const cfgPath = join(root, 'x', '_index.json');
const cfg = existsSync(cfgPath) ? JSON.parse(readFileSync(cfgPath, 'utf8')) : {};
cfg[slug] = { desc, tag, date: d.toISOString().slice(0, 10) };
writeFileSync(cfgPath, JSON.stringify(cfg, null, 2) + '\n');
execFileSync('node', [join(root, 'tools', 'build-x-index.mjs')], { stdio: 'inherit' });
console.log('已建立 x/' + slug + '/index.html');
console.log('網址：https://tyl1618.github.io/x/' + slug + '/');
