#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Build index.html — 투아이맘 연령별 추천도서 가이드 (PWA).

data_books.py → template.html 의 __BOOKS__ / __STAGES__ / __CRITERIA__ /
__CHECKS__ / __NBOOK__ 자리표시자를 채운다.
"""
import json
import os

from data_books import BOOKS, CHECKS, CRITERIA, STAGES

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "index.html")
TPL = os.path.join(HERE, "template.html")


def j(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":"))


def main():
    tpl = open(TPL, encoding="utf-8").read()

    # 검증: id 중복·로드맵 참조 확인
    ids = [b["id"] for b in BOOKS]
    assert len(ids) == len(set(ids)), "duplicate book id"
    for s in STAGES:
        for pid in s["picks"]:
            assert pid in ids, f"stage {s['key']} references unknown {pid}"
    for b in BOOKS:
        for k in ("id", "name", "pub", "cat", "sum", "vol", "price", "sale", "dang",
                  "react", "life", "bad", "tip", "trend"):
            assert b.get(k), f"{b['id']} missing {k}"
        assert b["m0"] < b["m1"], b["id"]

    html = (tpl.replace("__BOOKS__", j(BOOKS))
               .replace("__STAGES__", j(STAGES))
               .replace("__CRITERIA__", j(CRITERIA))
               .replace("__CHECKS__", j(CHECKS))
               .replace("__NBOOK__", str(len(BOOKS))))

    assert "__" not in html.replace("__proto__", ""), "unreplaced placeholder"

    with open(OUT, "w", encoding="utf-8") as f:
        f.write(html)
    picks = sum(1 for b in BOOKS if b.get("pick"))
    print(f"wrote {OUT} · {len(html):,} chars · books {len(BOOKS)} · picks {picks} · stages {len(STAGES)}")


if __name__ == "__main__":
    main()
