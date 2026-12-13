// 個人網站的 Service Worker（根目錄，scope 是整個網站）
//
// 策略：網路優先，離線時退回快取。這樣更新一部署就立刻看得到新版（不會卡在舊快取），
// 沒網路時曾經開過的頁面與外殼仍能打開。
// CACHE 版號只用來「清掉舊版快取」，改了預快取清單或想強制清空時才需要升版（tyl-v1 → tyl-v2）。
//
// 刻意不碰的東西：
//   exam/           線上考卷系統自成一格，不快取、不攔截（見 DEVDOC）
//   memory/         舊版手刻個人網站（紀念版，隱藏不公開），自成一格；含數 MB 大圖，不快取
//   跨網域請求      Cloudflare 統計等，一律不攔截
//   sitemap／robots 給爬蟲看的，不需要離線

const CACHE = 'tyl-v1';

// 預先快取的外殼（相對於 sw.js 所在位置＝網站根目錄）。清單裡任何一個檔案不存在，安裝就會失敗。
const SHELL = [
  './', 'index.html',
  'main/works.html', 'main/notes.html', 'main/about.html', 'main/contact.html',
  'assets/js/site.js',
  'assets/img/favicon.svg', 'assets/img/icon-192.png', 'assets/img/icon-512.png',
  'manifest.webmanifest',
];

const BASE = new URL('./', self.location).pathname;       // 通常是 '/'

self.addEventListener('install', (e) => {
  // cache:'reload' 繞過瀏覽器 HTTP 快取，確保預快取到的是伺服器上的最新版
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  const path = url.pathname.slice(BASE.length - 1);       // 去掉 base，剩 '/exam/…' 這種
  if (path.startsWith('/exam/') || path.startsWith('/memory/') || path === '/sw.js' || path === '/sitemap.xml' || path === '/robots.txt') return;

  e.respondWith(
    // GitHub Pages 預設讓瀏覽器快取 10 分鐘，這裡強制向伺服器確認有沒有新版
    fetch(req, { cache: 'no-cache' })
      .then((res) => {
        if (res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() =>
        caches.match(req, { ignoreSearch: true }).then((hit) => {
          if (hit) return hit;
          // 離線又沒開過的頁面：頁面導覽退回首頁；其他資源（圖片等）就讓它失敗
          return req.mode === 'navigate' ? caches.match('index.html') : Response.error();
        })
      )
  );
});
