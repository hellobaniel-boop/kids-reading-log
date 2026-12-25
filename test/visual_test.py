#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""실제 Chromium으로 index.html 을 띄워 모바일 화면/동작을 검증하고 스크린샷을 남긴다."""
import os, sys, json, time, threading, functools
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.path.join(ROOT, "screenshots")
CHROME = os.environ.get("CHROME_PATH", "/workspace/work/_chrome/chrome-headless-shell-linux64/chrome-headless-shell")
LIBS = "/workspace/.chromedeps/usr/lib/x86_64-linux-gnu"
PORT = 8779
URL = f"http://127.0.0.1:{PORT}/index.html"

def serve():
    handler = functools.partial(SimpleHTTPRequestHandler, directory=ROOT)
    httpd = ThreadingHTTPServer(("127.0.0.1", PORT), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd

os.makedirs(SHOTS, exist_ok=True)
os.environ["LD_LIBRARY_PATH"] = LIBS + ":" + os.environ.get("LD_LIBRARY_PATH", "")

fails, passes = [], []

def ok(name, cond, extra=""):
    (passes if cond else fails).append(name)
    print(("  ✓ " if cond else "  ✗ ") + name + (f"  → {extra}" if (extra and not cond) else ""))

def main():
    if not os.path.exists(CHROME):
        print(f"chrome 실행 파일이 없습니다: {CHROME}\nCHROME_PATH 환경변수로 Chrome for Testing 실행 파일을 지정하세요.")
        return 2
    httpd = serve()
    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path=CHROME, headless=True,
            args=["--no-sandbox", "--disable-dev-shm-usage", "--font-render-hinting=none"],
        )
        ctx = browser.new_context(
            viewport={"width": 390, "height": 844}, device_scale_factor=2,
            is_mobile=True, has_touch=True, locale="ko-KR", timezone_id="Asia/Seoul",
        )
        ctx.grant_permissions(["clipboard-read", "clipboard-write"], origin=f"http://127.0.0.1:{PORT}")
        page = ctx.new_page()
        errors = []
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
        # 컨테이너에는 한글/라틴 산세리프가 없어 미리보기용 폰트만 주입한다(앱 CSS는 그대로).
        page.goto(URL, wait_until="networkidle")
        page.add_style_tag(content="""
          @font-face{font-family:'PreviewSans';src:url('/test/fonts/NotoSansKR.ttf') format('truetype');font-weight:100 900;font-display:block}
          body,.hero h1,.ctitle h3,.th h2{font-family:'PreviewSans',-apple-system,'Apple SD Gothic Neo',sans-serif !important}
        """)
        page.wait_for_timeout(600)
        page.wait_for_selector(".card", timeout=8000)

        print("── 레이아웃 (390×844)")
        ok("가로 스크롤 없음", page.evaluate("document.documentElement.scrollWidth <= window.innerWidth"),
           page.evaluate("document.documentElement.scrollWidth + '/' + window.innerWidth"))
        ok("한글 카드 55", page.locator("#ko-cards .card").count() == 55, page.locator("#ko-cards .card").count())
        ok("영어 카드 75", page.locator("#en-cards .card").count() == 75, page.locator("#en-cards .card").count())
        ok("탭 3개", page.locator(".tab").count() == 3)
        ok("히어로 카운터", page.locator("#s-ko").inner_text() == "55")
        ok("상단 부제 사실 문구", "엄마표 책육아 맘들이 검증한 필독서" in page.locator(".hero p.sub").inner_text(),
           page.locator(".hero p.sub").inner_text())

        print("── 무료 e북 바로가기")
        ko_ebooks = page.eval_on_selector_all(
            "#view-ko .ebook", "els => els.map(e => e.textContent.trim() + '|' + e.getAttribute('href') + '|' + e.getAttribute('target'))")
        ok("한글도서 e북 링크 3개", len(ko_ebooks) == 3, ko_ebooks)
        ok("두루책방 링크",
           any("두루책방" in s and "http://xn--hu1b40go5ck8x.com/|_blank" in s for s in ko_ebooks), ko_ebooks)
        ok("국립어린이청소년도서관 링크",
           any("국립어린이청소년도서관" in s and "https://www.nlcy.go.kr/NLCY/main/index.do|_blank" in s for s in ko_ebooks), ko_ebooks)
        ok("경기도서관 링크",
           any("경기도서관" in s and "https://ebook.library.kr/|_blank" in s for s in ko_ebooks), ko_ebooks)
        ok("한글 e북 이용 안내 문구", "회원가입" in page.locator("#view-ko .ebook-note").inner_text())
        for eb in page.locator("#view-ko .ebook").all():
            bb = eb.bounding_box()
            ok("e북 버튼 화면 안", bb and bb["x"] >= 0 and bb["x"] + bb["width"] <= 390, bb)
        page.screenshot(path=os.path.join(SHOTS, "01-ko-top.png"))

        # 카드 하나가 화면 안에 들어오는지
        box = page.locator("#ko-cards .card").first.bounding_box()
        ok("카드 폭이 화면 안", box and box["width"] <= 390, box)

        print("── 한글 무료 e북(스토리위버)")
        page.click('#age-chips [data-age="free"]')
        page.wait_for_timeout(300)
        ok("무료 e북 칩 = 13권", page.locator("#ko-cards .card").count() == 13, page.locator("#ko-cards .card").count())
        ko_free = page.eval_on_selector_all(
            "#ko-cards .readbtn", "els => els.map(e => e.getAttribute('href') + '|' + e.getAttribute('target'))")
        ok("한글 무료 e북 직링크 13개", len(ko_free) == 13, len(ko_free))
        ok("스토리위버 읽기 주소",
           all(s.startswith("https://storyweaver.org.in/en/stories/") and "?mode=read" in s for s in ko_free), ko_free[:2])
        ok("새 창으로 열림", all(s.endswith("|_blank") for s in ko_free))
        kotext = page.locator("#ko-cards").inner_text()
        ok("3권 한도 안내", "로그인 없이 3권까지" in kotext and "3권 뒤에는 무료 회원가입" in kotext)
        ok("쪽수 표시", "7쪽" in kotext and "23쪽" in kotext)
        ok("가짜 AR 수치 없음(한글)", "null" not in kotext and "undefined" not in kotext, kotext[:80])
        page.evaluate("window.scrollTo(0, 620)")
        page.wait_for_timeout(250)
        page.screenshot(path=os.path.join(SHOTS, "15-ko-free.png"))
        page.locator("#ko-cards .card").first.screenshot(path=os.path.join(SHOTS, "17-card-ko-free.png"))
        page.click('#age-chips [data-age="all"]')
        page.wait_for_timeout(250)
        page.evaluate("window.scrollTo(0,0)")
        page.wait_for_timeout(200)

        print("── 카드별 전자책 검색 링크")
        ek = page.eval_on_selector_all(
            "#ko-cards .eklink", "els => els.map(e => e.getAttribute('href') + '|' + e.getAttribute('target'))")
        ok("한글 카드마다 전자책 검색 42개", len(ek) == 42, len(ek))
        ok("경기도서관 도서명 검색 URL",
           all(s.startswith("https://ebook.library.kr/search?keyword=") and "searchType=title" in s for s in ek))
        ok("전자책 검색은 새 창", all(s.endswith("|_blank") for s in ek))
        ok("첫 카드 검색어에 책 제목", "keyword=%EA%B5%AC%EB%A6%84%EB%B9%B5" in ek[0], ek[0])
        bb = page.locator("#ko-cards .eklink").first.bounding_box()
        ok("전자책 검색 버튼 화면 안", bb and bb["x"] >= 0 and bb["x"] + bb["width"] <= 390, bb)
        page.evaluate("window.scrollTo(0, 560)")
        page.wait_for_timeout(250)
        page.screenshot(path=os.path.join(SHOTS, "02-ko-cards.png"))

        # 지도안 배지 카드 / 대표 카드 확대 캡처
        page.locator("#ko-cards .card", has_text="돼지책").first.scroll_into_view_if_needed()
        page.wait_for_timeout(250)
        page.locator("#ko-cards .card", has_text="돼지책").first.screenshot(
            path=os.path.join(SHOTS, "10-card-guide.png"))

        print("── 영어 탭")
        page.click('.tab[data-tab="en"]')
        page.wait_for_timeout(350)
        ok("영어 뷰 보임", page.locator("#view-en").is_visible() and not page.locator("#view-ko").is_visible())
        en_ebooks = page.eval_on_selector_all(
            "#view-en .ebook", "els => els.map(e => e.textContent.trim() + '|' + e.getAttribute('href') + '|' + e.getAttribute('target'))")
        ok("영어도서 e북 링크 2개", len(en_ebooks) == 2, en_ebooks)
        ok("Unite for Literacy 링크",
           any("Unite for Literacy" in s and "https://www.uniteforliteracy.com/|_blank" in s for s in en_ebooks), en_ebooks)
        ok("Oxford Owl 공식 ORT 라이브러리 직링크",
           any("Oxford Owl" in s and "https://www.oxfordowl.co.uk/library-page?" in s and "series=Oxford+Reading+Tree" in s and "type=book" in s and s.endswith("|_blank") for s in en_ebooks), en_ebooks)
        ok("Oxford Owl 카드 안내 사실 문구",
           all(t in page.locator("#eb-owl").inner_text() for t in ["OUP 공식", "3~11세", "무료 회원가입", "전권은 아니라"]),
           page.locator("#eb-owl").inner_text())

        page.evaluate("window.scrollTo(0,0)")
        page.wait_for_timeout(200)
        page.screenshot(path=os.path.join(SHOTS, "03-en-top.png"))
        print("── 무료 e북 바로 읽기(영어)")
        page.click('#band-chips [data-band="free"]')
        page.wait_for_timeout(300)
        ok("무료 e북 칩 = 15권", page.locator("#en-cards .card").count() == 15, page.locator("#en-cards .card").count())
        free_links = page.eval_on_selector_all(
            "#en-cards .readbtn", "els => els.map(e => e.getAttribute('href') + '|' + e.getAttribute('target'))")
        ok("무료 e북 직링크 15개", len(free_links) == 15, len(free_links))
        ok("Unite for Literacy 1:1 주소",
           all("uniteforliteracy.com/unite/" in s and "BookId=" in s for s in free_links), free_links[:2])
        ok("새 창으로 열림", all(s.endswith("|_blank") for s in free_links))
        ok("가짜 AR 수치 없음", "AR null" not in page.locator("#en-cards").inner_text()
           and "undefined" not in page.locator("#en-cards").inner_text())
        ok("한국어 낭독 표시", page.locator("#en-cards").inner_text().count("한국어 낭독") >= 9,
           page.locator("#en-cards").inner_text().count("한국어 낭독"))
        page.screenshot(path=os.path.join(SHOTS, "12-en-free.png"))
        page.locator("#en-cards .card").first.screenshot(path=os.path.join(SHOTS, "13-card-free.png"))
        page.click('#band-chips [data-band="all"]')
        page.wait_for_timeout(250)

        page.evaluate("window.scrollTo(0, 520)")
        page.wait_for_timeout(250)
        page.screenshot(path=os.path.join(SHOTS, "04-en-cards.png"))

        print("── AR 구간 필터")
        for band, expect in [("4", 14), ("0", 8), ("2", 13)]:
            page.click(f'#band-chips [data-band="{band}"]')
            page.wait_for_timeout(220)
            n = page.locator("#en-cards .card").count()
            ok(f"AR {band}점대 {expect}권", n == expect, f"{n}권")
        page.click('#band-chips [data-band="4"]')
        page.wait_for_timeout(250)
        page.evaluate("window.scrollTo(0, 430)")
        page.wait_for_timeout(200)
        page.screenshot(path=os.path.join(SHOTS, "05-en-ar4.png"))

        page.locator("#en-cards .card", has_text="Charlotte").first.screenshot(
            path=os.path.join(SHOTS, "11-card-ar44.png"))

        print("── AR 퀴즈번호 복사")
        first_copy = page.locator("#en-cards .copybtn").first
        quiz = first_copy.get_attribute("data-copy")
        first_copy.click()
        page.wait_for_timeout(400)
        clip = page.evaluate("navigator.clipboard.readText()")
        ok("클립보드 값 일치", clip.strip() == str(quiz), f"{clip!r} vs {quiz}")
        ok("버튼이 복사됨 표시", "복사됨" in first_copy.inner_text(), first_copy.inner_text())

        print("── 독서록 작성 → 새로고침 유지")
        page.locator("#en-cards .card").first.locator('[data-rec]').click()
        page.wait_for_timeout(350)
        ok("시트 열림", page.locator("#sheet").is_visible())
        page.screenshot(path=os.path.join(SHOTS, "06-sheet.png"))
        page.click('#sh-stars [data-r="4"]')
        page.fill("#sh-note", "아이가 마지막 장면에서 계속 웃었어요")
        page.click("#sh-save")
        page.wait_for_timeout(350)
        ok("시트 닫힘", not page.locator("#sheet").is_visible())
        ok("기록 카운터 1", page.locator("#s-rec").inner_text() == "1", page.locator("#s-rec").inner_text())
        page.reload(wait_until="networkidle")
        page.wait_for_timeout(500)
        ok("새로고침 후 기록 유지", page.locator("#s-rec").inner_text() == "1", page.locator("#s-rec").inner_text())
        page.click('.tab[data-tab="en"]')
        page.wait_for_timeout(300)
        ok("카드에 '읽음' 반영", page.locator("#en-cards").inner_text().count("독서록 수정") >= 1)

        print("── 내 독서록 화면")
        page.click('.tab[data-tab="log"]')
        page.wait_for_timeout(400)
        body = page.locator("#log-body").inner_text()
        ok("기록 표시", "웃었어요" in body, body[:120])
        ok("이번 달 1권", page.locator("#st-month").inner_text().startswith("1"), page.locator("#st-month").inner_text())
        ok("별점 표시", "★★★★" in body)
        page.evaluate("window.scrollTo(0,0)")
        page.wait_for_timeout(200)
        page.screenshot(path=os.path.join(SHOTS, "07-log.png"))

        print("── 찜한 책")
        page.click('.tab[data-tab="ko"]')
        page.wait_for_timeout(250)
        page.locator("#ko-cards .card").nth(1).locator('[data-fav]').click()
        page.wait_for_timeout(250)
        page.click('.tab[data-tab="log"]')
        page.wait_for_timeout(250)
        page.click('#log-chips [data-log="wish"]')
        page.wait_for_timeout(300)
        ok("찜 목록에 표시", page.locator("#log-body .rec").count() == 1, page.locator("#log-body .rec").count())
        page.screenshot(path=os.path.join(SHOTS, "08-wish.png"))

        print("── 직접 추가")
        page.click("#btn-add")
        page.wait_for_timeout(300)
        page.fill("#ad-title", "할머니가 읽어 준 옛이야기")
        page.fill("#ad-author", "김유정")
        ok("한글책이면 AR칸 숨김", not page.locator("#ad-quiz-wrap").is_visible() and not page.locator("#ad-ar-wrap").is_visible())
        page.click('#ad-kind [data-k="en"]')
        page.wait_for_timeout(150)
        ok("영어책이면 AR칸 표시", page.locator("#ad-quiz-wrap").is_visible() and page.locator("#ad-ar-wrap").is_visible())
        page.click('#ad-kind [data-k="ko"]')
        page.wait_for_timeout(150)
        page.click('#ad-stars [data-r="5"]')
        page.fill("#ad-note", "아이가 또 읽자고 했어요")
        page.screenshot(path=os.path.join(SHOTS, "09-add.png"))
        page.click("#ad-save")
        page.wait_for_timeout(400)
        ok("직접 추가 후 2권", page.locator("#st-total").inner_text().startswith("2"), page.locator("#st-total").inner_text())

        print("── 백업 파일")
        with page.expect_download(timeout=8000) as dl:
            page.click("#btn-backup")
        d = dl.value
        fn = d.suggested_filename
        path = os.path.join(SHOTS, "_backup.json")
        d.save_as(path)
        data = json.load(open(path, encoding="utf-8"))
        ok("백업 JSON 내용", data.get("app") == "twoai-reading-log" and len(data.get("recs", [])) == 2, fn)
        ok("백업 파일명", fn.startswith("투아이독서록_백업_"), fn)
        os.remove(path)

        print("── 콘솔 오류")
        ok("콘솔 에러 없음", len(errors) == 0, "; ".join(errors[:3]))

        browser.close()
    httpd.shutdown()

    print(f"\n결과: {len(passes)} 통과 / {len(fails)} 실패")
    if fails:
        print("실패:", fails)
    return 0 if not fails else 1

if __name__ == "__main__":
    sys.exit(main())
