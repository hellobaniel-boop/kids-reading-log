#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""투아이 책육아 독서록 아이콘 생성 (192 / 512 / maskable-512 / apple-touch 180)."""
import math, os
from PIL import Image, ImageDraw, ImageFilter

OUT = os.path.dirname(os.path.abspath(__file__))
NOM, SS = 512, 8
S = NOM * SS

CREAM   = (255, 250, 242)
GLOW_TR = (251, 232, 201)
GLOW_L  = (233, 240, 227)
GREEN   = (79, 107, 78)
GREEN_D = (62, 86, 61)
PAGE    = (252, 243, 226)
PAGE_L  = (255, 251, 240)
EDGE    = (214, 190, 160)
RIBBON  = (217, 106, 87)
BUTTER  = (247, 230, 184)
SHADOW  = (150, 115, 85)

def sc(v): return v * SS

def background():
    small = 256
    img = Image.new("RGB", (small, small), CREAM)
    d = ImageDraw.Draw(img, "RGBA")
    for (cx, cy, r, col, a) in [(0.95, -0.05, 0.75, GLOW_TR, 170), (0.0, 0.15, 0.62, GLOW_L, 150), (0.5, 1.05, 0.7, (253, 241, 227), 160)]:
        layer = Image.new("RGBA", (small, small), (0, 0, 0, 0))
        dl = ImageDraw.Draw(layer)
        R = r * small
        dl.ellipse([cx*small-R, cy*small-R, cx*small+R, cy*small+R], fill=col + (a,))
        layer = layer.filter(ImageFilter.GaussianBlur(small * 0.16))
        img = Image.alpha_composite(img.convert("RGBA"), layer).convert("RGB")
    return img.resize((S, S), Image.LANCZOS)

def rounded(d, box, r, fill):
    d.rounded_rectangle([sc(v) for v in box], radius=sc(r), fill=fill)

def draw_book(size):
    """표지(딥그린) + 크림 라벨 + 코랄 리본 — 작은 크기에서도 책으로 읽히게."""
    img = background().resize((size, size), Image.LANCZOS).convert("RGBA")
    k = size / NOM
    def P(v): return v * k
    CX, CY = NOM / 2, NOM / 2
    W, H = 104, 132         # half width / half height of cover

    # 그림자
    sh = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    ds = ImageDraw.Draw(sh)
    ds.rounded_rectangle([P(CX-W+8), P(CY+H-10), P(CX+W+10), P(CY+H+14)], radius=P(16), fill=SHADOW + (54,))
    sh = sh.filter(ImageFilter.GaussianBlur(P(12)))
    img = Image.alpha_composite(img, sh)
    d = ImageDraw.Draw(img, "RGBA")

    # 표지
    d.rounded_rectangle([P(CX-W), P(CY-H), P(CX+W), P(CY+H)], radius=P(20), fill=GREEN)
    # 책등
    d.rounded_rectangle([P(CX-W), P(CY-H), P(CX-W+17), P(CY+H)], radius=P(20), fill=GREEN_D)
    d.rectangle([P(CX-W+9), P(CY-H+10), P(CX-W+17), P(CY+H-10)], fill=GREEN_D)
    # 리본 (위로 삐죽)
    d.polygon([(P(CX+46), P(CY-H-16)), (P(CX+74), P(CY-H-16)), (P(CX+74), P(CY-H+34)),
               (P(CX+60), P(CY-H+20)), (P(CX+46), P(CY-H+34))], fill=RIBBON)
    # 크림 라벨
    d.rounded_rectangle([P(CX-52), P(CY-72), P(CX+52), P(CY+64)], radius=P(12), fill=PAGE_L)
    # 라벨 위 글줄
    for i, wd in enumerate([56, 64, 38]):
        y = CY - 44 + i * 22
        d.rounded_rectangle([P(CX-36), P(y), P(CX-36+wd), P(y+8)], radius=P(4), fill=PAGE if i == 2 else EDGE)
    # 라벨 아래 하트
    hx, hy, hs = CX, CY + 40, 16
    def heart(cx, cy, s, fill):
        r = s * 0.52
        d.ellipse([P(cx-r), P(cy-r), P(cx), P(cy+r)], fill=fill)
        d.ellipse([P(cx), P(cy-r), P(cx+r), P(cy+r)], fill=fill)
        d.polygon([(P(cx-r*1.02), P(cy+r*0.2)), (P(cx+r*1.02), P(cy+r*0.2)), (P(cx), P(cy+r*1.55))], fill=fill)
    heart(hx, hy, hs, RIBBON)
    return img

def save(img, name, size):
    img.resize((size, size), Image.LANCZOS).convert("RGB").save(os.path.join(OUT, name), optimize=True)
    print("wrote", name, size)

def main():
    any_icon = draw_book(1024)
    save(any_icon, "icon-192.png", 192)
    save(any_icon, "icon-512.png", 512)
    save(any_icon, "apple-touch-icon.png", 180)

    # maskable: 축소 배치 (안전영역 80% 원 안)
    small = draw_book(1024)
    canvas = Image.new("RGB", (1024, 1024), CREAM)
    inner = small.resize((760, 760), Image.LANCZOS)
    canvas.paste(inner, (132, 132))
    canvas.save(os.path.join(OUT, "icon-maskable-512.png"), optimize=True)
    print("wrote icon-maskable-512.png")

if __name__ == "__main__":
    main()
