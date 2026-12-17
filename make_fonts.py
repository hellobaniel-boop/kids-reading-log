#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""브랜드 서체 서브셋: index.html 에 실제로 쓰인 글자만 남겨 woff2 로 만든다.

- Pretendard (본문·정보)  : Regular 400-500 / SemiBold 600 / Bold 700-800
- 온글잎 베리려원 (감성 문구): 철학 문구·서명
원본 OTF 는 work/fonts/, 결과는 ./fonts/ 로.
"""
import os
import re
import subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, "..", "fonts")
OUT = os.path.join(HERE, "fonts")
HTML = os.path.join(HERE, "index.html")

JOBS = [
    ("Pretendard-Regular.otf", "Pretendard-Regular.woff2"),
    ("Pretendard-SemiBold.otf", "Pretendard-SemiBold.woff2"),
    ("Pretendard-Bold.otf", "Pretendard-Bold.woff2"),
    ("OwnglyphBerryRyeowon.ttf", "OwnglyphBerryRyeowon.woff2"),
]


def used_chars():
    html = open(HTML, encoding="utf-8").read()
    # 태그·스크립트를 걷어내고 실제 화면 글자 + JS 로 렌더되는 문자열을 모은다
    chars = set(html)
    chars |= set("0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz")
    chars |= set(" .,:;!?()[]{}<>/\\|-–—…·~*#%&+=@'\"′’“”‘’→←↑↓▾▸★☆✓✕✗♥💛🌱📚🧭💡✅🍼📅⚠️🛒🔍")
    chars |= set("가나다라마바사아자차카타파하")
    return "".join(sorted(c for c in chars if c.strip() or c == " "))


def main():
    os.makedirs(OUT, exist_ok=True)
    txt = used_chars()
    tf = os.path.join(HERE, "_subset.txt")
    open(tf, "w", encoding="utf-8").write(txt)
    print(f"glyphs requested: {len(txt)}")
    for src, dst in JOBS:
        s = os.path.join(SRC, src)
        o = os.path.join(OUT, dst)
        subprocess.run([
            "pyftsubset", s, f"--output-file={o}", "--flavor=woff2",
            f"--text-file={tf}", "--layout-features=*", "--no-hinting",
            "--desubroutinize", "--drop-tables+=DSIG",
        ], check=True)
        print(f"  {dst}: {os.path.getsize(o) / 1024:.1f} KB")
    os.remove(tf)


if __name__ == "__main__":
    main()
