#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""표지를 구할 수 없는 전집용 브랜드 플레이스홀더 (300×400, 3:4).

깨진 이미지 대신 '표지 카드'처럼 보이게: 카테고리 색 띠 + 책 아이콘 + 전집명.
"""
import os
import textwrap

from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "assets", "covers")
FONTS = os.path.join(HERE, "..", "fonts")

CREAM = (252, 246, 232)
GREEN = (30, 61, 46)
GREEN_2 = (47, 87, 65)
BUTTER = (246, 218, 127)
LINE = (231, 220, 194)

TINT = {
    "오감·통합": (231, 239, 230),
    "창작": (251, 241, 203),
    "생활동화": (248, 234, 223),
    "자연관찰": (226, 237, 226),
    "예술·단품": (245, 233, 226),
    "인지(실사)": (232, 238, 242),
}

# (id, 전집명, 출판사, 카테고리)
ITEMS = [
    ("abek", "아베크랑팡", "한국몬테소리", "창작"),
    ("babysez", "베이비 세이즈·명화북", "두두스토리", "예술·단품"),
    ("eommababy", "아임 어 리틀 (엄마 아기 책)", "아가월드", "자연관찰"),
    ("hattang", "하뚱 톡톡북", "하뚱(처음교육)", "인지(실사)"),
    ("malhagi", "말하기", "프뢰벨", "창작"),
    ("ririsup", "리리의 숲", "그레이트북스", "창작"),
    ("yeongad", "영아다중", "프뢰벨", "오감·통합"),
]


def wrap(d, text, font, maxw):
    lines, cur = [], ""
    for ch in text:
        if d.textlength(cur + ch, font=font) <= maxw:
            cur += ch
        else:
            lines.append(cur)
            cur = ch
    if cur:
        lines.append(cur)
    return lines


def main():
    os.makedirs(OUT, exist_ok=True)
    W, H = 300, 400
    title_f = ImageFont.truetype(os.path.join(FONTS, "Pretendard-Bold.otf"), 30)
    pub_f = ImageFont.truetype(os.path.join(FONTS, "Pretendard-Medium.otf"), 15)
    tag_f = ImageFont.truetype(os.path.join(FONTS, "Pretendard-SemiBold.otf"), 12)
    hand_f = ImageFont.truetype(os.path.join(FONTS, "OwnglyphBerryRyeowon.ttf"), 17)

    for bid, name, pub, cat in ITEMS:
        img = Image.new("RGB", (W, H), CREAM)
        d = ImageDraw.Draw(img)
        tint = TINT.get(cat, (240, 236, 222))

        # 위쪽 색 띠 + 아래 여백
        d.rectangle([0, 0, W, 96], fill=tint)
        d.rectangle([0, 96, W, 99], fill=LINE)

        # 책 아이콘
        d.rounded_rectangle([W // 2 - 34, 26, W // 2 + 34, 76], radius=8, fill=CREAM, outline=GREEN_2, width=2)
        d.line([(W // 2, 28), (W // 2, 74)], fill=GREEN_2, width=2)
        for y in (40, 50, 60):
            d.line([(W // 2 - 24, y), (W // 2 - 8, y)], fill=GREEN_2, width=2)
            d.line([(W // 2 + 8, y), (W // 2 + 24, y)], fill=GREEN_2, width=2)

        # 카테고리 태그
        tw = d.textlength(cat, font=tag_f)
        d.rounded_rectangle([W // 2 - tw / 2 - 10, 118, W // 2 + tw / 2 + 10, 142], radius=12,
                            fill=BUTTER if cat == "창작" else tint, outline=LINE)
        d.text((W // 2 - tw / 2, 122), cat, font=tag_f, fill=GREEN)

        # 전집명
        lines = wrap(d, name, title_f, W - 48)[:3]
        y = 168
        for ln in lines:
            lw = d.textlength(ln, font=title_f)
            d.text(((W - lw) / 2, y), ln, font=title_f, fill=GREEN)
            y += 40

        # 출판사
        pw = d.textlength(pub, font=pub_f)
        d.text(((W - pw) / 2, y + 8), pub, font=pub_f, fill=GREEN_2)

        # 아래 서명
        d.line([(36, H - 62), (W - 36, H - 62)], fill=LINE, width=1)
        sig = "투아이맘 책가이드"
        sw = d.textlength(sig, font=hand_f)
        d.text(((W - sw) / 2, H - 50), sig, font=hand_f, fill=GREEN_2)

        img.save(os.path.join(OUT, f"{bid}.jpg"), "JPEG", quality=88, optimize=True)
        print("placeholder", bid, os.path.getsize(os.path.join(OUT, f"{bid}.jpg")) // 1024, "KB")


if __name__ == "__main__":
    main()
