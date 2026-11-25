/* GambleLab 共用腳本：密碼學亂數、格式化、基本防護、canvas 折線圖／長條圖（零相依） */
(function () {
  'use strict';
  const GL = window.GL = {};

  /* ───── 密碼學亂數池：一次抽 16384 個 uint32，大量模擬也夠快 ───── */
  const POOL = new Uint32Array(16384);
  let pi = POOL.length;
  GL.rand = () => {                       // [0, 1)
    if (pi >= POOL.length) { crypto.getRandomValues(POOL); pi = 0; }
    return POOL[pi++] / 4294967296;
  };
  GL.chance = p => GL.rand() < p;
  GL.int = n => Math.floor(GL.rand() * n);
  GL.pick = arr => arr[GL.int(arr.length)];

  GL.$ = id => document.getElementById(id);
  GL.sleep = ms => new Promise(r => setTimeout(r, ms));
  GL.tick = () => new Promise(r => setTimeout(r, 0));   // 讓出執行緒，避免大量模擬卡畫面

  /* ───── 格式 ───── */
  GL.num = n => Math.round(n).toLocaleString('en-US');
  GL.nt = n => (n < 0 ? '−' : '') + 'NT$' + GL.num(Math.abs(n));
  GL.ntS = n => (n < 0 ? '−' : '+') + 'NT$' + GL.num(Math.abs(n));
  GL.pct = (x, d) => (x * 100).toFixed(d == null ? 1 : d) + '%';
  GL.sign = n => (n > 0 ? '+' : n < 0 ? '−' : '') + GL.num(Math.abs(n));
  GL.cls = n => (n > 0 ? 'pos' : n < 0 ? 'neg' : '');
  GL.median = a => { const s = Array.from(a).sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

  /* ───── 基本防護（純前端，只擋一般操作）：右鍵、複製、選取、拖曳、列印、檢查元素快捷鍵 ───── */
  const stop = e => e.preventDefault();
  ['contextmenu', 'copy', 'cut', 'paste', 'dragstart', 'beforeprint'].forEach(t => document.addEventListener(t, stop));
  document.addEventListener('selectstart', e => {
    if (!(e.target instanceof Element && e.target.closest('input[type=number]'))) e.preventDefault();
  });
  document.addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    const mod = e.ctrlKey || e.metaKey;
    const inNum = e.target instanceof Element && e.target.closest('input[type=number]');
    const devtools = e.key === 'F12' || (mod && (e.shiftKey || e.altKey) && ['i', 'j', 'c', 'k'].includes(k));
    const blocked = mod && ['c', 'x', 'a', 's', 'p', 'u'].includes(k) && !(inNum && ['a', 'x', 'c'].includes(k));
    if (devtools || blocked) e.preventDefault();
  });

  /* ───── 圖表共用：刻度計算 ───── */
  function niceNum(range, round) {
    const exp = Math.floor(Math.log10(range));
    const f = range / Math.pow(10, exp);
    let nf;
    if (round) nf = f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10;
    else nf = f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10;
    return nf * Math.pow(10, exp);
  }
  function niceTicks(min, max, n) {
    if (!(max > min)) { max = min + 1; }
    const range = niceNum(max - min, false);
    const step = niceNum(range / Math.max(n - 1, 1), true);
    const t0 = Math.floor(min / step + 1e-9) * step;
    const out = [];
    for (let v = t0; v <= max + step * 0.5; v += step) out.push(+v.toFixed(10));
    return out;
  }
  GL.niceTicks = niceTicks;

  const FONT = '12px system-ui, "Noto Sans TC", "Microsoft JhengHei", sans-serif';
  const GRID = 'rgba(245, 196, 81, .10)';
  const AXIS = 'rgba(245, 196, 81, .35)';
  const TXT = '#a29b86';

  function setupCanvas(c) {
    const par = c.parentElement;
    const W = par.clientWidth, H = par.clientHeight;
    if (!W || !H) return null;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
    const ctx = c.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.font = FONT;
    return { ctx, W, H };
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, Math.abs(h));
    ctx.beginPath();
    ctx.moveTo(x, y + h);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h);
    ctx.closePath();
  }

  /* ───── 折線圖 ─────
     series: [{name, color, y:[...], x:[...]?(省略就用 index), w, alpha, dash:[a,b], fill:true, hover:false}]
     extra : {hLines:[{y,label,color,dash}], vLines:[{x,label,color}], points:[{x,y,color,label}], legend:[{name,color,dash}], xMin,xMax,yMin,yMax} */
  GL.Chart = class {
    constructor(canvas, opts) {
      this.c = canvas;
      this.o = Object.assign({ xFmt: v => String(v), yFmt: v => String(v), log: false, logFloor: 0.01, hover: true, padL: 58, padR: 16, padT: 14, padB: 34, xLabel: '', yLabel: '', yZero: false, xTicks: 6, yTicks: 6 }, opts || {});
      this.series = []; this.extra = {}; this.hx = null; this.geo = null;
      if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => this.draw()).observe(canvas.parentElement);
      if (this.o.hover) {
        canvas.addEventListener('mousemove', e => { const r = canvas.getBoundingClientRect(); this.hx = e.clientX - r.left; this.hy = e.clientY - r.top; this.draw(); });
        canvas.addEventListener('mouseleave', () => { this.hx = null; this.draw(); });
      }
    }
    set(series, extra) { this.series = series || []; this.extra = extra || {}; this.draw(); }
    draw() {
      const cv = setupCanvas(this.c);
      if (!cv) return;
      const { ctx, W, H } = cv;
      const o = this.o, S = this.series;
      const ex = Object.assign({}, { xMin: o.xMin, xMax: o.xMax, yMin: o.yMin, yMax: o.yMax }, this.extra);   // 建構時給的範圍當預設
      const L = o.padL, R = W - o.padR, T = o.padT, B = H - o.padB;
      const lg = o.log, fl = o.logFloor;
      const ty = v => lg ? Math.log10(Math.max(v, fl)) : v;

      let xmin = Infinity, xmax = -Infinity, ymin = Infinity, ymax = -Infinity;
      for (const s of S) {
        const n = s.y.length;
        for (let i = 0; i < n; i++) {
          const y = s.y[i]; if (y == null || y !== y) continue;
          const x = s.x ? s.x[i] : i;
          const yy = ty(y);
          if (x < xmin) xmin = x; if (x > xmax) xmax = x;
          if (yy < ymin) ymin = yy; if (yy > ymax) ymax = yy;
        }
      }
      if (!isFinite(xmin)) { xmin = 0; xmax = 1; ymin = 0; ymax = 1; }
      for (const h of (ex.hLines || [])) { const v = ty(h.y); if (v < ymin) ymin = v; if (v > ymax) ymax = v; }
      if (o.yZero && !lg) { if (ymin > 0) ymin = 0; if (ymax < 0) ymax = 0; }
      if (ex.xMin != null) xmin = ex.xMin; if (ex.xMax != null) xmax = ex.xMax;
      if (ex.yMin != null) ymin = lg ? Math.log10(Math.max(ex.yMin, fl)) : ex.yMin;
      if (ex.yMax != null) ymax = lg ? Math.log10(Math.max(ex.yMax, fl)) : ex.yMax;
      if (xmax === xmin) xmax = xmin + 1;
      if (ymax === ymin) { ymax += 1; ymin -= 1; }

      let yt;
      if (lg) {
        ymin = Math.floor(ymin); ymax = Math.ceil(ymax); if (ymax === ymin) ymax++;
        const stepE = Math.max(1, Math.ceil((ymax - ymin) / 7));
        yt = []; for (let e = ymin; e <= ymax; e += stepE) yt.push(e);
      } else {
        if (ex.yMin == null || ex.yMax == null) {
          const pad = (ymax - ymin) * 0.06;
          if (ex.yMin == null && !(o.yZero && ymin === 0)) ymin -= pad;
          if (ex.yMax == null) ymax += pad;
        }
        yt = niceTicks(ymin, ymax, o.yTicks);
        if (ex.yMin == null) ymin = Math.min(ymin, yt[0]);
        if (ex.yMax == null) ymax = Math.max(ymax, yt[yt.length - 1]);
        yt = yt.filter(v => v >= ymin - 1e-9 && v <= ymax + 1e-9);
      }
      let xt = niceTicks(xmin, xmax, o.xTicks).filter(v => v >= xmin - 1e-9 && v <= xmax + 1e-9);

      const px = x => L + (x - xmin) / (xmax - xmin) * (R - L);
      const py = y => B - (ty(y) - ymin) / (ymax - ymin) * (B - T);
      const pyt = v => B - (v - ymin) / (ymax - ymin) * (B - T);
      this.geo = { L, R, T, B, xmin, xmax, ymin, ymax };

      // 格線與刻度
      ctx.lineWidth = 1; ctx.textBaseline = 'middle'; ctx.textAlign = 'right'; ctx.fillStyle = TXT;
      for (const v of yt) {
        const y = Math.round(pyt(v)) + 0.5;
        ctx.strokeStyle = GRID; ctx.beginPath(); ctx.moveTo(L, y); ctx.lineTo(R, y); ctx.stroke();
        ctx.fillText(o.yFmt(lg ? Math.pow(10, v) : v), L - 8, y);
      }
      ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      for (const v of xt) {
        const x = Math.round(px(v)) + 0.5;
        ctx.strokeStyle = GRID; ctx.beginPath(); ctx.moveTo(x, T); ctx.lineTo(x, B); ctx.stroke();
        ctx.fillText(o.xFmt(v), x, B + 7);
      }
      ctx.strokeStyle = AXIS; ctx.beginPath(); ctx.moveTo(L + 0.5, T); ctx.lineTo(L + 0.5, B + 0.5); ctx.lineTo(R, B + 0.5); ctx.stroke();
      if (o.xLabel) { ctx.fillStyle = '#7d7762'; ctx.textAlign = 'right'; ctx.textBaseline = 'bottom'; ctx.fillText(o.xLabel, R, H - 1); }
      if (o.yLabel) { ctx.fillStyle = '#7d7762'; ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillText(o.yLabel, 4, 0); }

      ctx.save();
      ctx.beginPath(); ctx.rect(L, T - 2, R - L, B - T + 4); ctx.clip();

      // 水平／垂直參考線
      for (const h of (ex.hLines || [])) {
        const y = Math.round(py(h.y)) + 0.5;
        ctx.strokeStyle = h.color || 'rgba(255,255,255,.5)'; ctx.lineWidth = 1.5; ctx.setLineDash(h.dash || [6, 5]);
        ctx.beginPath(); ctx.moveTo(L, y); ctx.lineTo(R, y); ctx.stroke(); ctx.setLineDash([]);
        if (h.label) { ctx.fillStyle = h.color || '#ddd'; ctx.textAlign = 'right'; ctx.textBaseline = 'bottom'; ctx.fillText(h.label, R - 6, y - 3); }
      }
      for (const v of (ex.vLines || [])) {
        const x = Math.round(px(v.x)) + 0.5;
        ctx.strokeStyle = v.color || 'rgba(255,255,255,.5)'; ctx.lineWidth = 1.5; ctx.setLineDash(v.dash || [6, 5]);
        ctx.beginPath(); ctx.moveTo(x, T); ctx.lineTo(x, B); ctx.stroke(); ctx.setLineDash([]);
        if (v.label) { ctx.fillStyle = v.color || '#ddd'; ctx.textAlign = x > (L + R) / 2 ? 'right' : 'left'; ctx.textBaseline = 'top'; ctx.fillText(v.label, x + (x > (L + R) / 2 ? -5 : 5), T + 4 + (v.row || 0) * 15); }
      }

      // 資料線
      const maxPts = Math.max(2, Math.floor((R - L) * 1.5));
      for (const s of S) {
        const n = s.y.length; if (n < 1) continue;
        const stride = Math.max(1, Math.ceil(n / maxPts));
        ctx.globalAlpha = s.alpha == null ? 1 : s.alpha;
        ctx.strokeStyle = s.color; ctx.lineWidth = s.w || 2; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
        ctx.setLineDash(s.dash || []);
        ctx.beginPath();
        let started = false, lastX = 0, firstX = 0;
        for (let i = 0; i < n; i += stride) {
          const y = s.y[i]; if (y == null || y !== y) continue;
          const X = px(s.x ? s.x[i] : i), Y = py(y);
          if (!started) { ctx.moveTo(X, Y); started = true; firstX = X; } else ctx.lineTo(X, Y);
          lastX = X;
        }
        if (stride > 1 && (n - 1) % stride !== 0) {
          const y = s.y[n - 1];
          if (y != null && y === y) { ctx.lineTo(px(s.x ? s.x[n - 1] : n - 1), py(y)); lastX = px(s.x ? s.x[n - 1] : n - 1); }
        }
        if (n === 1) { ctx.stroke(); ctx.fillStyle = s.color; ctx.beginPath(); ctx.arc(px(s.x ? s.x[0] : 0), py(s.y[0]), 3, 0, 7); ctx.fill(); }
        ctx.stroke(); ctx.setLineDash([]);
        if (s.fill && started) {
          ctx.lineTo(lastX, B); ctx.lineTo(firstX, B); ctx.closePath();
          const g = ctx.createLinearGradient(0, T, 0, B);
          g.addColorStop(0, s.fillColor || s.color); g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.globalAlpha = (s.alpha == null ? 1 : s.alpha) * 0.22; ctx.fillStyle = g; ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      // 標記點
      for (const p of (ex.points || [])) {
        const X = px(p.x), Y = py(p.y);
        ctx.fillStyle = p.color || '#fff'; ctx.strokeStyle = '#000'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(X, Y, p.r || 5, 0, 7); ctx.fill(); ctx.stroke();
        if (p.label) { ctx.fillStyle = p.color || '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'; ctx.fillText(p.label, X, Y - 9); }
      }
      ctx.restore();

      // 圖例
      const lgd = ex.legend || S.filter(s => s.name).map(s => ({ name: s.name, color: s.color, dash: s.dash }));
      if (lgd.length && lgd.length <= 8 && !ex.noLegend) {
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        let lx = L + 10, ly = T + 12;
        for (const g of lgd) {
          const w = ctx.measureText(g.name).width + 34;
          if (lx + w > R) { lx = L + 10; ly += 18; }
          ctx.strokeStyle = g.color; ctx.lineWidth = 3; ctx.setLineDash(g.dash || []);
          ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx + 18, ly); ctx.stroke(); ctx.setLineDash([]);
          ctx.fillStyle = '#cfc7b2'; ctx.fillText(g.name, lx + 24, ly);
          lx += w + 8;
        }
      }

      // 滑鼠游標：十字線與數值
      if (o.hover && this.hx != null && this.hx >= L && this.hx <= R) {
        const dx = xmin + (this.hx - L) / (R - L) * (xmax - xmin);
        const rows = [];
        let snapX = null;
        for (const s of S) {
          if (s.hover === false || !s.name) continue;
          const n = s.y.length; if (!n) continue;
          let bi = 0;
          if (s.x) { let bd = Infinity; for (let i = 0; i < n; i++) { const d = Math.abs(s.x[i] - dx); if (d < bd) { bd = d; bi = i; } } }
          else bi = Math.max(0, Math.min(n - 1, Math.round(dx)));
          const y = s.y[bi]; if (y == null || y !== y) continue;
          const xv = s.x ? s.x[bi] : bi;
          if (snapX == null) snapX = xv;
          rows.push({ name: s.name, color: s.color, text: o.yFmt(y), X: px(xv), Y: py(y) });
        }
        if (rows.length) {
          const X = px(snapX);
          ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1; ctx.setLineDash([3, 3]);
          ctx.beginPath(); ctx.moveTo(X + 0.5, T); ctx.lineTo(X + 0.5, B); ctx.stroke(); ctx.setLineDash([]);
          for (const r of rows) { ctx.fillStyle = r.color; ctx.strokeStyle = '#000'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(r.X, r.Y, 4, 0, 7); ctx.fill(); ctx.stroke(); }
          const head = (o.xName || '') + o.xFmt(snapX);
          let bw = ctx.measureText(head).width;
          for (const r of rows) bw = Math.max(bw, ctx.measureText(r.name + '  ' + r.text).width + 14);
          bw += 16; const bh = 12 + (rows.length + 1) * 17;
          let bx = X + 12; if (bx + bw > W - 4) bx = X - 12 - bw;
          let by = Math.max(T, Math.min(this.hy - bh / 2, B - bh));
          ctx.fillStyle = 'rgba(10, 8, 6, .93)'; ctx.strokeStyle = 'rgba(245, 196, 81, .5)'; ctx.lineWidth = 1;
          roundRectPath(ctx, bx, by, bw, bh, 8); ctx.fill(); ctx.stroke();
          ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#a29b86';
          ctx.fillText(head, bx + 8, by + 14);
          rows.forEach((r, i) => {
            const yy = by + 14 + (i + 1) * 17;
            ctx.fillStyle = r.color; ctx.beginPath(); ctx.arc(bx + 12, yy, 3.5, 0, 7); ctx.fill();
            ctx.fillStyle = '#e9e1cf'; ctx.fillText(r.name, bx + 20, yy);
            ctx.textAlign = 'right'; ctx.fillStyle = '#ffe49a'; ctx.fillText(r.text, bx + bw - 8, yy); ctx.textAlign = 'left';
          });
        }
      }
    }
  };

  /* ───── 長條圖 ─────
     set(labels, values, {colors:[], marks:[], markName, valueFmt, yFmt, yMax, sub:[]}) */
  GL.Bars = class {
    constructor(canvas, opts) {
      this.c = canvas;
      this.o = Object.assign({ yFmt: v => String(v), valueFmt: v => String(v), padL: 50, padR: 12, padT: 22, padB: 34, color: '#f5c451', markColor: 'rgba(255, 84, 104, .95)' }, opts || {});
      this.labels = []; this.values = []; this.extra = {};
      if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => this.draw()).observe(canvas.parentElement);
    }
    set(labels, values, extra) { this.labels = labels; this.values = values; this.extra = extra || {}; this.draw(); }
    draw() {
      const cv = setupCanvas(this.c);
      if (!cv) return;
      const { ctx, W, H } = cv;
      const o = this.o, ex = this.extra, V = this.values, n = V.length;
      const L = o.padL, R = W - o.padR, T = o.padT, B = H - o.padB;
      let ymax = ex.yMax != null ? ex.yMax : Math.max(0, ...V, ...(ex.marks || []).filter(v => v != null && v === v));
      if (!(ymax > 0)) ymax = 1;
      const yt = niceTicks(0, ymax * (ex.yMax != null ? 1 : 1.08), 5);
      ymax = ex.yMax != null ? ex.yMax : yt[yt.length - 1];
      const py = v => B - v / ymax * (B - T);
      ctx.lineWidth = 1; ctx.textBaseline = 'middle'; ctx.textAlign = 'right'; ctx.fillStyle = TXT;
      for (const v of yt) {
        if (v > ymax + 1e-9) continue;
        const y = Math.round(py(v)) + 0.5;
        ctx.strokeStyle = GRID; ctx.beginPath(); ctx.moveTo(L, y); ctx.lineTo(R, y); ctx.stroke();
        ctx.fillText(o.yFmt(v), L - 8, y);
      }
      ctx.strokeStyle = AXIS; ctx.beginPath(); ctx.moveTo(L, B + 0.5); ctx.lineTo(R, B + 0.5); ctx.stroke();
      const slot = (R - L) / Math.max(n, 1);
      const bw = Math.min(slot * 0.66, 64);
      ctx.textAlign = 'center';
      for (let i = 0; i < n; i++) {
        const cx = L + slot * (i + 0.5);
        const v = V[i], y = py(Math.min(v, ymax)), h = B - y;
        const col = (ex.colors && ex.colors[i]) || o.color;
        if (h > 0.5) {
          const g = ctx.createLinearGradient(0, y, 0, B);
          g.addColorStop(0, col); g.addColorStop(1, ex.colorLo && ex.colorLo[i] || 'rgba(120,80,10,.55)');
          ctx.fillStyle = g; roundRectPath(ctx, cx - bw / 2, y, bw, h, 5); ctx.fill();
          ctx.shadowColor = col; ctx.shadowBlur = 0;
        }
        if (v > 0 || ex.showZero) {
          ctx.fillStyle = '#efe7d3'; ctx.textBaseline = 'bottom';
          ctx.fillText(o.valueFmt(v), cx, y - 4 - (ex.marks && ex.marks[i] != null && Math.abs(py(ex.marks[i]) - y) < 14 ? 12 : 0));
        }
        ctx.fillStyle = TXT; ctx.textBaseline = 'top';
        ctx.fillText(this.labels[i], cx, B + 7);
        if (ex.sub && ex.sub[i]) { ctx.fillStyle = '#7d7762'; ctx.fillText(ex.sub[i], cx, B + 21); }
        if (ex.marks && ex.marks[i] != null) {
          const my = Math.round(py(ex.marks[i])) + 0.5;
          ctx.strokeStyle = o.markColor; ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.moveTo(cx - bw / 2 - 5, my); ctx.lineTo(cx + bw / 2 + 5, my); ctx.stroke();
        }
      }
      if (ex.marks && ex.markName) {
        ctx.fillStyle = o.markColor; ctx.textAlign = 'right'; ctx.textBaseline = 'top';
        ctx.fillText('━ ' + ex.markName, R, 4);
      }
    }
  };

  /* ───── 圖例 HTML ───── */
  GL.legend = (el, items) => {
    el.innerHTML = items.map(i => '<span><i class="' + (i.dash ? 'dash' : '') + '" style="border-top-color:' + i.color + '"></i>' + i.name + '</span>').join('');
  };
})();
