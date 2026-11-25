#!/usr/bin/env python3
"""產生 PWA／主畫面圖示，設計取自 assets/img/favicon.svg（深色底 + 綠色弧線 + T）。

    python tools/make-pwa-icons.py

輸出到 assets/img/：
    icon-192.png            Android／桌面 PWA（purpose: any，圓角、四角透明）
    icon-512.png            同上，512
    icon-maskable-512.png   Android 自適應圖示（purpose: maskable，滿版方形；圖案縮到安全區 80%）
    apple-touch-icon.png    iOS 主畫面（180x180 滿版方形；iOS 會自己裁圓角）

需要 Pillow（`pip install Pillow`）。favicon.svg、icon-32.png 不在這裡產生，改設計時要一起改。
SVG 弧線（A 指令）用標準的端點→圓心換算自己攤平成折線，再 4 倍超取樣縮小，不依賴任何 SVG 函式庫。
"""
import math
import sys
from pathlib import Path

from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / "assets" / "img"

BG = (12, 15, 14, 255)            # #0c0f0e
GREEN = (85, 214, 170, 255)       # #55d6aa
INK = (231, 237, 233, 255)        # #e7ede9
SS = 4                            # 超取樣倍率


def arc_points(x1, y1, rx, ry, large, sweep, x2, y2, n=96):
    """SVG 橢圓弧（不旋轉）→ 折線點。公式見 SVG 規格 F.6.5。"""
    dx, dy = (x1 - x2) / 2, (y1 - y2) / 2
    lam = dx * dx / (rx * rx) + dy * dy / (ry * ry)
    if lam > 1:
        s = math.sqrt(lam)
        rx, ry = rx * s, ry * s
    num = rx * rx * ry * ry - rx * rx * dy * dy - ry * ry * dx * dx
    den = rx * rx * dy * dy + ry * ry * dx * dx
    co = math.sqrt(max(0.0, num / den))
    if large == sweep:
        co = -co
    cxp, cyp = co * rx * dy / ry, -co * ry * dx / rx
    cx, cy = cxp + (x1 + x2) / 2, cyp + (y1 + y2) / 2

    def ang(ux, uy, vx, vy):
        return math.atan2(ux * vy - uy * vx, ux * vx + uy * vy)

    th1 = ang(1, 0, (dx - cxp) / rx, (dy - cyp) / ry)
    dth = ang((dx - cxp) / rx, (dy - cyp) / ry, (-dx - cxp) / rx, (-dy - cyp) / ry)
    if not sweep and dth > 0:
        dth -= 2 * math.pi
    elif sweep and dth < 0:
        dth += 2 * math.pi
    return [(cx + rx * math.cos(th1 + dth * i / n), cy + ry * math.sin(th1 + dth * i / n)) for i in range(n + 1)]


# favicon.svg 的弧線（viewBox 0 0 64 64）：三段相接的 A 指令
ARCS = [
    (13, 51, 38, 38, 0, 1, 51, 13),
    (51, 13, 23.5, 23.5, 0, 1, 51, 45.5),
    (51, 45.5, 14.5, 14.5, 0, 1, 36.5, 51),
]
SPIRAL = []
for a in ARCS:
    pts = arc_points(*a, n=900)       # 取樣很密（點距遠小於 1 像素），下面用圓點筆刷沿路徑蓋
    SPIRAL += pts if not SPIRAL else pts[1:]


def render(size, art_scale, mode):
    """mode: 'round'（圓角、透明角）或 'square'（滿版）。art_scale：圖案相對於整張圖的縮放。"""
    S = size * SS
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    if mode == "round":
        d.rounded_rectangle((0, 0, S - 1, S - 1), radius=round(S * 14 / 64), fill=BG)
    else:
        d.rectangle((0, 0, S, S), fill=BG)

    k = S / 64 * art_scale
    off = S * (1 - art_scale) / 2

    def P(x, y):
        return (off + x * k, off + y * k)

    # 綠色弧線：粗 3.2、圓頭。用圓點筆刷沿路徑蓋（Pillow 的粗折線接合會有鋸齒）
    r = 3.2 * k / 2
    for x, y in (P(*p) for p in SPIRAL):
        d.ellipse((x - r, y - r, x + r, y + r), fill=GREEN)

    # T：粗 7、方頭（方頭＝線端各多出半個線寬）
    def rect(x0, y0, x1, y1):
        (a, b), (c, e) = P(x0, y0), P(x1, y1)
        d.rectangle((a, b, c, e), fill=INK)

    rect(21 - 3.5, 22 - 3.5, 43 + 3.5, 22 + 3.5)   # 橫
    rect(32 - 3.5, 22 - 3.5, 32 + 3.5, 45 + 3.5)   # 直

    return img.resize((size, size), Image.LANCZOS)


def save(name, img):
    path = OUT / name
    img.save(path, optimize=True)
    print(f"{name:24s} {img.size[0]}x{img.size[1]}  {path.stat().st_size:>6d} bytes")


def main():
    if not OUT.is_dir():
        sys.exit(f"找不到 {OUT}")
    save("icon-192.png", render(192, 1.0, "round"))
    save("icon-512.png", render(512, 1.0, "round"))
    # maskable：安全區是中央直徑 80% 的圓。圖案最遠點離中心約 0.42 倍邊長，縮到 0.8 倍就落在 0.336 < 0.4 內
    save("icon-maskable-512.png", render(512, 0.8, "square"))
    # iOS：滿版方形，圖案略縮一點避免被圓角吃到
    save("apple-touch-icon.png", render(180, 0.9, "square"))


if __name__ == "__main__":
    main()
