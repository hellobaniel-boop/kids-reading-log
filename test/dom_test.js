/**
 * 미니 DOM 스텁으로 index.html 의 실제 앱 JS를 실행해 렌더 결과/저장 로직을 검증한다.
 * 사용: node test/dom_test.js
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const js = html.match(/<script>([\s\S]*?)<\/script>/)[1];

/* ---------------- DOM 스텁 ---------------- */
class El {
  constructor(id, tag) {
    this.id = id || ''; this.tagName = tag || 'DIV';
    this._html = ''; this._text = ''; this.value = ''; this.dataset = {};
    this.children = []; this.handlers = {};
    this._cls = new Set(); this.attrs = {};
  }
  set innerHTML(v) { this._html = String(v); }
  get innerHTML() { return this._html; }
  set textContent(v) { this._text = String(v); }
  get textContent() { return this._text; }
  get classList() {
    const s = this._cls;
    return {
      add: (c) => s.add(c), remove: (c) => s.delete(c),
      contains: (c) => s.has(c),
      toggle: (c, on) => { if (on === undefined) { s.has(c) ? s.delete(c) : s.add(c); } else { on ? s.add(c) : s.delete(c); } },
    };
  }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return this.attrs[k]; }
  addEventListener(t, fn) { (this.handlers[t] = this.handlers[t] || []).push(fn); }
  removeChild() {}
  appendChild(c) { this.children.push(c); return c; }
  click() { (this.handlers.click || []).forEach((f) => f(makeEvent({ target: this, el: this }))); }
  closest(sel) {
    const m = /^\[([a-z-]+)\]$/.exec(sel);
    if (m) { const key = m[1].replace(/^data-/, ''); return this.dataset && this.dataset[key] !== undefined ? this : null; }
    const c = /^\.([a-z-]+)$/.exec(sel);
    if (c) return this._cls.has(c[1]) ? this : null;
    return null;
  }
  querySelector(sel) { return makeEl(sel); }
  querySelectorAll() { return []; }
  select() {}
}

function makeEl(sel) {
  const id = (sel || '').replace(/^#/, '');
  const e = new El(id);
  e._sel = sel;
  return e;
}

function makeEvent({ target }) {
  return { target, preventDefault() {}, stopPropagation() {} };
}
function makeTarget(datasetObj, cls) {
  const t = new El('t');
  Object.assign(t.dataset, datasetObj || {});
  (cls || []).forEach((c) => t._cls.add(c));
  return t;
}

const registry = {};
const body = new El('body');
const docHandlers = {};
const document = {
  body,
  querySelector(sel) {
    if (!registry[sel]) registry[sel] = makeEl(sel);
    return registry[sel];
  },
  querySelectorAll(sel) { return registry['__all' + sel] || []; },
  addEventListener(t, fn) { (docHandlers[t] = docHandlers[t] || []).push(fn); },
  createElement(tag) { return new El('', tag); },
  documentElement: new El('html'),
};

let store = {};
const localStorage = {
  getItem: (k) => (k in store ? store[k] : null),
  setItem: (k, v) => { store[k] = String(v); },
  removeItem: (k) => { delete store[k]; },
};
let clipboardLast = null;
const navigator = {
  clipboard: { writeText: (v) => { clipboardLast = v; return Promise.resolve(); } },
};
const window = { scrollTo() {}, addEventListener() {} };
const location = { protocol: 'file:' };
let lastToast = '';
const timers = [];
class Blob { constructor(parts) { this.parts = parts; } }
const URLstub = { createObjectURL: () => 'blob:x', revokeObjectURL() {} };
const alerts = [];
const confirm = () => true;

function run(stateStore) {
  store = {};
  if (stateStore) Object.keys(stateStore).forEach((k) => {
    store[k] = typeof stateStore[k] === 'string' ? stateStore[k] : JSON.stringify(stateStore[k]);
  });
  const ctx = {
    document, window, localStorage, navigator, location, Blob, URL: URLstub,
    console, confirm, alert: (m) => alerts.push(m), setTimeout: (fn) => { timers.push(fn); return 0; },
    clearTimeout() {}, JSON, Math, Date, String, Number, Object, Array, encodeURIComponent,
    FileReader: class { readAsText() {} },
  };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(js, ctx, { filename: 'app.js' });
  return ctx;
}

/* ---------------- 검증 ---------------- */
let pass = 0, fail = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; console.log('  ✓ ' + name); }
  else { fail++; console.log('  ✗ ' + name + (extra ? '  → ' + extra : '')); }
}
const set = (sel, v) => { document.querySelector(sel).value = v; };
const get = (sel) => document.querySelector(sel);
const clickDoc = (datasetObj) => {
  const t = makeTarget(datasetObj);
  (docHandlers.click || []).forEach((f) => f(makeEvent({ target: t })));
};
const fireOn = (sel, datasetObj) => {
  const t = makeTarget(datasetObj);
  (get(sel).handlers.click || []).forEach((f) => f(makeEvent({ target: t })));
};

console.log('── 1. 초기 렌더');
run({});
ok('한글 카드 55장(추천 42 + 무료 e북 13)', (get('#ko-cards').innerHTML.match(/<article class="card/g) || []).length === 55,
  (get('#ko-cards').innerHTML.match(/<article class="card/g) || []).length + '장');
ok('영어 카드 75장(AR 60 + 무료 e북 15)', (get('#en-cards').innerHTML.match(/<article class="card/g) || []).length === 75,
  (get('#en-cards').innerHTML.match(/<article class="card/g) || []).length + '장');
ok('상단 카운터 55/75', get('#s-ko').textContent === '55' && get('#s-en').textContent === '75',
  get('#s-ko').textContent + '/' + get('#s-en').textContent);
ok('한글 카드마다 전자책 검색 링크 42개',
  (get('#ko-cards').innerHTML.match(/ebook\.library\.kr\/search\?keyword=/g) || []).length === 42,
  (get('#ko-cards').innerHTML.match(/ebook\.library\.kr\/search\?keyword=/g) || []).length + '개');
ok('전자책 검색에 책 제목 인코딩',
  get('#ko-cards').innerHTML.includes('keyword=' + encodeURIComponent('구름빵') + '&searchType=title'));
ok('무료 e북 15권 직링크',
  (get('#en-cards').innerHTML.match(/무료 e북 바로 읽기/g) || []).length === 15,
  (get('#en-cards').innerHTML.match(/무료 e북 바로 읽기/g) || []).length + '권');
ok('무료 e북은 AR 수치 없음',
  !/AR (null|undefined)/.test(get('#en-cards').innerHTML) && !get('#en-cards').innerHTML.includes('Quiz No. <b>null'));
ok('AR 퀴즈번호 존재', get('#en-cards').innerHTML.includes('AR Quiz No.'));
ok('지도안 배지 13개', (get('#ko-cards').innerHTML.match(/독후활동지 있음/g) || []).length === 13,
  (get('#ko-cards').innerHTML.match(/독후활동지 있음/g) || []).length + '개');
ok('예스24 지도안 링크', get('#ko-cards').innerHTML.includes('yes24.com/Mall/School/ReadingGuidance'));
ok('AR 상세 링크', get('#en-cards').innerHTML.includes('arbookfind.com/BookDetail/'));

console.log('── 2. 구간 필터');
fireOn('#band-chips', { band: '4' });
const b4 = (get('#en-cards').innerHTML.match(/<article class="card/g) || []).length;
ok('AR 4점대 = 14권', b4 === 14, b4 + '권');
fireOn('#band-chips', { band: '0' });
ok('AR 0점대 = 8권', (get('#en-cards').innerHTML.match(/<article class="card/g) || []).length === 8);
fireOn('#band-chips', { band: 'all' });
fireOn('#band-chips', { band: 'free' });
const bf = (get('#en-cards').innerHTML.match(/<article class="card/g) || []).length;
ok('무료 e북 칩 = 15권', bf === 15, bf + '권');
fireOn('#band-chips', { band: 'all' });
fireOn('#age-chips', { age: 'e34' });
ok('한글 초3+ = 17권', (get('#ko-cards').innerHTML.match(/<article class="card/g) || []).length === 17,
 (get('#ko-cards').innerHTML.match(/<article class="card/g) || []).length + '권');
fireOn('#topic-chips', { topic: 's' });
ok('초3+ · 과학·지식 = 5권', (get('#ko-cards').innerHTML.match(/<article class="card/g) || []).length === 5,
 (get('#ko-cards').innerHTML.match(/<article class="card/g) || []).length + '권');
fireOn('#age-chips', { age: 'all' }); fireOn('#topic-chips', { topic: 'all' });

console.log('── 2-1. 한글 무료 e북(스토리위버)');
fireOn('#age-chips', { age: 'free' });
ok('무료 e북 칩 = 13권', (get('#ko-cards').innerHTML.match(/<article class="card/g) || []).length === 13,
  (get('#ko-cards').innerHTML.match(/<article class="card/g) || []).length + '권');
const koFree = get('#ko-cards').innerHTML.match(/무료 e북 열기/g) || [];
ok('무료 e북 직링크 13개', koFree.length === 13, koFree.length + '개');
ok('스토리위버 읽기 주소', get('#ko-cards').innerHTML.includes('storyweaver.org.in/en/stories/60168-rabbit-and-turtle?mode=read'));
ok('3권 한도 안내', get('#ko-cards').innerHTML.includes('로그인 없이 3권까지'));
ok('무료 e북에 전자책 검색 링크 없음', !get('#ko-cards').innerHTML.includes('ebook.library.kr/search'));
fireOn('#age-chips', { age: 'all' });

console.log('── 3. 퀴즈번호 복사');
clickDoc({ copy: '184237' });
ok('클립보드에 184237', clipboardLast === '184237', String(clipboardLast));

console.log('── 4. 찜');
clickDoc({ fav: 'en-184237' });
ok('찜 저장됨', JSON.parse(store['twoai-reading-v1']).wishes['en-184237'] !== undefined);
ok('기록 카운터 0', get('#s-rec').textContent === '0');

console.log('── 5. 독서록 작성/저장');
get('#sh-stars').handlers.click = [];
run({ 'twoai-reading-v1': JSON.parse(store['twoai-reading-v1']) });
// openSheet 는 카드 클릭 핸들러에서 호출됨
clickDoc({ rec: 'en-184237' });
ok('시트 제목', get('#sh-title').textContent === '독서록 쓰기');
ok('부제에 책 제목', get('#sh-sub').textContent.includes('Dog Man'));
const starBtn = new El('s'); starBtn.dataset.r = '4';
(get('#sh-stars').handlers.click || []).forEach((f) => f(makeEvent({ target: starBtn })));
set('#sh-date', '2026-12-10');
set('#sh-note', '주인공 개가 너무 웃겼대요');
(get('#sh-save').handlers.click || []).forEach((f) => f());
const saved = JSON.parse(store['twoai-reading-v1']);
ok('기록 1건 저장', saved.recs.length === 1, JSON.stringify(saved.recs.map(r => r.title)));
ok('별점 4', saved.recs[0].rating === 4);
ok('소감 저장', saved.recs[0].note === '주인공 개가 너무 웃겼대요');
ok('AR 정보 함께 저장', saved.recs[0].quiz === '184237' && saved.recs[0].bl === '2.6');
ok('상단 기록 카운터 1', get('#s-rec').textContent === '1');
ok('카드가 읽음 상태로', get('#en-cards').innerHTML.includes('독서록 수정'));

console.log('── 6. 새로고침(재실행) 후 유지');
run({ 'twoai-reading-v1': saved });
ok('기록 유지 1건', get('#s-rec').textContent === '1');
ok('읽음 표시 유지', get('#en-cards').innerHTML.includes('독서록 수정'));

console.log('── 7. 내 독서록 화면');
fireOn('#log-chips', { log: 'all' });
const logHtml = get('#log-body').innerHTML;
ok('월 헤더', logHtml.includes('2026년 12월'), logHtml.slice(0, 80));
ok('기록 카드', logHtml.includes('Dog Man') && logHtml.includes('주인공 개가 너무 웃겼대요'));
ok('이번 달 1권', get('#st-month').innerHTML.includes('1'));
ok('누적 한글0·영어1', get('#st-total-d').textContent.includes('영어 1'));

console.log('── 8. 직접 추가');
(get('#btn-add').handlers.click || []).forEach((f) => f());
set('#ad-title', '내가 만든 그림책');
set('#ad-author', '율이');
const adStar = new El('a'); adStar.dataset.r = '5';
(get('#ad-stars').handlers.click || []).forEach((f) => f(makeEvent({ target: adStar })));
set('#ad-date', '2026-12-09'); set('#ad-note', '직접 만든 책');
(get('#ad-save').handlers.click || []).forEach((f) => f());
const after = JSON.parse(store['twoai-reading-v1']);
ok('직접 추가 2건', after.recs.length === 2, after.recs.map(r => r.title).join(', '));
ok('직접 추가는 수동 플래그', after.recs.some(r => r.manual === true));

console.log('── 9. 삭제');
const rid = after.recs.find(r => r.manual).rid;
fireOn('#log-body', { del: rid });
const afterDel = JSON.parse(store['twoai-reading-v1']).recs;
ok('삭제 후 1건', afterDel.length === 1, afterDel.map(r => r.title).join(' / '));

console.log(`\n결과: ${pass} 통과 / ${fail} 실패`);
process.exit(fail ? 1 : 0);
