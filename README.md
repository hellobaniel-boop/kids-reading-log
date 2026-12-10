# 투아이 책육아 독서록 📚

@twoai_mom 의 한글·영어도서 추천 + AR 지수·퀴즈번호 + 독서록 웹앱(PWA).

- **한글도서 40권** — 6~7세 / 초1~2 / 초3+ × 창작·전래 / 과학·지식 / 인물·사회
- **영어도서 60권** — AR 0점대 ~ 4점대, BL·AR Quiz No.·IL·AR Pts 포함
- **내 독서록** — 별점·날짜·한 줄 소감, 직접 책 추가, JSON 백업/복원 (기기 localStorage)

## 배포

정적 파일만으로 동작합니다. GitHub Pages 기준:

```bash
gh repo create hellobaniel-boop/kids-reading-log --public --source=. --push
gh api -X POST repos/hellobaniel-boop/kids-reading-log/pages \
  -f 'source[branch]=main' -f 'source[path]=/' || true
```

주소: `https://hellobaniel-boop.github.io/kids-reading-log/`

휴대폰에서 열고 **홈 화면에 추가**하면 앱처럼 설치됩니다(iOS: 사파리 공유 → 홈 화면에 추가 / 안드로이드: 크롬 ⋮ → 홈 화면에 추가).

## 책 고치기 · 추가하기

`data/ko.json`, `data/en.json` 을 고친 뒤:

```bash
python3 build.py      # template.html + data → index.html
python3 make_icons.py # 아이콘 다시 만들기 (필요할 때만)
```

## AR 지수 출처

모든 영어도서의 Book Level(BL)·AR Quiz No.·Interest Level(IL)·AR Points는
Renaissance **AR BookFinder**(`arbookfind.com`)에서 2026-12-10에 직접 조회한 값입니다.
카드의 `🔎 AR에서 보기` 링크가 해당 책의 AR 상세 페이지로 연결됩니다.
