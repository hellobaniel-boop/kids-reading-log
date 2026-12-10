/**
 * 실제 index.html 의 CSS/JS 렌더 결과로 정적 미리보기(_preview.html)를 만든다.
 * 브라우저 주입용(원격 브라우저는 localhost 접근이 막혀 있어 렌더 결과를 그대로 옮긴다).
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const css = html.match(/<style>([\s\S]*?)<\/style>/)[1];
const js = html.match(/<script>([\s\S]*?)<\/script>/)[1];
const body = html.match(/<body>([\s\S]*?)<script>/)[1];

// 스텁 실행으로 렌더 결과 얻기
const vm = require('vm');
const stub = fs.readFileSync(path.join(ROOT, 'test', 'dom_test.js'), 'utf8');
// dom_test 는 자체 검증을 실행하므로, 렌더 헬퍼만 뽑아 쓴다
const helper = `
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT='${ROOT.replace(/\\/g, '\\\\')}';
const html=fs.readFileSync(path.join(ROOT,'index.html'),'utf8');
const js=html.match(/<script>([\\s\\S]*?)<\\/script>/)[1];
const registry={};
class El{constructor(id){this.id=id||'';this._html='';this._text='';this.value='';this.dataset={};this.handlers={};this._cls=new Set();}
 set innerHTML(v){this._html=String(v)}get innerHTML(){return this._html}
 set textContent(v){this._text=String(v)}get textContent(){return this._text}
 get classList(){const s=this._cls;return{add:c=>s.add(c),remove:c=>s.delete(c),contains:c=>s.has(c),toggle:(c,o)=>{o?s.add(c):s.delete(c)}}}
 setAttribute(){}getAttribute(){}addEventListener(){}appendChild(){}removeChild(){}select(){}click(){}
 closest(){return null}querySelector(s){return document.querySelector(s)}querySelectorAll(){return []}}
const document={body:new El('body'),querySelector(s){if(!registry[s])registry[s]=new El(s);return registry[s]},querySelectorAll(){return []},addEventListener(){},createElement(){return new El()},documentElement:new El()};
const store={};
const localStorage={getItem:k=>k in store?store[k]:null,setItem:(k,v)=>{store[k]=String(v)},removeItem(){}};
const navigator={clipboard:{writeText:()=>Promise.resolve()}};
const ctx={document,window:{scrollTo(){},addEventListener(){}},localStorage,navigator,location:{protocol:'file:'},console,confirm:()=>true,alert(){},setTimeout:()=>0,clearTimeout(){},JSON,Math,Date,String,Number,Object,Array,encodeURIComponent,Blob:class{constructor(){}},URL:{createObjectURL:()=>'',revokeObjectURL(){}},FileReader:class{}};
ctx.globalThis=ctx;
vm.createContext(ctx);vm.runInContext(js,ctx);
const G=s=>registry[s]?registry[s].innerHTML:'';
module.exports={G,registry,ctx};
`;
fs.writeFileSync(path.join(ROOT, 'test', '_render.js'), helper);
const { G } = require(path.join(ROOT, 'test', '_render.js'));

const koCards = G('#ko-cards');
const enCards = G('#en-cards');
const koChips = G('#age-chips') + G('#topic-chips');
const enChips = G('#band-chips') + G('#en-sort-chips');

function part(s) { return s; }

const out = `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>투아이 책육아 독서록 — 미리보기</title><style>${css}</style></head><body>
<div class="wrap">
  <header class="hero">
    <p class="eyebrow"><span>@twoai_mom</span><span class="dot"></span><span>책육아 가이드</span></p>
    <h1>한글·영어 <b>책 고르기</b>부터<br>독서록까지, 한 화면에</h1>
    <p class="sub">6세부터 초등까지, 집에서 실제로 읽은 책만 골랐어요.<br>영어책은 AR BookFinder에서 지수와 퀴즈번호를 직접 확인했습니다.</p>
    <div class="stats"><span class="stat">한글도서 <b>40</b>권</span><span class="stat">영어도서 <b>60</b>권</span><span class="stat">내 기록 <b>1</b>권</span></div>
  </header>
  <nav class="tabs" role="tablist">
    <button class="tab" aria-selected="true"><span class="em">📚</span><span>한글도서</span></button>
    <button class="tab" aria-selected="false"><span class="em">🔤</span><span>영어도서 AR</span></button>
    <button class="tab" aria-selected="false"><span class="em">✍️</span><span>내 독서록</span></button>
  </nav>
  <section id="view-ko">
    <div class="th">
      <h2><span class="em">📚</span><span class="num">한글도서</span> 추천</h2>
      <p>연령과 주제로 골라 보세요. 그림책에서 저학년 동화, 고학년 필독서까지.</p>
      <a class="guide-link" href="https://www.yes24.com/Mall/School/ReadingGuidance" target="_blank" rel="noopener">📄 예스24 무료 독서지도안 바로가기 <span class="ar">↗</span></a>
    </div>
    <div class="tools"><div class="chips">${koChips.split('</div>')[0]}</div><div class="chips">${koChips.split('</div>')[1] || ''}</div></div>
    <p class="result-note">40권 · 전 연령 · 전 주제</p>
    <div class="cards" id="ko-cards">${koCards}</div>
  </section>
  <section id="view-en" class="hidden">
    <div class="th">
      <h2><span class="em">🔤</span><span class="num">영어도서</span> · AR 지수</h2>
      <p>AR 지수는 0점대부터 4점대까지. 퀴즈번호를 눌러 복사한 뒤 AR에서 바로 검색하세요.</p>
      <a class="guide-link" href="https://www.arbookfind.com" target="_blank" rel="noopener">🔎 AR BookFinder에서 직접 확인하기 <span class="ar">↗</span></a>
    </div>
    <div class="tools"><div class="chips">${enChips.split('</div>')[0]}</div></div>
    <p class="result-note">60권 · AR 낮은 지수부터</p>
    <div class="cards" id="en-cards">${enCards}</div>
  </section>
  <section id="view-log" class="hidden">
    <div class="th">
      <h2><span class="em">✍️</span><span class="num">내 독서록</span></h2>
      <p>읽은 책에 별점과 한 줄 소감을 남겨 보세요. 기록은 이 기기에 저장됩니다.</p>
      <a class="guide-link" href="https://www.yes24.com/Mall/School/ReadingGuidance" target="_blank" rel="noopener">📄 독후활동지로 이어 쓰기 (예스24) <span class="ar">↗</span></a>
    </div>
    <div class="logstats">
      <div class="lstat"><div class="k">이번 달</div><div class="v">1<small>권</small></div><div class="d">한글 0 · 영어 1</div></div>
      <div class="lstat"><div class="k">누적</div><div class="v">1<small>권</small></div><div class="d">한글 0 · 영어 1</div></div>
      <div class="lstat"><div class="k">찜한 책</div><div class="v">1<small>권</small></div><div class="d">읽고 싶은 책</div></div>
    </div>
    <div class="tools"><div class="chips">
      <button class="chip" aria-pressed="true">전체<span class="n">1</span></button>
      <button class="chip" aria-pressed="false">한글<span class="n">0</span></button>
      <button class="chip" aria-pressed="false">영어<span class="n">1</span></button>
      <button class="chip fav" aria-pressed="false">💛 찜한 책<span class="n">1</span></button>
    </div></div>
    <div id="log-body"><div class="mon">2026년 12월</div>
      <div class="rec"><div class="rt"><h3>Dog Man</h3><span class="stars">★★★★☆</span></div>
      <p class="rsub">2026-12-10 · 영어 · AR 2.6 · Quiz 184237 · Dav Pilkey</p>
      <p class="rnote">주인공 개가 너무 웃겼대요</p>
      <div class="redit"><button class="mini">수정</button><button class="mini danger">삭제</button></div></div>
    </div>
    <div class="rowbtns">
      <button class="btn2 main">＋ 직접 책 추가하기</button>
      <button class="btn2">⬇ JSON 백업</button>
      <button class="btn2">⬆ 복원</button>
    </div>
    <p class="foot">기록은 이 기기 브라우저에만 저장돼요. 기기를 바꾸기 전에는 <b>JSON 백업</b>으로 파일을 받아 두세요.<br>AR 지수·퀴즈번호는 Renaissance <b>AR BookFinder</b> 공식 조회값입니다. (조회 2026-12-10)</p>
  </section>
</div>

<div class="sheet open" id="sheet" style="position:static;background:none;padding-top:20px">
  <div class="sheetbox" style="max-height:none">
    <div class="grab"></div>
    <h3>독서록 쓰기</h3>
    <p class="sh-sub">Dog Man · AR 2.6 / Quiz 184237</p>
    <div class="field"><label>별점</label><div class="rating">
      <button type="button" class="on">★</button><button type="button" class="on">★</button><button type="button" class="on">★</button><button type="button" class="on">★</button><button type="button">★</button>
    </div></div>
    <div class="field"><label>읽은 날짜</label><input type="date" value="2026-12-10"></div>
    <div class="field"><label>한 줄 소감 · 기억에 남는 장면</label><textarea>주인공 개가 너무 웃겼대요</textarea></div>
    <div class="sheetacts"><button class="btn2">닫기</button><button class="btn2 main">저장하기</button></div>
  </div>
</div>
</body></html>`;

function mincss(s) { return s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').replace(/\s*([{};:,>])\s*/g, '$1').trim(); }
const min = out.replace(/<style>[\s\S]*?<\/style>/, '<style>' + mincss(css) + '</style>');
fs.writeFileSync(path.join(ROOT, '_preview.html'), min);
fs.writeFileSync(path.join(ROOT, '_preview_full.html'), out);
console.log('preview bytes', min.length, '| full', out.length);
