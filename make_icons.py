#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""아이콘 생성: icon-192 / icon-512 / icon-maskable-512 / apple-touch-icon(180).

투아이맘 브랜드 컬러(#1E3D2E 딥그린 · #FCF6E8 웜크림 · #F6DA7F 버터옐로우)로
'펼친 책 + 책갈피 하트' 를 직접 그린다. 외부 이미지 없이 Pillow 만 사용.
"""
import os

from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
S = 1024

GREEN = (30, 61, 46)
GREEN_2 = (47, 87, 65)
CREAM = (252, 246, 232)
PAPER = (255, 252, 242)
BUTTER = (246, 218, 127)
LINE = (215, 232, 210)


def rr(d, box, r, fill=None, outline=None, width=1):
    d.rounded_rectangle(box, radius=r, fill=fill, outline=outline, width=width)


def heart(d, cx, cy, w, color):
    r = w * 0.30
    d.ellipse([cx - w * 0.5, cy - w * 0.34, cx - w * 0.5 + 2 * r, cy - w * 0.34 + 2 * r], fill=color)
    d.ellipse([cx + w * 0.5 - 2 * r, cy - w * 0.34, cx + w * 0.5, cy - w * 0.34 + 2 * r], fill=color)
    d.polygon([(cx - w * 0.49, cy - w * 0.05), (cx + w * 0.49, cy - w * 0.05), (cx, cy + w * 0.52)], fill=color)


def art(size=S, bleed=False):
    """bleed=True → maskable: 배경을 끝까지 채우고 그림은 안전영역(80%)에."""
    img = Image.new("RGB", (size, size), GREEN)
    d = ImageDraw.Draw(img)
    k = size / 1024.0

    # 위쪽에 아주 옅은 그린 그라데이션 (깊이감)
    for i in range(int(size * 0.55)):
        a = int(16 * (1 - i / (size * 0.55)))
        d.line([(0, i), (size, i)], fill=(GREEN[0] + a // 3, GREEN[1] + a // 2, GREEN[2] + a // 2))

    if not bleed:
        # 모서리를 살짝 둥글게 (홈 화면 아이콘 느낌)
        mask = Image.new("L", (size, size), 0)
        ImageDraw.Draw(mask).rounded_rectangle([0, 0, size - 1, size - 1], radius=int(size * 0.22), fill=255)
        out = Image.new("RGB", (size, size), CREAM)
        out.paste(img, (0, 0), mask)
        img = out
        d = ImageDraw.Draw(img)

    sc = 0.82 if bleed else 1.0  # 안전영역

    def P(v):
        return size / 2 + (v - 512) * k * sc

    def L(v):
        return size / 2 + (v - 512) * k * sc

    def box(x1, y1, x2, y2):
        return [L(x1), L(y1), L(x2), L(y2)]

    # 책 뒤 그림자
    rr(d, box(206, 330, 838, 792), int(46 * k * sc), fill=(16, 38, 27))
    # 왼쪽 페이지
    d.polygon([(L(232), L(368)), (L(500), L(408)), (L(500), L(742)), (L(232), L(702))], fill=CREAM)
    # 오른쪽 페이지
    d.polygon([(L(524), L(408)), (L(792), L(368)), (L(792), L(702)), (L(524), L(742))], fill=PAPER)
    # 책등 그림자
    d.polygon([(L(500), L(408)), (L(524), L(408)), (L(524), L(742)), (L(500), L(742))], fill=(228, 216, 186))
    # 페이지 위 글줄 (왼쪽)
    for y in (472, 528, 584):
        rr(d, box(288, y, 452, y + 16), int(8 * k * sc), fill=LINE)
    # 페이지 위 글줄 (오른쪽)
    for x1, x2, y in ((568, 736, 472), (568, 690, 528), (568, 736, 584)):
        rr(d, box(x1, y, x2, y + 16), int(8 * k * sc), fill=LINE)
    # 책갈피 리본
    d.polygon([(L(648), L(408)), (L(712), L(398)), (L(712), L(596)), (L(680), L(566)), (L(648), L(596))], fill=BUTTER)
    # 하트 (오른쪽 페이지 아래)
    heart(d, L(640), L(652), 92 * k * sc, (210, 118, 92))
    # 새싹 (위)
    d.line([(L(512), L(332)), (L(512), L(250))], fill=BUTTER, width=max(3, int(15 * k * sc)))
    d.ellipse(box(462, 236, 512, 288), fill=BUTTER)
    d.ellipse(box(516, 208, 574, 266), fill=BUTTER)
    return img


def main():
    art(1024).resize((512, 512), Image.LANCZOS).save(os.path.join(HERE, "icon-512.png"))
    art(1024).resize((192, 192), Image.LANCZOS).save(os.path.join(HERE, "icon-192.png"))
    art(1024, bleed=True).resize((512, 512), Image.LANCZOS).save(os.path.join(HERE, "icon-maskable-512.png"))
    art(1024).resize((180, 180), Image.LANCZOS).save(os.path.join(HERE, "apple-touch-icon.png"))
    print("icons written")


if __name__ == "__main__":
    main()
