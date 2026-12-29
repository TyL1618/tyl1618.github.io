# DEVDOC

## 個人網站（根目錄、`main/`）

純靜態網站，部署在 GitHub Pages：<https://tyl1618.github.io/>（repo 名稱是 `tyl1618.github.io`，所以網址不帶路徑；本機資料夾仍叫 `tylw`）。**沒有外部資源**（不用 CDN、字型、圖示套件），所有頁面共用一份設計系統。
`exam/` 是獨立的線上考卷系統（見下一節）。個人網站**不放任何可見連結或文字**提到它，只有作者自己用的隱藏入口（`site.js`「隱藏入口」段）：任何頁面依序按 `e x a m`（不在輸入框時），或手機在首頁連點 `$ whoami` 三下，就會跳到 `exam/`。考卷系統不連回個人網站。

### 怎麼改：改 `src/`，再執行建置

網頁的共用部分（`<head>`、頁首、頁尾）由一個零相依的小腳本產生，**輸出的 HTML 要一起 commit**（GitHub Pages 直接提供）。

```bash
node tools/build-site.mjs           # 依 src/ 產生所有頁面 + sitemap.xml + robots.txt
node tools/build-site.mjs --check   # 不寫檔：輸出是否最新、所有本地連結／圖片是否存在
```

```
src/
  layout.html            全站共用的 <head>、頁首、頁尾（SEO／分享預覽的 meta 都在這裡）
  partials/*.html        可重複使用的片段，用 {{> 名稱}} 引用（SVG 圖示、軌道動畫、作品卡片）
  pages/**/*.html        每頁一個檔案：最上面 front matter（out、title、description、nav、css、js…），後面是內容
tools/build-site.mjs     建置腳本，front matter 欄位說明寫在檔案開頭
```

- `{{root}}` 會被換成「該頁到網站根目錄」的相對路徑，所以頁面之間一律用相對路徑，本機預覽與線上行為一致。
- **不要直接改輸出的 HTML**（`index.html`、`main/*.html`、`main/notes/*`、`main/works/*.html` 等），下次建置會被蓋掉。
- `main/course-team-code.html` 不在建置範圍內：大學課程與同學合作的程式碼，紀念用，沒有任何連結指向它。

### 目錄結構（輸出）

```
index.html                 首頁
404.html  sitemap.xml  robots.txt
manifest.webmanifest  sw.js   PWA：Web App Manifest 與 Service Worker（根目錄，手寫、不經建置，見下一節）
assets/                    全站共用素材
  css/site.css             設計系統：顏色／字型／間距都是 :root 變數，自動跟隨系統深淺色
  js/site.js               捲動進場動畫、Email 組裝（不依賴任何套件）
  img/                     favicon.svg、icon-32.png、og-image.png（分享預覽圖）；
                           icon-192／icon-512／icon-maskable-512／apple-touch-icon（PWA 與主畫面圖示，由 tools/make-pwa-icons.py 產生）
    about/                 大頭照（webp）
    works/                 作品縮圖（webp，960x600）
main/
  works.html  notes.html  about.html  contact.html
  notes/                   技術筆記（一篇一個檔案）
  works/
    gs-search.html         臺灣研究所資料檢索系統
    s-des.html             S-DES 加解密（仍用 jQuery 3.7.1，自行託管；演算法檔 S_DES_.js 是課堂作業原樣）
    assets/css|js/         這兩個頁面專用的樣式與腳本
    blackjack/             二十一點（BlackJack.html 一般模式、cheat.html 作弊模式）
      assets/css/js/img/   遊戲樣式、BJ.js／BJcheat.js、撲克牌（webp，JS 以 ./assets/img/cards/XX.webp 動態引用）
exam/                      線上考卷系統（自成一格）
```

### PWA：可安裝成 App、沉浸式全螢幕

網站可以「加到主畫面」變成像 App 的圖示，開起來沒有網址列。做法沿用 PocketDeck／WorkPulse（`display: fullscreen` + `display_override` 備援、`viewport-fit=cover` + safe-area、網路優先的 Service Worker）。

- **安裝方式**：Android Chrome → 選單 →「安裝應用程式」（或「加到主畫面」）；iOS Safari → 分享 →「加入主畫面」（iOS 一定要用 Safari，Chrome 不行）；桌面 Chrome／Edge → 網址列右邊的安裝圖示。
- **`manifest.webmanifest`**：`display: "fullscreen"`，`display_override: ["fullscreen","standalone","minimal-ui"]`（不支援全螢幕的環境自動降級）；`start_url`／`scope` 用 `./`（相對於 manifest，所以部署在子路徑也行）；`orientation: any`（實驗室有橫放的頁面）；三個圖示（any 192／512、maskable 512）；長按圖示的捷徑：作品、技術筆記、關於。**捷徑與 start_url 不放 `lab/`、`exam/`**（兩者都是不公開連結的）。
- **iOS 不看 manifest 的 `display`**，改看 `layout.html` 的 `apple-mobile-web-app-capable` + `status-bar-style: black-translucent`（狀態列透明、白字，頁面延伸到狀態列底下）。
- **沉浸式與安全區**：`viewport-fit=cover` 讓內容可以畫到瀏海／圓角／Home 橫條底下，所以 `site.css` 補了 `env(safe-area-inset-*)`：頁首 `padding-top`、頁尾 `padding-bottom`、`.wrap` 左右（橫放時瀏海）。一般瀏覽器這些值是 0，沒有影響。
- **App 模式固定深色**：`site.css` 用 `@media (display-mode: fullscreen|standalone|minimal-ui)` 強制 `color-scheme: dark`，並把「跟隨系統淺色」那段限制成「不是 App 模式」才套用。原因：iOS 狀態列是白字，淺色頁首會看不到字。`site.js` 同時把 `theme-color` meta 固定成深色（兩邊要一致）並加 `html.is-app`。在瀏覽器分頁裡開，仍然跟隨系統。
- **`sw.js`**（網站根目錄，scope 是整站）：**網路優先**，離線才退回快取。更新一部署就看得到新版（`fetch(..., {cache:'no-cache'})` 繞過 GitHub Pages 預設的 10 分鐘快取）；開過的頁面會自動進快取；離線開沒去過的頁面 → 退回首頁；離線的圖片等資源不亂回首頁。預快取的外殼清單在檔案開頭的 `SHELL`（**清單裡任何一個檔案不存在，Service Worker 就裝不起來**，新增／改名頁面時記得檢查）。
  - **刻意不攔截**：`exam/`（考卷系統自成一格，不快取）、跨網域請求（Cloudflare 統計）、非 GET、Range 請求、`sitemap.xml`／`robots.txt`／`sw.js`。
  - **升版**：`CACHE = 'tyl-v1'` 只用來清掉舊快取。改了 `SHELL` 或想強制清空所有人的快取時才升版（`tyl-v2`）。平常改頁面內容不用動它。
  - **註冊**在 `assets/js/site.js` 最前面（只在 https／localhost 註冊），所以只有走建置的頁面會註冊；`lab/` 與 `exam/` 自己不註冊（但 scope 涵蓋它們，`lab/` 開過會被快取，`exam/` 不會）。
- **圖示**：`python tools/make-pwa-icons.py`（需要 Pillow）。設計取自 `favicon.svg`（深色底 + 綠色弧線 + T），SVG 弧線用標準公式自己攤平成折線、4 倍超取樣縮小。`icon-192／512` 是圓角（any）；`icon-maskable-512` 與 `apple-touch-icon` 是滿版方形，maskable 的圖案縮到 80% 以落在安全區內。改了 `favicon.svg` 的設計，這支腳本的 `ARCS` 與 T 的座標要一起改。
- **本機測試**：Service Worker 需要 `localhost` 或 https。用 `python -m http.server` 開 `http://localhost:8000/`，Chrome DevTools → Application 看 Manifest／Service Workers；離線測試是把伺服器關掉再重新整理，開過的頁面還能開就對了。**Claude 桌面版內建的預覽瀏覽器不支援 Service Worker**（連最小的 SW 都註冊失敗），要用真的 Chrome 測。`sw.js` 的行為另外用 Node 假環境（模擬 `caches`／`fetch`／事件）驗證過 21 項。

### 常見工作

- **訪客統計（Cloudflare Web Analytics，匿名、不用 cookie）**：把 token 填進 `tools/build-site.mjs` 最上面的 `CF_ANALYTICS_TOKEN` 再建置，所有頁面就會載入統計（頁尾不放任何說明）；留空則不載入。token 在 Cloudflare 後台 → Analytics & Logs → Web Analytics 取得。數字只能當粗略參考（廣告攔截器會擋掉一部分）。

- **筆記只放業界做過的事，只寫重點**：踩過哪些坑、用到哪些技術。大學作業不放筆記（它們只在作品頁）。不寫公司、客戶、機型名稱，也不寫任何特定機台的實際封包或內部細節；**不寫牽涉對方公司行為的內容**；範例程式碼一律是示意用的。每篇文章要標出「用到的技術」標籤。建議結構：症狀／情境（通用化）→ 根因或踩過的坑 → 做法 → 結果 → 帶走的幾件事。
- **日期只寫到月份**（例如 `2026-09`），不寫到日。
- **AI 協作要明確標示**：只在筆記範圍內：每篇文章開頭用 `{{> ai-note}}`（一小行「Claude 協作 / CoDev with Claude」），筆記頁頂端同一句。**頁尾與關於頁都不放**（使用者明確說過 AI 協作只在筆記內提到就好，頁尾只留 © 與名稱）。大學時期的作品與最初版網站是手寫的，沒有 AI。
- **筆記是時間軸**：全文（有完整文章）與短記（幾行就說完）依月份由新到舊混排。清單與首頁的「技術筆記」區塊由 `tools/gen-notes-index.py` 依裡面的 `ENTRIES` 資料產生。
- **新增筆記**：①（全文才需要）複製 `src/pages/main/notes/` 裡一篇，改 front matter 與內容；②在 `tools/gen-notes-index.py` 的 `ENTRIES` 加一筆（全文給 slug，短記給 `None`）；③依序執行 `python tools/gen-notes-index.py` 與 `node tools/build-site.mjs`。
- **作品頁分兩區，用切換鈕「近期作品／過去作品」一次顯示一區**（淡出再淡入約 0.4 秒；支援方向鍵與網址 `#past`；沒有 JS 時兩區上下排列）。邏輯在 `site.js` 的 `data-tabs` 區塊。近期作品（TaiexRider、SecureChat、NeonSweep、UFO Duel、CyberMind）與過去作品（學生時期）。有與 Claude 協作的專案，卡片上有一行小字 `Co-developed with Claude`；早期無 AI 的作品不標。TaiexRider 只連 Google Play（不連網頁版、不連原始碼）。UFO Duel、CyberMind 連 Cloudflare Workers 上的線上版（`*.tyl161803.workers.dev`）。UFO Duel 的連線對戰依賴 Supabase，免費專案閒置會被暫停；單機模式不受影響。
- **新增作品**：在 `assets/img/works/` 放一張 960x600 的 webp 縮圖，在 `src/partials/` 新增 `card-xxx.html`，到 `works.html`（和首頁）引用，建置。
- **改色／字型／間距**：只動 `assets/css/site.css` 最上面的 `:root` 變數。（建置時會把整份 `site.css` 去註解、收合空白後**內嵌**進每一頁的 `<style>`，所以改完一定要重新建置；站內頁面不再另外載入 `site.css`。原因：GitHub Pages 每個請求約等 0.3 秒，少一次往返首次顯示快約 0.37 秒。壓縮只收合 ASCII 空白，不能用 `\s`，會吃掉 `content: "　全文"` 裡的全形空白。）
- **排版細節**：標題 `text-wrap: balance`、內文 `text-wrap: pretty`、`text-autospace: normal`（中英文間距）。頁首平常沒有分隔線，捲動後才出現（`site.js` 加 `.is-scrolled`）。
- **文章閱讀輔助**（`site.js` 的「-3」區，只在 `article.prose` 頁面）：頂端細進度條、預估閱讀時間（加在 `.meta` 後面）、≥1100px 寬螢幕的側邊目錄（由 `h2` 動態產生，隨捲動標示目前章節）。頁尾的「上一篇／下一篇」由 `tools/gen-notes-index.py` 依時間軸順序把 `prev_href/prev_title/next_href/next_title` 寫進每篇全文的 front matter，`build-site.mjs` 產生導覽；**新增或調整筆記後要照常執行 gen-notes-index.py 再建置**。
- **首頁 `$ whoami`**：每個瀏覽工作階段只打一次字（約 0.6 秒）。404 是終端機風格訊息。`@media print` 會去掉導覽與裝飾、白底黑字，連結後面印出網址。
- **捲軸**：細、圓角、透明軌道，滑過時微微變主色（Chrome／Edge／Safari 用 `::-webkit-scrollbar`，Firefox 用 `scrollbar-color`），寫在 `site.css` 的 `img` 規則後面。
- **換頁過渡**：`site.css` 的 `@view-transition { navigation: auto; }` 讓站內換頁在新版 Chrome／Edge／Safari 淡入淡出（約 0.2 秒），頁首（`view-transition-name`）固定不動；不支援的瀏覽器自動忽略。`layout.html` 的 head 另有 `pagereveal` 小腳本：第一屏的 `.reveal` 區塊一律直接顯示、不做淡入（否則過渡會先拍到空白頁），並配 `<link rel="expect" href="#main" blocking="render">` 確保內容先解析完再畫。
- **預先載入**：`site.js` 在滑鼠移到／手指碰到／鍵盤聚焦站內連結時，用 `<link rel="prefetch">` 先抓那一頁（同一頁只抓一次，不抓外部連結、mailto 與 `exam/`），讓換頁接近瞬間。
- **二十一點的遊戲邏輯只靠元素 ID**，改版面時 ID 與 `onclick` 要保留。

### 設計決策

- **雙語標題**：關於頁完整雙語（標題、簡介英文版、學歷、技能分類與標籤）；作品、技術筆記、聯絡與首頁區塊的標題也附英文，寫法是 `中文 <span class="en" lang="en">/ English</span>`。長篇技術筆記文章維持中文。網站上**不放中文全名**，只用羅馬拼音（`build-site.mjs` 的 `REAL_NAME`），也不寫「網路上用 TyL」這類說明。

- 深色為主、單一強調色（`#55d6aa`）、系統字型、克制的動態；支援 `prefers-color-scheme` 與 `prefers-reduced-motion`（捲動進場動畫在該設定下停用）。
- 手機版（≤560px）導覽列收成右上角漢堡選單（`.nav-toggle`，site.js 第 0 區）；沒有 JS 時退回一列直接顯示。
- 首頁太陽系（`src/partials/orbits.html` + `assets/js/site.js` 第 3 區）是 SVG 傾斜橢圓＋requestAnimationFrame：行星週期 6.8／17.3／28／52.7 秒，繞到近端變大變亮、繞到太陽後方被遮擋。**刻意不理會 `prefers-reduced-motion`**（使用者的 Windows 關閉了動畫，若遵守就永遠是靜止的），改以右下角暫停鈕滿足 WCAG 2.2.2（選擇存在 localStorage `solar-paused`）；離開畫面或分頁隱藏時自動停止。想改成遵守系統設定：在 `site.js` 初始化處，系統為 reduce 時預設 `setPaused(true, false)`。
- Email 不直接寫在 HTML，由 `site.js` 載入後組出來（擋一般爬蟲）。點 Email 會複製信箱並短暫顯示「已複製」（因為有些電腦沒設定郵件程式，mailto 會沒反應；全站又擋了複製與右鍵），聯絡頁另有「用 Gmail 網頁寫信」連結，網址同樣由 JS 組出。
- 圖片一律 WebP，並標上寬高避免版面跳動；縮圖用 `loading="lazy"`。

---

## 線上考卷系統（`exam/`）

高職英文選擇題考卷的自動批改網頁。純靜態（原生 HTML/CSS/JS，無建置步驟、無後端），
部署在 GitHub Pages 的 `/exam/`。與本站其他頁面互相獨立，不共用 CSS/JS，也不連回個人網站；個人網站端只有上述隱藏入口，沒有可見連結。

### 目錄結構

```
exam/
  index.html          單頁應用：首頁（考卷列表）＋考卷頁，用 URL hash 切換（#/、#/exam/1006）
  exam.css / exam.js
  schedule.json       首頁底部的「段考日期」（手動維護，不是 build 產生）：events[] 每筆 {name, start, end, scope?}，日期 YYYY-MM-DD；考完（end 早於今天）自動不顯示，最近一場顯示「還有 N 天」；檔案不存在就整塊不顯示
  exams/
    index.json        考卷清單 —— 由工具產生，不要手動編輯
    0915.json …       每份考卷一個檔案（答案欄位已加密）
  exams-plain/        明文備份，gitignore，只在本機
  exams-locked/       「鎖住」的考卷（明文），gitignore，只在本機；首頁只顯示一張點不了的卡片
  assets/
    grammar-summary.pdf   首頁的「文法講義」
  tools/build.mjs     驗證所有考卷 JSON + 重新產生 exams/index.json（Node，無相依套件）
```

### 每週新增一份考卷

1. 用另一個對話產生新考卷 JSON（格式見下），存成 `exam/exams/<id>.json`，檔名必須等於 JSON 裡的 `id`（例如 `1013.json`）。
2. 在 repo 根目錄執行：

   ```bash
   node exam/tools/build.mjs
   ```

   - 驗證通過：自動重新產生 `exam/exams/index.json`（日期由新到舊），並把新考卷的**答案、中譯、解析加密**（見下方「答案加密」）。
   - 有問題：列出「哪一份、第幾題、什麼錯誤」，且**不會**更新 index.json、也不會加密；修正後再跑一次。
   - 只想檢查不寫檔：`node exam/tools/build.mjs --check`
3. 本機預覽（`fetch` 讀 JSON，所以不能直接雙擊 html）：

   ```bash
   python -m http.server 8765 --directory exam
   ```

   開 <http://127.0.0.1:8765/>。
4. 確認沒問題後 commit、push，GitHub Pages 會自動更新。**網址是 `/exam/`**；Pages 若尚未啟用，到 repo 的 Settings → Pages 選 `master` 分支、根目錄。
   **一定要先跑過第 2 步再 commit**，否則明文答案會進到公開的 git 歷史。建議直接用這條一次做完：

   ```bash
   cd /d "C:\Users\tyl16\Documents\Private\tylw" && node exam\tools\build.mjs && git add exam && git commit -m "Add weekly exam" && git push
   ```

### 先出好、但暫時鎖住的考卷

想提前出好一份、卻不讓學生看到內容或點進去時：

1. 明文 JSON 放在 `exam/exams-locked/<id>.json`（資料夾被 `.gitignore` 擋住，不會進 git、也不會上線）。
2. 跑 `node exam/tools/build.mjs`：驗證通過後，`index.json` 會多一筆 `"locked": true`（沒有 `file`），首頁顯示一張虛線、半透明、「🔒 尚未開放」的卡片，不是連結，點不了；直接輸入 `#/exam/<id>` 也只會得到「找不到這份考卷」，因為檔案根本沒有發布。
3. 要開放時：`node exam/tools/build.mjs --unlock <id>`——把檔案從 `exams-locked/` 搬進 `exams/`、加密、更新 index.json（拿掉 locked），再 `git add exam`、commit、push。
4. 鎖住的卷子明文只在本機；換電腦或重 clone 後會不見，要留備份請放別處。

### 答案加密

- `answer`、`zh`、`note` 三個欄位會被收進考卷檔的 `secret` 欄位（base64），網頁載入後才還原。學生直接開 `exams/xxxx.json` 看不到明文答案。
- 這只是**輕度混淆**，不是真正的安全機制：懂技術的人還是能解開。
- 工具會自動判斷：明文檔就加密，已加密的檔案不會重複處理，所以重跑是安全的。
- 明文備份放在 `exam/exams-plain/`（已加入 `.gitignore`，只在本機，**絕不可提交**）。
- 要修改已加密的考卷：
  1. `node exam/tools/build.mjs --decode 0915` → 明文輸出到 `exam/exams-plain/0915.json`
  2. 修改後複製回 `exam/exams/0915.json` 覆蓋
  3. 再跑一次 `node exam/tools/build.mjs`，會重新加密
- 新考卷產生後，建議自己把明文也留一份在 `exam/exams-plain/`，之後要改比較方便。

### 考卷 JSON 格式

```json
{
  "id": "1006",
  "title": "2026/10/06",
  "scope": "綜合複習：單字・片語・文法",
  "questionCount": 56,
  "shuffleQuestions": false,
  "shuffleOptions": false,
  "questions": [
    {
      "id": 1,
      "category": "單字",
      "sentence": "The school was ___ in 1950 by a group of local teachers.",
      "options": ["established", "proved", "entertained", "exposed"],
      "answer": 0,
      "zh": "這所學校是在 1950 年由一群當地的老師創立的。",
      "note": "establish（vt. 創立；建立，SYN found）；本句為被動語態…"
    }
  ]
}
```

| 欄位 | 規則 |
|---|---|
| `id` | 只含英數／底線／連字號，等於檔名（慣例用 `MMDD`） |
| `title` | **日期，格式 `YYYY/MM/DD`**（網頁直接用它當標題與排序依據） |
| `scope` | 考試範圍，顯示在列表與考卷頁首 |
| `questionCount` | 必須等於 `questions` 的實際題數 |
| `shuffleQuestions` | 選填，預設 `false`（**題序固定**，2026-12-03 起；每個人與老師畫面的題號一致，講題才對得上）；`true` 時 `single`／`spell` 大題內每次開始作答會打亂題序（`cloze`、`reading` 永遠不打亂） |
| `shuffleOptions` | 選填，預設 `false`；`true` 時每次開始作答會打散每題的選項順序 |
| `category` | 選填，只能是 `單字`／`片語`／`文法`。整份都沒有就不顯示題型統計 |
| `sentence` | 恰好一個 `___`（三個底線） |
| `options` | 恰好 4 個、不可重複，顯示為 A/B/C/D |
| `answer` | 正確選項的索引 0~3 |
| `zh` / `note` | 中文翻譯／重點解析，不可空白 |

### 多題型格式（`sections`，仿段考卷）

2026-11-19 新增。考卷 JSON 可以不用 `questions`，改用 `sections`（兩者擇一，舊考卷維持原格式不用改）。每個 section 是一個大題、一種題型：

```json
{
  "id": "1201", "title": "2026/12/01", "scope": "…", "questionCount": 50,
  "sections": [
    { "title": "一、字彙", "type": "single", "points": 1, "intro": "（選填）說明", "questions": [ … ] },
    { "title": "三、克漏字（一）", "type": "cloze", "points": 2,
      "passage": "Last summer, I joined a student ___ program … ___ …", "questions": [ … ] }
  ]
}
```

| `type` | 說明 | 題目欄位 |
|---|---|---|
| `single` | 一般選擇。`sentence` 可含換行（寫對話）；**可有 1 或 2 個 `___`**，兩個空格時每個選項要用 `" / "` 分成兩段（如 `"hangs / which"`），選了之後依序填入兩格 | `sentence`、`options`(4)、`answer`(0~3)、`zh`、`note`、`category`(選填) |
| `cloze` | 短文多空。`passage` 內的 `___` 依序對應 `questions`（空格數必須等於題數），空格顯示題號、點了跳到該題；**不打亂題序** | `options`、`answer`、`zh`、`note`（沒有 `sentence`） |
| `reading` | 閱讀題組。`passage` 為文章，每題有題幹 | `stem`、`options`、`answer`、`zh`、`note` |
| `spell` | 文意字彙（拼字）。`sentence` 有一個 `___`，學生在輸入框拼字，畫面上顯示首尾字母提示（如 `d _ _ _ _ _ _ _ t`）。比對時不分大小寫、忽略前後空白 | `sentence`、`answer`(字串)、`accept`(選填，其他可接受的拼法)、`zh`、`note`；`hint` 由 build 自動產生 |

- `points`：每題配分（預設 1）。有 `sections` 的考卷成績單顯示「得分／滿分 分」與每個大題的得分；舊格式仍顯示題數與題型答對率。
- `questionCount` 是全部題數；題目 `id` 全卷唯一，依大題順序連續編號即可（畫面上的題號是依顯示順序重新編的）。
- 題序預設固定；考卷頂層 `shuffleQuestions: true` 才會在 `single`、`spell` 大題內打亂；可用 section 的 `shuffle` 個別覆寫（`cloze` 一律不打亂）。
- 加密：`answer`、`zh`、`note`、`accept` 收進 `secret`，`passage` 與 `hint` 是公開的。`build.mjs` 的驗證會檢查題型欄位、cloze 空格數、兩空格選項格式等。
- 1201（第二次段考模擬）就是這種格式：字彙 10×1、綜合測驗 10×2（含 4 題兩個空格）、克漏字 10×2、對話 6×2、閱讀 4×2、文意字彙 10×1，共 50 題、80 分。沒有雜誌題，也沒有手寫題（句子重組、翻譯填空、中翻英）。
- 前端檔案改版時，`index.html` 的 `exam.js?v=N`、`exam.css?v=N` 要跟著加一，避免學生的瀏覽器用舊的 JS 讀新格式考卷（舊 JS 讀不到 `sections` 會顯示「找不到這份考卷」）。

### 行為摘要

- **作答中（還沒交卷）不能隨便離開**：關閉分頁／重新整理會跳出瀏覽器的確認視窗（`beforeunload`，文字無法自訂，且瀏覽器要求頁面上有過操作才會跳）；點「考卷列表」或按上一頁會先 `confirm`，取消就留在原處。交卷後不再攔。這只是確認，不是強制：學生仍可選擇離開（手機上滑掉、下拉重新整理、背景分頁被回收時這個確認常常根本不會出現，所以真正的保險是下一條的自動存檔）。
- **作答進度自動存檔**（`exam.js` 的 `saveProgress`／`readProgress`／`snapFits`）：每答一題、離開次數變動、`pagehide`、切到背景時，把進度寫進這台裝置的 `localStorage`（key `tyl-exam-progress:<考卷id>`），**不上傳、沒有後端**。存的是 `{v, sig, savedAt, elapsed, leaves, awayMs, order[各大題的題序], opt[每題選項順序], ans[選項索引或拼字文字]}`，題序與選項順序一定要存，否則還原後題目會錯位。
  - 重新打開同一份考卷時若有存檔，先出現「繼續上次作答／重新開始」（不自動套用，因為同一支手機可能換人寫）；考卷列表上該卡片改顯示「繼續作答 ›」。
  - **簽章 `sig`**＝整份考卷 JSON（解密後）的 FNV-1a 雜湊；考卷內容改過（含改答案）就對不上，舊存檔直接作廢、開新卷，不會題目錯位。另外 `snapFits` 會驗證題序是否為排列、選項順序是否為 0–3 排列、答案範圍，壞掉的存檔也當作沒有。存檔 14 天過期。
  - 還原時作答時間接續（不含關閉期間的空窗），但「中斷」本身算一次離開頁面（`leaves+1`，`awayMs` 加上中斷長度），進度列顯示「已還原上次的作答」。交卷、按「重新開始」、「重做一次」都會清掉存檔。無痕模式等寫不進 localStorage 時靜默略過，作答照常。
  - 限制：只存在這支手機的這個瀏覽器；換裝置、清除網站資料、無痕分頁關閉就沒了。要跨裝置或老師端看成績才需要後端。
- **離開頁面偵測**（`exam.js` 的 `trackAway`）：作答中只要分頁被切走、App 被切到背景（手機也有效）、視窗失去焦點（並排開別的視窗查資料）就開始計時，回來時若超過 1 秒記為一次；少於 1 秒當誤觸不計，自己跳出的 `confirm` 也不算。進度列即時顯示警示與作答時間；交卷後成績單列出「交卷時間／作答時間／離開頁面 N 次（共 X 分 X 秒）」，有離開過會標紅。老師請學生出示成績畫面即可核對。
  - 限制：純前端、紀錄只存在畫面上，沒有後端留底，學生理論上能在 devtools 竄改畫面（devtools 快捷鍵已擋，但擋不死）；視窗焦點有少數誤判，例如點到網址列或系統通知。
- **教師模式（隱藏功能，2026-12-03）**：在考卷列表頁把標題「線上考卷」**連點 5 下（3 秒內）**開關（手機、電腦都行），旗標存在這台裝置的 localStorage（key `tyl-exam-teacher`），不影響別的裝置。開啟後：列表頁標題下出現「教師模式已開啟」；點進任何考卷**直接顯示全部解析**——原始題序、每題的正解（選項標示）、拼字題答案、中譯、重點解析，不用先作答、不判對錯、不讀寫學生的作答存檔。頂部有題號快速跳轉，「以學生身分作答」可切回一般作答流程試做，「關閉教師模式」關掉。純前端、不是安全機制（答案本來就只是 base64）。實作在 `exam.js` 的 `isTeacher`／`secretTapper`、`buildState(..., fixed)`、`state.teacher`、`openAsStudent`。
- 每題都選了之後「交卷」按鈕才會亮起；底部顯示進度，並列出還沒寫的題號（可點擊跳轉）。
- 交卷後留在原考卷頁：最上方顯示分數、各題型答對率與**答錯題號**（點號碼跳到該題）；
  每題標示對錯、正確答案、中譯與解析；可切換「只看錯題」、「重做一次」。
- 沒有後端、不存成績；作答進度只存在學生自己手機的 localStorage（見上），重新整理後可選擇接續。
- 基本防護（純前端，只擋一般操作）：頁面標記不可翻譯（`translate="no"`）、禁止選取文字、禁止右鍵／複製／剪下／拖曳／列印，並擋掉 Ctrl+C/A/S/P/U、F12 與開發者工具快捷鍵。手機截圖、拍照翻譯、關閉 JavaScript 等擋不住。

### 目前進度（考卷，2026-12-29）

- 已上線到 1229（第五、六課綜合複習，60 題＝單字 37＋片語 11＋文法 12，全新例句，兩課的主要單字與片語各考一次）。之前的 1215 是第五課、1222 是第六課單課卷。沒有鎖住中的考卷。
- 出題慣例：新的一課先單獨出一份，兩課都考過再出綜合複習卷；`id`／`title` 用上課當天日期。
- 期末考範圍裡的單字書 2 個 Unit 還沒有資料，拿到前不要自行編題；雜誌是否納入未定。
- 明文備份（`exam/exams-plain/`）與課本照片只在出題的那台電腦；另一台要看明文用 `node exam/tools/build.mjs --decode <id>`。

### 從 PDF 轉 JSON 的注意事項（舊考卷轉檔經驗）

- `pdftotext` 會把這些 PDF 的中文全部丟掉，要用 PyMuPDF（`fitz`）抽文字。
- 0915 的 PDF 用了部首相容字（⽂、⽚、⼈…），需正規化成一般漢字，但**不能**對整份文字做 NFKC（會把全形標點變半形）。
- 空格在 PDF 裡是連續空白字元，不是底線；落在句首或換行處時要特別檢查。
- PDF 的換行有時會切在英文單字中間（如 `re` / `quested`），接行後要人工確認。

---

## 小網頁專區（`x/`）

放「有時做給客戶或朋友看的單頁」：簡單的整理、說明、比較表、小遊戲。每頁是**一個資料夾＋一個自給自足的 `index.html`**（樣式與腳本都內嵌，不依賴個人網站的設計系統、不經 `build-site.mjs`，建置不會碰 `x/`）。

```
x/
  index.html               總覽頁（卡片＋縮圖預覽、搜尋、分類篩選），由 tools/build-x-index.mjs 產生，不要手改
  _index.json              每頁的說明／分類／日期／是否隱藏（底線開頭，Jekyll 不輸出）
  _template/index.html     新頁面範本（底線開頭的資料夾 Jekyll 不會輸出，線上看不到）
  <短名>-<4碼隨機>/index.html   每個頁面一個資料夾
```

- **新增頁面**：`node tools/new-x-page.mjs <英文短名> "<標題>" "<說明>" <分類>`，會從範本複製、登記到 `_index.json`、重新產生總覽並印出網址。手動建資料夾的話，自己在 `_index.json` 加一筆，再執行 `node tools/build-x-index.mjs`。完成後 commit、push 到 `master` 即上線（網址 `https://tyl1618.github.io/x/<資料夾>/`）。
- **總覽頁 `x/`**：縮圖是用 `sandbox` 的 iframe 即時預覽各頁（不執行腳本，所以純 canvas 的遊戲頁預覽可能偏空）。**含客戶或私人內容的頁面在 `_index.json` 設 `"hidden": true`**，就不會出現在總覽；但頁面本身仍可用網址直接開。`"nopreview": true` 則會列出但縮圖不載入內容。
- **慣例**：`<meta name="robots" content="noindex, nofollow, noarchive">`；**不從個人網站任何頁面連過去**、不進 `sitemap.xml`、`robots.txt` 不列出；網址後綴用隨機碼，只把連結給需要的人。總覽頁 `x/` 會列出所有未隱藏的頁面，所以**只有可以被看到的頁面才放進總覽**。
- **這不是保密**：repo 是公開的，原始碼任何人都看得到，這裡只是「不好找到」；而且 `x/` 總覽頁任何人知道網址都能打開。頁面內容**不要放**客戶或公司名稱、聯絡方式、報價、帳號等敏感資料；給特定對象的內容用泛稱，不寫對方姓名或私人對話來源。
- **現有頁面**（以資料夾名稱記，標題見各頁）：

| 資料夾 | 內容 |
|---|---|
| `c671um7xw6` | 對話內容整理頁（列在總覽，縮圖不預覽） |
| `dafuweng-k7q2` | 房仲大富翁（網頁小遊戲） |
| `uiux-hub-f3fa` 等 5 頁 | UI/UX 入門教學組（分類「教學」）：`uiux-hub-f3fa` 總覽、`ui-good-bad-kj1s` UI 好壞、`ux-good-bad-gc63` UX 好壞、`rwd-demo-4f8l` 響應式（含裝置模擬器）、`states-demo-8cm4` 元件狀態。各頁頂端有互連的導覽列（相對路徑），改資料夾名稱時要一起改 |

---

## 實驗室（`lab/`）

純前端實驗，**不經過 `tools/build-site.mjs`**，每個子資料夾是獨立的單檔頁面（`noindex`，不放進 sitemap）。本機要用 `localhost` 開（WebGPU 需要 secure context，`file://` 不行）；`.claude/launch.json` 的 `site` 設定會用 `python -m http.server 8765` 起伺服器。

### `lab/gamblelab/`：GambleLab 博弈實驗室（六個可玩的博弈實驗）

首頁 `gamblelab/index.html` 是入口，底下每個資料夾是一個遊戲。**全部不需要 WebGPU，任何瀏覽器都能開**。`lab/stpetersburg/` 只剩一個轉址頁（舊網址已公開過）。

```
gamblelab/
  index.html        入口（六張卡片）
  shared/gl.css     共用賭場深色主題：賭桌(.felt)、牌板(.plate)、按鈕(.btn)、開關、卡片、圖表容器
  shared/gl.js      共用腳本：密碼學亂數池、格式化、基本防護、GL.Chart（折線）、GL.Bars（長條）
  stpetersburg/     聖彼得堡賭局（自成一檔，沒用 shared，見下節）
  montyhall/        蒙提霍爾（3／10／100 扇門）
  penney/           潘尼硬幣對決（人機對戰 + 8×8 勝率矩陣）
  martingale/       馬丁格爾加倍法（vs 平注）
  kelly/            凱利公式（成長率曲線 + 平行宇宙）
  parrondo/         帕隆多悖論（四種玩法比較）
```

- **共通設計**：每個遊戲頁都是「上面一張賭桌可以真的玩，下面『數據分析』區用圖表呈現」。**所有隨機走 `GL.rand()`**（`crypto.getRandomValues` 一次抽 16384 個 uint32 的池子，大量模擬也夠快），不使用 `Math.random` 決定結果。大量模擬用 `await GL.tick()` 分批讓出執行緒，畫面才不會卡。
- **`GL.Chart`**：零相依 canvas 折線圖，支援線性／對數 Y 軸、多條線（`alpha` 做 spaghetti 圖）、水平／垂直參考線、標記點、滑鼠游標十字線與數值提示、DPR 與 ResizeObserver 自動重畫。長序列（>解析度）會自動抽樣。**建構時給的 `xMin/xMax/yMin/yMax` 是預設範圍，`set(series, extra)` 的 `extra` 可以覆蓋**。`GL.Bars` 是長條圖，可加紅色「理論值」刻度。
- **基本防護**同聖彼得堡頁（寫在 `gl.js` 載入時就生效；數字輸入框例外可以選取）。
- **理論值是算出來的，不是寫死的**：潘尼的 8×8 矩陣與帕隆多的每手報酬都用馬可夫鏈精確計算，頁面上的實測值拿來對照；改規則（例如帕隆多的 ε）理論值會跟著變。
- **數字已驗證過**：蒙提霍爾 1/3 與 2/3；潘尼 HHH 對 THH＝12.5%（50,000 場實測也是 12.5%）、平均 7.0 次結束；凱利 p=0.6、b=1 時 f*=20%、成長率 +2.01%；帕隆多隨機交替 ε=0.005 時每手 +0.0157（模擬 +15.7 / 1000 手）。
- **馬丁格爾頁的取捨**：每局最多 2,000 手（`MAXH`）避免平注在負期望下拖太久；下一手超過資金或桌上限就當場「破功」並結束該局。有賭場優勢時平注反而虧更多，是因為期望損失＝優勢×總下注額，平注玩得久、總下注額大（頁面上有說明）。
- **新增遊戲**：複製 `montyhall/` 當範本，引用 `../shared/gl.css`、`../shared/gl.js`，在 `gamblelab/index.html` 補一張卡片。

### `lab/gamblelab/stpetersburg/`：聖彼得堡賭局模擬
- **內容**：單檔、**不需要 WebGPU**（任何瀏覽器都能開，`file://` 也行）。付 NT$100 入場，丟硬幣到第一次正面，第 n 次才正面獎金 2ⁿ；顯示投擲次數、獎金、扣掉入場費的淨損益，右側有累計戰績、「第幾次才正面」直方圖（紅色刻度＝理論機率 ½ⁿ）、牌局紀錄。入場費常數 `ENTRY = 100n`。
- **真隨機**：`crypto.getRandomValues` 取一個 byte 的最低位元（均勻、無偏）。**先抽結果、再演動畫**，所以動畫的圈數、彈跳、晃動用 `Math.random` 只是演出，不影響結果。
- **3D 硬幣**：純 CSS 3D，沒有 canvas／WebGL。正反兩面是 `translateZ(±t/2)` 的圓盤（反面要用 `rotateX(180deg)`，不能用 `rotateY(180deg)`，否則停在反面時字會倒過來），側邊是 64 片細長矩形（`rotateZ → translateY(-R) → rotateX(90deg)`），深淺相間做出滾邊。硬幣躺在桌面的傾角 `TILT = 52°`，`rotateX(TILT + 翻轉角)`；翻轉角靜止時是 0（正）或 180（反）。**`.stage`、`.cw`、`.coin` 這條祖先鏈不能加 `filter`／`opacity`／`overflow`，會壓平 3D。**
- **動畫**：`requestAnimationFrame` 手刻，飛行 1150 ms（拋物線 + 旋轉 3～5 圈 + 輕微 Y 軸晃動）接著 480 ms 落地彈跳；陰影隨高度縮小變淡。`flightH()` 依舞台高度算拋出高度。
- **跳過動畫**：勾選後硬幣直接 `snapCoin`（0.16 s 轉到結果），每 0.5 秒出一次結果（含局與局之間）；可在進行中切換，下一次投擲起生效。「自動連玩」讀 `auto.checked`，取消後打完當局就停。
- **金額用 BigInt**（`prize = 1n << BigInt(n)`），極端長尾也不會溢位；數字超過一萬時另外顯示「約 X 萬／億／兆」。
- **基本防護**（沿用考卷系統的做法，純前端只擋一般操作）：標記不可翻譯、全頁 `user-select: none`、擋右鍵／複製／剪下／貼上／拖曳／選取／列印（`@media print` 直接隱藏），並擋 Ctrl+C/X/A/S/P/U、F12 與 Ctrl+Shift+I/J/C/K。從瀏覽器選單開開發者工具、檢視原始碼、關閉 JS 都擋不住；頁面沒有任何機密，這只是防手滑與增加麻煩。
- **注意**：統計只存在記憶體，重新整理歸零（刻意，沒有後端、不存資料）。沒有留除錯鉤子；要在主控台測試請暫時自己加。

### `lab/universe/`：WebGPU 星系模擬
- **模擬**：compute shader，每顆星是「沒有質量的測試粒子」，只受 1~4 個星系核心的引力（軟化點質量 + 帶截斷的暗物質暈）。所以是 O(N×核心數)，不是 O(N²)，百萬顆星也跑得動。核心本身在 CPU 用 leapfrog 積分，並加上簡化的動力學摩擦（`DF_K`、`DF_R`），兩個星系才會真的合併而不是飛過去不回來。
- **渲染**：每顆星是一個 instanced quad，加法混合畫進 `rgba16float` 的 HDR 貼圖 → 手動降採樣出 mip 鏈當光暈 → composite pass 做色調映射。背景星空與星雲是依鏡頭方向在 composite shader 裡即時算的，不用貼圖。
- **常數**：`EPS`、`HALO`、`RH`、`RC`、`DT` 同時用在 JS（產生初始速度）與 WGSL（模板字串注入），改的時候只改檔案開頭那一份。
- 調畫面亮度改 `gain`（依粒子數反比縮放）與 composite 裡光暈各層權重。

### `lab/blackhole/`：WebGPU 黑洞（史瓦西，不自轉）
- **做法**：單一 fragment shader，每個像素從相機射出光線並**倒著積分**。單位 rs=1（視界 r=1、光子球 r=1.5、ISCO r=3）。光線加速度用 `a = -1.5·h²·x / r⁵`（h² = |x×v|² 守恆），leapfrog 積分、步長 `0.045·r`。結局三種：r<1 掉進視界（黑）、穿過赤道面且 3<r<15 → 疊上吸積盤顏色（可多次穿越，所以黑洞上下都看得到彎曲的盤）、跑到 r>1.6·相機距離 → 用最終方向去取背景星空（星空被扭曲就是這樣來的）。
- **吸積盤**：差速轉動的程序雜訊（內圈快外圈慢）；克卜勒速度 `β=√(0.5/(r-1))` 算都卜勒＋重力紅移 `g`，溫度 `x = x_emit·g^doppler`，亮度 `x^2.6`。`doppler` 為 0 是「電影風」（左右對稱，電影刻意不放不對稱），為 1 是「物理真實」。
- **畫質**：光線追蹤解析度是 canvas 的 0.35～1 倍，「自動」會依 frame time 調整；之後由 composite pass 放大並加光暈（mip 鏈）、色散、顆粒。
- 自轉版見下一節 `lab/kerr/`。

### `lab/kerr/`：WebGPU 克爾（自轉）黑洞
- **座標與方程**：Kerr-Schild 笛卡兒座標（單位 M=1，自旋軸 +z；場景的 y 軸朝上，用 `toKS`／`toScene` 轉換）。光子的 Hamiltonian 是 `H = ½[−1 + |p|² − f·ξ²]`，`ξ = 1 + l·p`（E=1），`f = 2r³/(r⁴+a²z²)`。KS 座標在視界與兩極都是正則的，所以不會有 Boyer-Lindquist 在極點的奇異問題。`rhs()` 是手推的解析梯度（`∂r/∂x`、`∂f`、`∂l`），已用數值微分驗證過。
- **時間反演**：要追的是「進入相機的光線倒著走」。做法是從相機正向發射光子、同時**把自旋取負**（`am = -spin`）。這樣才能用 ingoing KS 座標讓視界內的光線順利被吸進去；若直接倒著積分，會回溯到座標系覆蓋不到的過去視界，結果是亂的。對應地，物理上的光子角動量 `L = -Lf`，所以都卜勒因子 `g = 1/(u^t(1 + Ω·Lf))`，`Ω = 1/(r^1.5 + a)`。
- **積分**：RK4，步長 `0.1·r²/(r+4)`（近視界變小、遠處放大），最多 360 步。步長與精度是用 node 腳本驗證的：a=0 時陰影邊緣在 b≈5.2（理論 3√3≈5.196）；越靠近陰影邊緣、光線繞越多圈的區域誤差越大，這是刻意取捨。
- **吸積盤**：內緣是順行 ISCO（Bardeen 公式，`iscoOf()`），a→1 時內緣貼近視界。圓軌道上的 `u^t`、`Ω` 用 Kerr 解析式。KS 座標在赤道面上 `ρ² = r²+a²`，所以盤的 BL 半徑是 `√(ρ²−a²)`。
- **驗證方式**：自旋拉到 0 時畫面應與 `lab/blackhole/` 幾乎一致（已確認）。
- **效能**：每像素 RK4 × 約 100～200 步，比史瓦西版重，主要靠「畫質：自動」降低光線解析度。
- **真實尺寸 HUD**：畫面完全由「距離是幾個 M」決定，與黑洞質量無關；質量只用來把 M 換成公里（`1 M = 1.4766 km × 太陽質量數`）。左下角 HUD 顯示相機距中心／視界、事件視界半徑、吸積盤範圍的真實長度與 AU、光走過的時間。質量選項：10 M☉、430 萬（人馬座 A*）、1 億（卡岡圖雅的電影設定）、65 億（M87*）。
