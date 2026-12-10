#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""template.html + data/ko.json + data/en.json → index.html

책을 추가하려면 data/*.json 을 고치고 `python3 build.py` 를 다시 실행하면 됩니다.
"""
import json, os

HERE = os.path.dirname(os.path.abspath(__file__))

def load(name):
    with open(os.path.join(HERE, "data", name), encoding="utf-8") as f:
        return json.load(f)

def main():
    ko = load("ko.json")
    en = load("en.json")
    books = []
    for b in ko:
        books.append({"kind": "ko", **b})
    for b in en:
        books.append({"kind": "en", **b})
    data = json.dumps(books, ensure_ascii=False, separators=(",", ":"))
    tpl = open(os.path.join(HERE, "template.html"), encoding="utf-8").read()
    out = tpl.replace("/*__DATA__*/[]", data)
    with open(os.path.join(HERE, "index.html"), "w", encoding="utf-8") as f:
        f.write(out)
    print(f"index.html ← 한글 {len(ko)}권 + 영어 {len(en)}권 = {len(books)}권 ({len(out):,} bytes)")

if __name__ == "__main__":
    main()
