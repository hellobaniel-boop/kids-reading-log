# 투아이 책육아 독서록 📚

@twoai_mom 의 한글·영어도서 추천 + AR 지수·퀴즈번호 + 독서록 웹앱(PWA).

| 탭 | 내용 |
|---|---|
| 📚 한글도서 | **추천 42권 + 무료 e북 13권** · 6~7세 / 초1~2 / 초3+ × 창작·전래 / 과학·지식 / 인물·사회 · 독후활동지 배지 13권 · 카드마다 **📖 전자책 검색**(경기도서관 도서명 검색 직링크) · **무료 e북 13권**(스토리위버 한국어 그림책 1:1 직링크 · 로그인 없이 3권까지, 그 뒤 무료 회원가입) · 무료 전자책 바로가기(두루책방·국립어린이청소년도서관·경기도서관) |
| 🔤 영어도서 (AR) | **AR 60권** · AR 0점대 8 / 1점대 13 / 2점대 13 / 3점대 12 / **4점대 14** · BL·AR Quiz No.·IL·AR Pts · **무료 e북 15권**(Unite for Literacy 1:1 직링크, 가입 없이 바로 읽기 · 9권은 한국어 낭독) · **Oxford Owl 공식 ORT 무료 e북 라이브러리 카드**(OUP 공식 · 3~11세 · 무료 회원가입 후 열람 · 전권 아님, 구매 전 맛보기·레벨 확인용) |
| ✍️ 내 독서록 | 별점·날짜·한 줄 소감, 직접 책 추가, 이번 달/누적/찜 통계, JSON 백업·복원 |

## 배포

정적 파일만으로 동작합니다.

```bash
# 1) 저장소 만들기 (Pickle GitHub 연결에는 저장소 생성 권한이 없어 403이 납니다.
#    GitHub 웹에서 hellobaniel-boop/kids-reading-log 를 public으로 만들거나,
#    GitHub App 설치에 'Repository creation' 권한을 추가한 뒤 아래를 실행하세요.)
git remote add origin https://github.com/hellobaniel-boop/kids-reading-log.git
git branch -M main && git push -u origin main

# 2) GitHub Pages 켜기
gh api -X POST repos/hellobaniel-boop/kids-reading-log/pages \
  -f 'source[branch]=main' -f 'source[path]=/'
```

주소: `https://hellobaniel-boop.github.io/kids-reading-log/`

휴대폰에서 열고 **홈 화면에 추가**하면 앱처럼 설치됩니다.
(iOS 사파리: 공유 → 홈 화면에 추가 / 안드로이드 크롬: ⋮ → 홈 화면에 추가)

## 책 고치기 · 추가하기

`data/ko.json`, `data/en.json` 을 고친 뒤:

```bash
python3 build.py        # template.html + data → index.html
python3 make_icons.py   # 아이콘 다시 만들기 (필요할 때만, 원본 아트 경로를 인자로 넘길 수 있음)
```

아이콘은 `downloads/reading_icon_1_books.png`(책 세 권 + 연필 + 별 아트)에서 만듭니다. `make_icons.py` 가 크림 타일의 테두리·둥근 모서리를 지워 풀블리드 정사각형으로 다듬은 뒤 192 / 512 / 180 / maskable-512 로 저장합니다.

`index.html` 이나 `sw.js` 를 고쳐 이미 설치된 앱에 바로 반영하려면 `sw.js` 의 `CACHE` 버전을 올립니다(현재 `twoai-reading-v6`, 2026-12-25 Oxford Owl ORT 카드 v6).

## 검증 기록

- `test/dom_test.js` — 실제 index.html 의 앱 JS를 미니 DOM에서 실행
  (렌더 수, 구간·연령·주제 필터, 퀴즈번호 복사, 찜, 독서록 저장/새로고침 유지, 직접 추가, 삭제)
- `test/visual_test.py` — 실제 Chromium 390×844 모바일 뷰포트
  (가로 스크롤 없음, 상단 문구, 무료 e북·전자책 링크, 카드별 전자책 검색 링크, 무료 e북 필터·직링크, 탭 전환, AR 필터, 클립보드 값, 시트 저장, 새로고침 후 유지, 백업 파일 다운로드, 콘솔 에러 0)
  · `CHROME_PATH` 환경변수에 Chrome for Testing 실행 파일을 지정하면 돌아갑니다.
  ```bash
  CHROME_PATH=/path/to/chrome-headless-shell python3 test/visual_test.py
  ```
  · 2026-12-10 전자책 검색·무료 e북 추가 때 이 작업 환경에 node·Chromium이 없어 자동 테스트는 돌리지 못했고, 배포된 라이브 화면에서 직접 눌러 확인했습니다.
- 스크린샷: `screenshots/01~11`

## 출처

- **영어도서**: Renaissance **AR BookFinder**(`arbookfind.com`)에서 2026-12-10 직접 조회한
  Book Level(BL)·AR Quiz No.·Interest Level(IL)·AR Points. 추측값 없음.
  카드의 `🔎 AR에서 보기`가 그 책의 AR 상세 페이지(`/BookDetail/{id}`)로 연결됩니다.
- **한글도서**: 알라딘 검색으로 제목·지은이·출판사를 확인했고, 판매지수·리뷰수로 인기도를 확인했습니다.
- **무료 전자책·e북 바로가기** (2026-12-10 링크 응답 확인)
  - 국립어린이청소년도서관 `https://www.nlcy.go.kr/NLCY/main/index.do` — 통합회원(무료) 가입 후 이용. 기관 루트(`https://www.nlcy.go.kr/`)는 410 Gone 이라 하위 주소로 연결했습니다.
  - 경기도서관 전자책 `https://ebook.library.kr/` — 무료 가입 + **경기도민 인증** 필요, 월 대출 권수 제한 있음.
  - Unite for Literacy `https://www.uniteforliteracy.com/` — 가입 없이 무료 열람(원어민 낭독).
    영어도서 15권은 사이트의 책별 직링크(`/unite/{분류}/book?BookId={번호}`)로 연결했고,
    2026-12-10에 15개 주소 모두 HTTP 200 응답을 확인했습니다. 제목·지은이·쪽수(각 12쪽)·한국어 낭독 제공 여부는
    사이트의 책 메타데이터(`books-cloud.uniteforliteracy.com/book/{번호}/book1.json`)에서 확인했습니다.
    이 15권은 AR에 등록되지 않은 책이라 AR 지수·퀴즈번호를 적지 않고 `무료 e북`·`입문/초급` 배지로만 구분했습니다.
  - 경기도서관 전자책 카드별 검색 `https://ebook.library.kr/search?keyword={책 제목}&searchType=title` —
    도서명 검색 결과 화면이 바로 열리는 것을 확인했습니다(대출은 무료 가입 + 경기도민 인증 필요).
  - Oxford Owl Free eBook Library `https://www.oxfordowl.co.uk/library-page?age_group=&book_type=&level=&level_select=&query=&series=Oxford+Reading+Tree&type=book&view=image` — 옥스퍼드 대학교 출판부(OUP) 공식 무료 eBook 라이브러리, 3~11세, 태블릿 친화적, 무료 회원가입/로그인 후 열람(전권은 아니므로 구매 전 맛보기·레벨 확인용). 2026-12-25 직링크로 카드 갱신.
  - 저작권상 각 사이트 콘텐츠를 복제해 넣지 않고 공식 페이지로만 연결합니다.
- **독후활동지**: 예스24 독서지도안(`yes24.com/Mall/School/ReadingGuidance`)에서 책별 제공 여부와
  학년 구분을 확인해 배지로 표시했습니다. PDF를 복제해 넣지 않고 해당 페이지로 링크만 겁니다.
