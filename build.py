#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Build index.html — 투아이맘 연령별 추천도서 가이드 (PWA).

data_books.py → template.html 의 __BOOKS__ / __STAGES__ / __CRITERIA__ /
__CHECKS__ / __NBOOK__ 자리표시자를 채운다.
"""
import json
import os

from data_books import (BOOKS, CHECK_MAIN, CHECKS, CRITERIA, INTRO, LIST_AGE,
                        LIST_FIELD, LIST_TASTE, NAME2ID, STAGES, TABLE)

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "index.html")
TPL = os.path.join(HERE, "template.html")
COVER_VER = "v6"  # 표지 이미지를 교체할 때 올린다 (index.json·sw 캐시 버전과 함께)


def j(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":"))


def main():
    tpl = open(TPL, encoding="utf-8").read()

    # 표지 경로 주입 + 파일 존재 확인
    covers_dir = os.path.join(HERE, "assets", "covers")
    for b in BOOKS:
        path = f"assets/covers/{b['id']}.jpg"
        assert os.path.exists(os.path.join(HERE, path)), f"missing cover {b['id']}"
        # 표지를 바꿔도 기기에 남은 예전 이미지가 보이지 않도록 버전을 붙인다
        b["cover"] = f"{path}?{COVER_VER}"

    # 검증: id 중복·로드맵 참조 확인
    ids = [b["id"] for b in BOOKS]
    assert len(ids) == len(set(ids)), "duplicate book id"
    name2id = {k: (v if v in ids else None) for k, v in NAME2ID.items()}
    for s in STAGES:
        for k in ("label", "sub", "kw", "rows", "examples", "checks", "tip", "fails"):
            assert s.get(k) is not None, f"stage {s['key']} missing {k}"
    for b in BOOKS:
        for k in ("id", "name", "pub", "cat", "sum", "vol", "price", "sale", "dang",
                  "react", "life", "bad", "tip", "trend", "cover"):
            assert b.get(k), f"{b['id']} missing {k}"
        assert b["m0"] < b["m1"], b["id"]

    html = (tpl.replace("__BOOKS__", j(BOOKS))
               .replace("__STAGES__", j(STAGES))
               .replace("__CRITERIA__", j(CRITERIA))
               .replace("__CHECKS__", j(CHECKS))
               .replace("__NBOOK__", str(len(BOOKS)))
               .replace("__TABLE__", j(TABLE))
               .replace("__CHECKMAIN__", j(CHECK_MAIN))
               .replace("__LISTAGE__", j(LIST_AGE))
               .replace("__LISTFIELD__", j(LIST_FIELD))
               .replace("__LISTTASTE__", j(LIST_TASTE))
               .replace("__INTRO__", j(INTRO))
               .replace("const KEY = 'twoaibook.v1';",
                        "const KEY = 'twoaibook.v1';\nconst NAME2ID = " + j(name2id) + ";"))

    assert "__" not in html.replace("__proto__", ""), "unreplaced placeholder"

    # 표지 목록 (sw.js 사전 캐시용)
    import json as _json
    covers = sorted(b["cover"] for b in BOOKS)
    with open(os.path.join(HERE, "assets", "covers", "index.json"), "w", encoding="utf-8") as f:
        _json.dump(covers, f, ensure_ascii=False)

    with open(OUT, "w", encoding="utf-8") as f:
        f.write(html)
    picks = sum(1 for b in BOOKS if b.get("pick"))
    print(f"wrote {OUT} · {len(html):,} chars · books {len(BOOKS)} · picks {picks} · stages {len(STAGES)}")


if __name__ == "__main__":
    main()
