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

    d.text((x, 126), "0-3세 책육아 시작표", font=bold, fill=GREEN)
    d.text((x, 196), "연령별 추천도서 가이드", font=f("Pretendard-SemiBold.otf", 30), fill=GREEN_2)
    d.text((x, 236), "책은 좋아할 수 있게, 환경은 관심사 따라.", font=hand, fill=GREEN_2)

    # 배지 3개
    badges = [("전집·낱권 35종", BUTTER, GREEN), ("0~36개월 로드맵", (231, 239, 230), GREEN_2),
              ("시기별 구매 기준", CREAM, GREEN_2)]
    bx = x
    for label, bg, fg in badges:
        w = d.textlength(label, font=tag)
        d.rounded_rectangle([bx, 292, bx + w + 40, 292 + 46], radius=23, fill=bg,
                            outline=(235, 213, 136) if bg == BUTTER else LINE, width=2)
        d.text((bx + 20, 292 + 10), label, font=tag, fill=fg)
        bx += w + 40 + 12

    # 카드 미리보기: 실제 표지 + 카드
    cy = 384
    cards = [
        (x, "yeomul", "야물야물 그림책", "6~24개월 · 공구 7~8만 원대", "전권 보드북 · 조작·사운드"),
        (x + 494, "chupi", "추피의 생활동화", "18~48개월 · 당근 4.5만 원~", "81권 가성비 · 3~4세까지"),
    ]
    name_f = f("Pretendard-Bold.otf", 30)
    line_f = f("Pretendard-Regular.otf", 22)
    for cx, cid, name, l1, l2 in cards:
        d.rounded_rectangle([cx, cy, cx + 470, cy + 168], radius=20, fill=(255, 253, 247), outline=LINE, width=2)
        try:
            cov = Image.open(os.path.join(HERE, "assets", "covers", cid + ".jpg")).convert("RGB")
            cov.thumbnail((104, 136))
            img.paste(cov, (cx + 20, cy + 16))
            tx = cx + 140
        except Exception:
            tx = cx + 26
        d.text((tx, cy + 30), name, font=name_f, fill=GREEN)
        d.text((tx, cy + 78), l1, font=line_f, fill=(84, 102, 90))
        d.text((tx, cy + 112), l2, font=line_f, fill=(84, 102, 90))

    url_f = f("Pretendard-Regular.otf", 21)
    d.text((x, 578), "표지·스펙·찐반응·실사용 수명·현실 단점까지  ·  hellobaniel-boop.github.io/kids-reading-log/book-guide",
           font=url_f, fill=(122, 134, 122))

    img.save(os.path.join(HERE, "og.png"), optimize=True)
    print("og.png written", os.path.getsize(os.path.join(HERE, "og.png")) // 1024, "KB")


if __name__ == "__main__":
    main()
