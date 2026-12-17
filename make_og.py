#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""공유 미리보기(OG) 이미지 1200×630 — 카톡·인스타 DM에 링크를 붙였을 때 보이는 카드."""
import os

from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
FONTS = os.path.join(HERE, "..", "fonts")
W, H = 1200, 630

CREAM = (252, 246, 232)
GREEN = (30, 61, 46)
GREEN_2 = (47, 87, 65)
BUTTER = (246, 218, 127)
LINE = (231, 220, 194)
CLAY = (180, 112, 63)


def f(name, size):
    return ImageFont.truetype(os.path.join(FONTS, name), size)


def main():
    img = Image.new("RGB", (W, H), CREAM)
    d = ImageDraw.Draw(img)

    # 배경: 오른쪽 아래 아주 옅은 그린 워시 + 버터 원
    d.ellipse([W - 330, H - 290, W + 120, H + 160], fill=(243, 236, 214))
    d.ellipse([-160, -190, 260, 210], fill=(247, 240, 220))

    bold = f("Pretendard-Bold.otf", 62)
    semi = f("Pretendard-SemiBold.otf", 30)
    reg = f("Pretendard-Regular.otf", 26)
    hand = f("OwnglyphBerryRyeowon.ttf", 44)
    tag = f("Pretendard-Bold.otf", 22)

    x = 84
    d.text((x, 86), "@twoai_mom · 무료 나눔", font=tag, fill=GREEN_2)

    d.text((x, 132), "연령별 추천도서 가이드", font=bold, fill=GREEN)
    d.text((x, 214), "책은 좋아할 수 있게, 환경은 관심사 따라.", font=hand, fill=GREEN_2)

    # 배지 3개
    badges = [("전집·낱권 35종", BUTTER, GREEN), ("0~6세 로드맵", (231, 239, 230), GREEN_2),
              ("시기별 구매 기준", CREAM, GREEN_2)]
    bx = x
    for label, bg, fg in badges:
        w = d.textlength(label, font=tag)
        d.rounded_rectangle([bx, 292, bx + w + 40, 292 + 46], radius=23, fill=bg,
                            outline=(235, 213, 136) if bg == BUTTER else LINE, width=2)
        d.text((bx + 20, 292 + 10), label, font=tag, fill=fg)
        bx += w + 40 + 12

    # 카드 미리보기: 책 카드 두 장 느낌
    cy = 386
    d.rounded_rectangle([x, cy, x + 470, cy + 152], radius=20, fill=(255, 253, 247), outline=LINE, width=2)
    d.text((x + 26, cy + 22), "야물야물 그림책", font=f("Pretendard-Bold.otf", 32), fill=GREEN)
    d.text((x + 26, cy + 68), "6~24개월 · 공구 7~8만 원대", font=reg, fill=(84, 102, 90))
    d.text((x + 26, cy + 106), "전권 보드북 · 조작·사운드", font=reg, fill=(84, 102, 90))

    d.rounded_rectangle([x + 494, cy, x + 964, cy + 152], radius=20, fill=(255, 253, 247), outline=LINE, width=2)
    d.text((x + 520, cy + 22), "추피의 생활동화", font=f("Pretendard-Bold.otf", 32), fill=GREEN)
    d.text((x + 520, cy + 68), "18~48개월 · 당근 4.5만 원~", font=reg, fill=(84, 102, 90))
    d.text((x + 520, cy + 106), "81권 가성비 · 3~4세까지", font=reg, fill=(84, 102, 90))

    d.text((x, 568), "스펙·찐반응·실사용 수명·현실 단점까지  ·  hellobaniel-boop.github.io/twoai-book-guide",
           font=reg, fill=(122, 134, 122))

    img.save(os.path.join(HERE, "og.png"), optimize=True)
    print("og.png written", os.path.getsize(os.path.join(HERE, "og.png")) // 1024, "KB")


if __name__ == "__main__":
    main()
