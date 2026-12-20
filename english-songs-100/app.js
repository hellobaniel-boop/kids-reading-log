/* 투아이 영어동요 100 — @twoai_mom */
'use strict';

const PREFS_KEY = 'twoai-english-songs-v1:prefs';
const FAV_KEY = 'twoai-english-songs-v1:favorites';

const THEMES = {
  all:       { label: '전체', icon: '🎵', emoji: '🎵' },
  essential: { label: '엄마 필수곡', icon: '⭐', emoji: '⭐' },
  morning:   { label: '아침·생활습관', icon: '🌅', emoji: '🌅' },
  action:    { label: '신나는 율동·차 안', icon: '🚗', emoji: '🚗' },
  learning:  { label: '알파벳·숫자·색깔', icon: '🔤', emoji: '🔤' },
  animals:   { label: '동물·자연', icon: '🐾', emoji: '🐾' },
  lullaby:   { label: '잠자리 자장가', icon: '🌙', emoji: '🌙' },
  playlist:  { label: '내 플레이리스트', icon: '❤️', emoji: '❤️' }
};

const TAB_ORDER = ['all', 'essential', 'morning', 'action', 'learning', 'animals', 'lullaby', 'playlist'];

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

const dom = {
  tabs: $('#tabs'),
  songList: $('#songList'),
  resultMeta: $('#resultMeta'),
  searchInput: $('#searchInput'),
  clearSearch: $('#clearSearch'),
  modeHint: $('#modeHint'),
  shuffleKind: $('#shuffleKind'),
  shuffleDaily: $('#shuffleDaily'),
  shuffleRandom: $('#shuffleRandom'),
  repeatOneBtn: $('#repeatOneBtn'),
  timerLeft: $('#timerLeft'),
  playerTimerBadge: $('#playerTimerBadge'),
  playerDock: $('#playerDock'),
  fullPlayer: $('#fullPlayer'),
  miniBar: $('#miniBar'),
  miniThumb: $('#miniThumb'),
  miniThumbImg: $('#miniThumbImg'),
  miniThumbFallback: $('#miniThumbFallback'),
  miniOpenBtn: $('#miniOpenBtn'),
  miniTitle: $('#miniTitle'),
  miniSub: $('#miniSub'),
  miniPlayBtn: $('#miniPlayBtn'),
  playerTitle: $('#playerTitle'),
  playerTitleEn: $('#playerTitleEn'),
  playerChannel: $('#playerChannel'),
  playerQueueInfo: $('#playerQueueInfo'),
  playerModeBadge: $('#playerModeBadge'),
  playPauseBtn: $('#playPauseBtn'),
  prevBtn: $('#prevBtn'),
  nextBtn: $('#nextBtn'),
  collapsePlayerBtn: $('#collapsePlayerBtn'),
  ytPlayer: $('#ytPlayer'),
  ytPlaceholder: $('#ytPlaceholder'),
  ytPosterImg: $('#ytPosterImg'),
  ytPosterText: $('#ytPosterText'),
  toast: $('#toast'),
  installBtn: $('#installBtn'),
  installModal: $('#installModal'),
  installNow: $('#installNow'),
  closeInstall: $('#closeInstall'),
  installDone: $('#installDone'),
  lyricsModal: $('#lyricsModal'),
  closeLyrics: $('#closeLyrics'),
  lyricsNum: $('#lyricsNum'),
  lyricsTitle: $('#lyricsTitle'),
  lyricsTitleEn: $('#lyricsTitleEn'),
  lyricsMeta: $('#lyricsMeta'),
  lyricsBody: $('#lyricsBody'),
  lyricsSource: $('#lyricsSource'),
  playerLyricsBtn: $('#playerLyricsBtn')
};

let songs = [];
let songById = new Map();
let lyricsByNum = new Map();
let favorites = new Set();
let state = {
  tab: 'all',
  query: '',
  mode: 'all',
  shuffleKind: 'daily',
  repeatOne: false,
  timerMinutes: 0,
  lastSongId: null
};

let activeQueue = [];
let queueIndex = -1;
let currentSong = null;
let isPlaying = false;
let isPlayerLoading = false;
let ytPlayer = null;
let ytReady = false;
let ytApiPromise = null;
let pendingVideoId = null;
let pendingAutoplay = false;
let consecutiveErrors = 0;

let timerInterval = null;
let timerEndsAt = 0;

let toastTimeout = null;
let deferredInstallPrompt = null;
let lastFocusedBeforeModal = null;
let lastFocusedBeforeLyrics = null;

const ICON_PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';
const ICON_PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>';
const HEART_PATH = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.4s-6.8-4.3-9.2-8.4C.8 8.5 2.8 4.8 6.6 4.8c2 0 3.6 1.1 5.4 3.2 1.8-2.1 3.4-3.2 5.4-3.2 3.8 0 5.8 3.7 3.8 7.2-2.4 4.1-9.2 8.4-9.2 8.4z"/></svg>';

/* ---------- utils ---------- */
function esc(value) {
  return String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function norm(value) {
  return String(value).toLowerCase().replace(/\s+/g, '');
}
function pad2(n) { return String(n).padStart(2, '0'); }

function showToast(message) {
  if (!dom.toast) return;
  dom.toast.textContent = message;
  dom.toast.classList.add('is-show');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => dom.toast.classList.remove('is-show'), 2800);
}

/* ---------- persistence ---------- */
function loadPrefs() {
  try {
    const p = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}');
    if (['all', 'favorites', 'shuffle'].includes(p.mode)) state.mode = p.mode;
    if (['daily', 'random'].includes(p.shuffleKind)) state.shuffleKind = p.shuffleKind;
    state.repeatOne = !!p.repeatOne;
    if (typeof p.lastSongId === 'string') state.lastSongId = p.lastSongId;
  } catch (e) { /* ignore corrupted prefs */ }

  try {
    const f = JSON.parse(localStorage.getItem(FAV_KEY) || '[]');
    if (Array.isArray(f)) favorites = new Set(f.filter((id) => typeof id === 'string'));
  } catch (e) { favorites = new Set(); }
}

function savePrefs() {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify({
      mode: state.mode,
      shuffleKind: state.shuffleKind,
      repeatOne: state.repeatOne,
      lastSongId: state.lastSongId || null
    }));
  } catch (e) { /* storage unavailable */ }
}

function saveFavorites() {
  try { localStorage.setItem(FAV_KEY, JSON.stringify(Array.from(favorites))); } catch (e) { /* ignore */ }
}

/* ---------- filtering & rendering ---------- */
function getTabCounts() {
  const counts = { all: songs.length, essential: 0, morning: 0, action: 0, learning: 0, animals: 0, lullaby: 0, playlist: favorites.size };
  songs.forEach((s) => {
    if (s.essential) counts.essential += 1;
    if (counts[s.theme] !== undefined) counts[s.theme] += 1;
  });
  return counts;
}

function getVisibleSongs() {
  const q = state.query.trim();
  if (q) {
    const nq = norm(q);
    return songs.filter((s) => norm([s.titleKo, s.titleEn, s.channel, THEMES[s.theme].label].join(' ')).includes(nq));
  }
  if (state.tab === 'all') return songs;
  if (state.tab === 'essential') return songs.filter((s) => s.essential);
  if (state.tab === 'playlist') return songs.filter((s) => favorites.has(s.id));
  return songs.filter((s) => s.theme === state.tab);
}

function getFavoriteSongs() {
  return songs.filter((s) => favorites.has(s.id));
}

function renderTabs() {
  const counts = getTabCounts();
  const prevScroll = dom.tabs.scrollLeft;
  dom.tabs.innerHTML = TAB_ORDER.map((key) => {
    const t = THEMES[key];
    const active = state.tab === key;
    const cls = ['tab', active ? 'is-active' : '', key === 'playlist' ? 'is-playlist' : ''].filter(Boolean).join(' ');
    return `<button class="${cls}" role="tab" aria-selected="${active}" data-tab="${key}" type="button">` +
      `<span class="tab-ico" aria-hidden="true">${t.icon}</span><span>${esc(t.label)}</span><span class="cnt">${counts[key]}</span></button>`;
  }).join('');
  dom.tabs.scrollLeft = prevScroll;
}

function songCardHTML(s) {
  const active = !!currentSong && currentSong.id === s.id;
  const fav = favorites.has(s.id);
  const theme = THEMES[s.theme];
  const num = pad2(s.num);
  return `<article class="song-card${active ? ' playing' : ''}" data-id="${esc(s.id)}" data-num="${s.num}">` +
    `<button class="card-main" type="button" aria-label="${esc(`${num}번 ${s.titleKo} — ${s.titleEn} 재생`)}">` +
      `<span class="thumb-wrap">` +
        `<span class="thumb-fallback" aria-hidden="true">${theme.emoji}</span>` +
        `<img class="thumb-img" src="https://i.ytimg.com/vi/${esc(s.id)}/mqdefault.jpg" alt="" loading="lazy" decoding="async">` +
        `<span class="thumb-num">${num}</span>` +
        (s.essential ? `<span class="thumb-star" title="엄마 필수곡" aria-label="엄마 필수곡">⭐</span>` : '') +
        (active ? '<span class="playing-bars" aria-hidden="true"><i></i><i></i><i></i></span>' : '') +
      `</span>` +
      `<span class="song-info">` +
        `<span class="song-ko">${esc(s.titleKo)}</span>` +
        `<span class="song-en">${esc(s.titleEn)}</span>` +
        `<span class="song-meta"><span class="meta-channel">${esc(s.channel)}</span><span class="meta-dot" aria-hidden="true"></span><span class="meta-theme">${theme.emoji} ${esc(theme.label)}</span></span>` +
      `</span>` +
    `</button>` +
    `<button class="lyrics-btn" type="button" aria-label="${esc(s.titleKo)} 가사 보기" title="가사 보기" aria-haspopup="dialog">📄</button>` +
    `<button class="fav-btn" type="button" aria-pressed="${fav}" aria-label="${esc(s.titleKo)} ${fav ? '내 플레이리스트에서 빼기' : '내 플레이리스트에 담기'}" title="${fav ? '빼기' : '내 플레이리스트에 담기'}">${HEART_PATH}</button>` +
  `</article>`;
}

function emptyStateHTML(kind) {
  if (kind === 'playlist') {
    return `<div class="empty"><div class="empty-art" aria-hidden="true">💛</div>` +
      `<h3>아직 담은 곡이 없어요</h3>` +
      `<p>곡 오른쪽의 하트를 누르면<br>우리 아이만의 플레이리스트가 돼요.</p>` +
      `<button class="empty-btn" data-action="go-all" type="button">전체 곡 보러 가기</button></div>`;
  }
  return `<div class="empty"><div class="empty-art" aria-hidden="true">🔎</div>` +
    `<h3>검색 결과가 없어요</h3>` +
    `<p>다른 곡명이나 영어 단어로<br>찾아보세요.</p>` +
    `<button class="empty-btn" data-action="clear-search" type="button">검색어 지우기</button></div>`;
}

function hydrateThumbs(root) {
  $$('.thumb-img', root).forEach((img) => {
    const show = () => img.classList.add('is-loaded');
    img.addEventListener('load', show, { once: true });
    img.addEventListener('error', () => img.remove(), { once: true });
    if (img.complete && img.naturalWidth > 0) show();
  });
}

function renderList() {
  const list = getVisibleSongs();
  const q = state.query.trim();
  if (q) {
    dom.resultMeta.textContent = `'${q}' 검색 결과 ${list.length}곡`;
  } else {
    dom.resultMeta.textContent = `${THEMES[state.tab].label} ${list.length}곡`;
  }

  if (!list.length) {
    dom.songList.innerHTML = emptyStateHTML(!q && state.tab === 'playlist' ? 'playlist' : 'search');
    return;
  }

  dom.songList.innerHTML = list.map(songCardHTML).join('');
  hydrateThumbs(dom.songList);
}

function refreshActiveCard() {
  $$('.song-card', dom.songList).forEach((card) => {
    card.classList.remove('playing');
    const bars = $('.playing-bars', card);
    if (bars) bars.remove();
  });
  if (!currentSong) return;
  const card = $(`.song-card[data-id="${CSS.escape(currentSong.id)}"]`, dom.songList);
  if (!card) return;
  card.classList.add('playing');
  const wrap = $('.thumb-wrap', card);
  if (wrap && !$('.playing-bars', wrap)) {
    wrap.insertAdjacentHTML('beforeend', '<span class="playing-bars" aria-hidden="true"><i></i><i></i><i></i></span>');
  }
}

/* ---------- mode & shuffle ---------- */
function getKstDateKey() {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  } catch (e) {
    return new Date().toISOString().slice(0, 10);
  }
}

function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a += 0x6D2B79F5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seededShuffle(arr, seedNumber) {
  const out = arr.slice();
  const rand = mulberry32(seedNumber);
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function dailyShuffle(arr) {
  const key = [getKstDateKey(), state.tab, state.query.trim(), arr.length, arr.map((s) => s.id).join(',')].join('|');
  return seededShuffle(arr, hashString(key));
}

function randomShuffle(arr) {
  return seededShuffle(arr, Math.floor(Math.random() * 4294967296));
}

function modeBadgeText() {
  if (state.repeatOne) return '🔁 한 곡 반복';
  if (state.mode === 'favorites') return '❤️ 선택곡';
  if (state.mode === 'shuffle') return state.shuffleKind === 'daily' ? '🔀 오늘 랜덤' : '🎲 완전 랜덤';
  return '▶ 전체';
}

function syncControlUI() {
  $$('.mode-btn').forEach((btn) => {
    const on = btn.dataset.mode === state.mode;
    btn.classList.toggle('is-active', on);
    btn.setAttribute('aria-pressed', String(on));
  });
  dom.repeatOneBtn.setAttribute('aria-pressed', String(state.repeatOne));
  dom.shuffleKind.classList.toggle('is-dim', state.mode !== 'shuffle');
  dom.shuffleDaily.setAttribute('aria-pressed', String(state.shuffleKind === 'daily'));
  dom.shuffleRandom.setAttribute('aria-pressed', String(state.shuffleKind === 'random'));

  if (state.mode === 'favorites') {
    dom.modeHint.textContent = '하트로 담은 곡만 모아서 재생해요';
  } else if (state.mode === 'shuffle') {
    dom.modeHint.textContent = state.shuffleKind === 'daily' ? '오늘의 순서로 목록을 섞어 재생해요' : '누를 때마다 새롭게 섞어 재생해요';
  } else {
    dom.modeHint.textContent = '현재 목록을 차례로 재생해요';
  }
  if (dom.playerModeBadge) dom.playerModeBadge.textContent = modeBadgeText();
}

/* ---------- player ---------- */
function setPlayUI() {
  const label = isPlayerLoading ? '재생 준비 중' : (isPlaying ? '일시정지' : '재생');
  dom.playPauseBtn.innerHTML = isPlaying ? ICON_PAUSE : ICON_PLAY;
  dom.playPauseBtn.setAttribute('aria-label', label);
  dom.playPauseBtn.classList.toggle('is-loading', isPlayerLoading);
  dom.miniPlayBtn.innerHTML = isPlaying ? ICON_PAUSE : ICON_PLAY;
  dom.miniPlayBtn.setAttribute('aria-label', label);
  dom.miniPlayBtn.classList.toggle('is-loading', isPlayerLoading);
}

function updatePlayerMeta() {
  dom.playerModeBadge.textContent = modeBadgeText();
  if (!currentSong) {
    dom.playerDock.classList.add('is-empty');
    dom.playerTitle.textContent = '곡을 선택해 주세요';
    dom.playerTitleEn.textContent = '';
    dom.playerChannel.textContent = '';
    dom.playerQueueInfo.textContent = '';
    dom.miniTitle.textContent = '영어동요 100곡';
    dom.miniSub.textContent = '곡을 눌러 시작해요';
    dom.miniThumbImg.hidden = true;
    dom.miniThumbFallback.hidden = false;
    return;
  }
  dom.playerDock.classList.remove('is-empty');
  dom.playerTitle.textContent = currentSong.titleKo;
  dom.playerTitleEn.textContent = currentSong.titleEn;
  dom.playerChannel.textContent = currentSong.channel;
  dom.playerQueueInfo.textContent = activeQueue.length ? `${queueIndex + 1} / ${activeQueue.length}` : '';
  dom.miniTitle.textContent = currentSong.titleKo;
  dom.miniSub.textContent = `${currentSong.channel} · ${currentSong.titleEn}`;
  if (!dom.lyricsModal.hidden) renderLyrics(currentSong);
  const thumbUrl = `https://i.ytimg.com/vi/${encodeURIComponent(currentSong.id)}/mqdefault.jpg`;
  if (dom.miniThumbImg.dataset.src !== thumbUrl) {
    dom.miniThumbImg.dataset.src = thumbUrl;
    dom.miniThumbImg.hidden = true;
    dom.miniThumbFallback.hidden = false;
    dom.miniThumbImg.src = thumbUrl;
  }
}

function setMiniThumbFromSong() {
  if (dom.miniThumbImg.complete && dom.miniThumbImg.naturalWidth > 0) {
    dom.miniThumbImg.hidden = false;
    dom.miniThumbFallback.hidden = true;
  }
}

function showVideoPoster(song, message) {
  if (!dom.ytPlaceholder) return;
  if (song) {
    const url = `https://i.ytimg.com/vi/${encodeURIComponent(song.id)}/hqdefault.jpg`;
    if (dom.ytPosterImg.dataset.src !== url) {
      dom.ytPosterImg.dataset.src = url;
      dom.ytPosterImg.src = url;
    }
    dom.ytPosterImg.alt = '';
    dom.ytPlaceholder.setAttribute('aria-label', `${song.titleKo} 재생`);
  }
  if (dom.ytPosterText) dom.ytPosterText.textContent = message || '탭해서 재생하기';
  dom.ytPlaceholder.classList.remove('is-hidden');
}

function hideVideoPoster() {
  if (dom.ytPlaceholder) dom.ytPlaceholder.classList.add('is-hidden');
}

function expandDock() {
  dom.playerDock.classList.remove('is-collapsed');
  document.body.classList.add('dock-expanded');
}

function collapseDock() {
  dom.playerDock.classList.add('is-collapsed');
  document.body.classList.remove('dock-expanded');
}

function ensureYouTubePlayer() {
  if (ytApiPromise) return ytApiPromise;
  ytApiPromise = new Promise((resolve, reject) => {
    let done = false;
    const rejectOnce = (err) => { if (!done) { done = true; reject(err); } };
    const boot = () => {
      if (done) return;
      if (ytPlayer) { done = true; resolve(ytPlayer); return; }
      try {
        const videoId = pendingVideoId || (currentSong && currentSong.id);
        ytPlayer = new window.YT.Player('ytPlayer', {
          width: '100%',
          height: '100%',
          videoId: videoId,
          playerVars: {
            enablejsapi: 1,
            playsinline: 1,
            rel: 0,
            modestbranding: 1,
            controls: 1,
            fs: 1,
            autoplay: pendingAutoplay ? 1 : 0,
            origin: window.location.origin
          },
          events: {
            onReady: handlePlayerReady,
            onStateChange: handlePlayerStateChange,
            onError: handlePlayerError
          }
        });
        done = true;
        resolve(ytPlayer);
      } catch (err) {
        rejectOnce(err);
      }
    };

    if (window.YT && window.YT.Player) {
      boot();
      return;
    }

    const prevReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = function onApiReady() {
      if (typeof prevReady === 'function') { try { prevReady(); } catch (e) { /* ignore */ } }
      boot();
    };

    const existing = document.querySelector('script[src="https://www.youtube.com/iframe_api"]');
    if (!existing) {
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      tag.async = true;
      tag.onerror = () => rejectOnce(new Error('YouTube IFrame API load failed'));
      document.head.appendChild(tag);
    }

    setTimeout(() => {
      if (!done && !ytReady) rejectOnce(new Error('YouTube IFrame API timeout'));
    }, 18000);
  }).catch((err) => {
    ytApiPromise = null;
    isPlayerLoading = false;
    setPlayUI();
    showToast('YouTube를 불러오지 못했어요. 잠시 후 다시 눌러 주세요.');
    throw err;
  });
  return ytApiPromise;
}

function handlePlayerReady() {
  ytReady = true;
  isPlayerLoading = false;
  try {
    const loadedId = ytPlayer && ytPlayer.getVideoData ? ytPlayer.getVideoData().video_id : null;
    if (currentSong && loadedId && loadedId !== currentSong.id) {
      ytPlayer.loadVideoById(currentSong.id);
    }
    if (pendingAutoplay && currentSong) {
      ytPlayer.playVideo();
    }
  } catch (e) { /* ignore */ }
  pendingAutoplay = false;
  if (!isPlaying && dom.ytPosterText && currentSong) dom.ytPosterText.textContent = '탭해서 재생하기';
  setPlayUI();
}

function handlePlayerStateChange(event) {
  const YTState = (window.YT && window.YT.PlayerState) || { ENDED: 0, PLAYING: 1, PAUSED: 2, BUFFERING: 3, CUED: 5 };
  const st = event.data;
  if (st === YTState.ENDED) {
    isPlaying = false;
    isPlayerLoading = false;
    setPlayUI();
    if (state.repeatOne && currentSong) {
      try {
        ytPlayer.seekTo(0, true);
        ytPlayer.playVideo();
      } catch (e) { /* ignore */ }
    } else {
      nextSong(true);
    }
  } else if (st === YTState.PLAYING) {
    consecutiveErrors = 0;
    isPlaying = true;
    isPlayerLoading = false;
    hideVideoPoster();
    setPlayUI();
  } else if (st === YTState.PAUSED) {
    isPlaying = false;
    isPlayerLoading = false;
    setPlayUI();
  } else if (st === YTState.BUFFERING) {
    isPlayerLoading = true;
    setPlayUI();
  } else if (st === YTState.CUED) {
    isPlaying = false;
    isPlayerLoading = false;
    setPlayUI();
  }
}

function handlePlayerError(event) {
  isPlayerLoading = false;
  isPlaying = false;
  setPlayUI();
  showVideoPoster(currentSong, '다음 곡으로 넘어갈게요');
  consecutiveErrors += 1;
  const code = event && event.data;
  if (consecutiveErrors >= Math.max(activeQueue.length, 1) + 1) {
    showToast('재생할 수 있는 곡을 찾지 못했어요. 잠시 후 다시 시도해 주세요.');
    consecutiveErrors = 0;
    return;
  }
  showToast(code === 101 || code === 150
    ? '이 곡은 외부 재생이 막혀 있어요. 다음 곡으로 넘어갈게요.'
    : '곡을 불러오지 못해 다음 곡으로 넘어갈게요.');
  setTimeout(() => { if (activeQueue.length > 1) nextSong(true); }, 1000);
}

function loadAndPlay(song, options = {}) {
  if (!song) return;
  const { expand = true } = options;
  currentSong = song;
  state.lastSongId = song.id;
  savePrefs();
  isPlayerLoading = true;
  consecutiveErrors = 0;

  updatePlayerMeta();
  refreshActiveCard();
  showVideoPoster(song, '탭해서 재생하기');
  setPlayUI();
  if (expand) expandDock();

  if (ytReady && ytPlayer && typeof ytPlayer.loadVideoById === 'function') {
    try {
      ytPlayer.loadVideoById(song.id);
      ytPlayer.playVideo();
    } catch (e) {
      pendingVideoId = song.id;
      pendingAutoplay = true;
      ensureYouTubePlayer().catch(() => {});
    }
  } else {
    pendingVideoId = song.id;
    pendingAutoplay = true;
    ensureYouTubePlayer().catch(() => {});
  }
}

function playSongAtIndex(index, options = {}) {
  if (!activeQueue.length) return;
  const { auto = false } = options;
  queueIndex = ((index % activeQueue.length) + activeQueue.length) % activeQueue.length;
  const song = songById.get(activeQueue[queueIndex]);
  if (!song) return;
  loadAndPlay(song, { expand: false });
  if (auto) { /* keep current full/mini state on auto-advance */ }
}

function nextSong(auto = false) {
  if (!activeQueue.length) {
    if (songs.length) startMode(state.mode === 'favorites' && favorites.size ? 'favorites' : 'all');
    return;
  }
  if (auto && state.repeatOne && currentSong) {
    try {
      if (ytReady && ytPlayer) {
        ytPlayer.seekTo(0, true);
        ytPlayer.playVideo();
      }
    } catch (e) { /* ignore */ }
    return;
  }
  playSongAtIndex(queueIndex + 1, { auto });
}

function prevSong() {
  if (!activeQueue.length) return;
  let currentTime = 0;
  try { currentTime = ytReady && ytPlayer && ytPlayer.getCurrentTime ? ytPlayer.getCurrentTime() : 0; } catch (e) { currentTime = 0; }
  if (currentTime > 3 && ytReady && ytPlayer) {
    try { ytPlayer.seekTo(0, true); return; } catch (e) { /* ignore */ }
  }
  playSongAtIndex(queueIndex - 1);
}

function togglePlayPause() {
  if (!currentSong) {
    startMode(state.mode === 'favorites' && favorites.size ? 'favorites' : (state.mode === 'shuffle' ? 'shuffle' : 'all'));
    return;
  }
  if (ytReady && ytPlayer) {
    try {
      const st = ytPlayer.getPlayerState();
      const playingState = window.YT && window.YT.PlayerState ? window.YT.PlayerState.PLAYING : 1;
      if (st === playingState) ytPlayer.pauseVideo();
      else ytPlayer.playVideo();
    } catch (e) {
      loadAndPlay(currentSong, { expand: false });
    }
  } else {
    isPlayerLoading = true;
    setPlayUI();
    pendingVideoId = currentSong.id;
    pendingAutoplay = true;
    ensureYouTubePlayer().catch(() => {});
  }
}

/* ---------- start / select ---------- */
function startMode(mode) {
  state.mode = mode;
  savePrefs();
  syncControlUI();

  if (mode === 'favorites') {
    const favs = getFavoriteSongs();
    if (!favs.length) {
      showToast('먼저 곡 옆의 🤍 하트를 눌러 선택곡을 담아 주세요');
      return;
    }
    activeQueue = favs.map((s) => s.id);
    queueIndex = 0;
    loadAndPlay(favs[0], { expand: true });
    return;
  }

  const visible = getVisibleSongs();
  const base = visible.length ? visible.slice() : songs.slice();
  if (!base.length) {
    showToast('재생할 곡이 없어요. 검색어를 지우거나 다른 주제를 골라 주세요.');
    return;
  }

  if (mode === 'shuffle') {
    const ordered = state.shuffleKind === 'daily' ? dailyShuffle(base) : randomShuffle(base);
    activeQueue = ordered.map((s) => s.id);
    queueIndex = 0;
    loadAndPlay(ordered[0], { expand: true });
  } else {
    activeQueue = base.map((s) => s.id);
    queueIndex = 0;
    loadAndPlay(base[0], { expand: true });
  }
}

function playFromCard(id) {
  const song = songById.get(id);
  if (!song) return;

  if (currentSong && currentSong.id === id) {
    if (isPlayerLoading) return;
    togglePlayPause();
    return;
  }

  let base = getVisibleSongs();
  if (!base.some((s) => s.id === id)) base = songs.slice();

  if (state.mode === 'favorites') {
    if (favorites.has(id)) {
      base = getFavoriteSongs();
    } else {
      state.mode = 'all';
      savePrefs();
      syncControlUI();
    }
  }

  let ordered;
  if (state.mode === 'shuffle') {
    if (state.shuffleKind === 'daily') {
      ordered = dailyShuffle(base);
    } else {
      ordered = [song, ...randomShuffle(base.filter((s) => s.id !== id))];
    }
  } else {
    ordered = base.slice();
  }

  activeQueue = ordered.map((s) => s.id);
  queueIndex = activeQueue.indexOf(id);
  if (queueIndex < 0) { activeQueue = [id]; queueIndex = 0; }
  loadAndPlay(song, { expand: true });
}

function toggleFavorite(id) {
  const song = songById.get(id);
  if (!song) return;
  if (favorites.has(id)) {
    favorites.delete(id);
    showToast('내 플레이리스트에서 뺐어요');
  } else {
    favorites.add(id);
    showToast('❤️ 내 플레이리스트에 담았어요');
  }
  saveFavorites();
  renderTabs();
  renderList();
}

/* ---------- sleep timer ---------- */
function formatClock(ms) {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${pad2(minutes)}:${pad2(seconds)}`;
}

function updateTimerUI() {
  const active = state.timerMinutes > 0 && timerEndsAt > 0;
  $$('.timer-chip').forEach((btn) => {
    const on = Number(btn.dataset.min) === (active ? state.timerMinutes : 0);
    btn.setAttribute('aria-pressed', String(on));
  });
  if (active) {
    const left = Math.max(0, timerEndsAt - Date.now());
    const text = formatClock(left);
    dom.timerLeft.textContent = `${text} 남음`;
    dom.timerLeft.classList.add('is-running');
    dom.playerTimerBadge.hidden = false;
    dom.playerTimerBadge.textContent = `⏰ ${text}`;
  } else {
    dom.timerLeft.textContent = '꺼짐';
    dom.timerLeft.classList.remove('is-running');
    dom.playerTimerBadge.hidden = true;
  }
}

function tickSleepTimer() {
  if (!timerEndsAt) return;
  const left = timerEndsAt - Date.now();
  if (left <= 0) {
    clearInterval(timerInterval);
    timerInterval = null;
    timerEndsAt = 0;
    state.timerMinutes = 0;
    try {
      if (ytReady && ytPlayer && typeof ytPlayer.pauseVideo === 'function') ytPlayer.pauseVideo();
    } catch (e) { /* ignore */ }
    updateTimerUI();
    showToast('⏰ 취침 타이머가 끝나서 재생을 멈췄어요');
    return;
  }
  updateTimerUI();
}

function setSleepTimer(minutes) {
  const m = Number(minutes) || 0;
  state.timerMinutes = m;
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
  if (!m) {
    timerEndsAt = 0;
    updateTimerUI();
    showToast('취침 타이머를 껐어요');
    return;
  }
  timerEndsAt = Date.now() + m * 60 * 1000;
  updateTimerUI();
  timerInterval = setInterval(tickSleepTimer, 250);
  showToast(`⏰ ${m}분 뒤에 재생을 멈출게요`);
}

/* ---------- lyrics drawer ---------- */
function renderLyrics(song) {
  if (!song) return;
  const data = lyricsByNum.get(song.num) || {};
  const theme = THEMES[song.theme] || THEMES.all;
  dom.lyricsNum.textContent = pad2(song.num);
  dom.lyricsTitle.textContent = song.titleKo;
  dom.lyricsTitleEn.textContent = song.titleEn;
  dom.lyricsMeta.innerHTML = `<span class="lyrics-chip">${theme.emoji} ${esc(theme.label)}</span>` +
    `<span class="lyrics-chip">${esc(song.channel)}</span>` +
    (song.essential ? '<span class="lyrics-chip is-star">⭐ 엄마 필수곡</span>' : '');
  const text = (data.text || '').trim();
  if (text) {
    dom.lyricsBody.innerHTML = `<p class="lyrics-text">${esc(text)}</p>`;
  } else {
    const note = data.note || '아직 이 곡의 가사가 준비되지 않았어요.';
    dom.lyricsBody.innerHTML = `<div class="lyrics-empty"><div class="lyrics-empty-ico" aria-hidden="true">🎵</div><p class="lyrics-note">${esc(note)}</p></div>`;
  }
  const source = (data.source || '').trim();
  const url = (data.url || '').trim();
  let srcHtml = '';
  if (source) srcHtml += `<span>가사 출처 · ${esc(source)}</span>`;
  if (url) srcHtml += `${srcHtml ? ' ' : ''}<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">원문 영상 보기 ↗</a>`;
  dom.lyricsSource.innerHTML = srcHtml || '가사 출처 · @twoai_mom 정리';
  dom.lyricsBody.scrollTop = 0;
}

function openLyrics(song) {
  if (!song) return;
  lastFocusedBeforeLyrics = document.activeElement;
  renderLyrics(song);
  dom.lyricsModal.hidden = false;
  document.body.classList.add('modal-open');
  if (dom.closeLyrics) dom.closeLyrics.focus();
}

function closeLyricsModal() {
  if (!dom.lyricsModal || dom.lyricsModal.hidden) return;
  dom.lyricsModal.hidden = true;
  if (dom.installModal.hidden) document.body.classList.remove('modal-open');
  if (lastFocusedBeforeLyrics && typeof lastFocusedBeforeLyrics.focus === 'function') {
    lastFocusedBeforeLyrics.focus();
  }
}

/* ---------- install guide ---------- */
function openInstallModal() {
  if (dom.lyricsModal && !dom.lyricsModal.hidden) closeLyricsModal();
  lastFocusedBeforeModal = document.activeElement;
  dom.installModal.hidden = false;
  document.body.classList.add('modal-open');
  if (dom.closeInstall) dom.closeInstall.focus();
}

function closeInstallModal() {
  if (dom.installModal.hidden) return;
  dom.installModal.hidden = true;
  document.body.classList.remove('modal-open');
  if (lastFocusedBeforeModal && typeof lastFocusedBeforeModal.focus === 'function') {
    lastFocusedBeforeModal.focus();
  }
}

/* ---------- event wiring ---------- */
function wireEvents() {
  // tabs
  dom.tabs.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-tab]');
    if (!btn) return;
    state.tab = btn.dataset.tab;
    state.query = '';
    dom.searchInput.value = '';
    dom.clearSearch.hidden = true;
    renderTabs();
    renderList();
  });

  // search
  dom.searchInput.addEventListener('input', () => {
    state.query = dom.searchInput.value;
    dom.clearSearch.hidden = !state.query;
    renderList();
  });
  dom.clearSearch.addEventListener('click', () => {
    state.query = '';
    dom.searchInput.value = '';
    dom.clearSearch.hidden = true;
    dom.searchInput.focus();
    renderList();
  });

  // list delegation
  dom.songList.addEventListener('click', (e) => {
    const lyricsBtn = e.target.closest('.lyrics-btn');
    if (lyricsBtn) {
      const card = lyricsBtn.closest('.song-card');
      const song = card ? songById.get(card.dataset.id) : null;
      if (song) openLyrics(song);
      return;
    }
    const favBtn = e.target.closest('.fav-btn');
    if (favBtn) {
      const card = favBtn.closest('.song-card');
      if (card) toggleFavorite(card.dataset.id);
      return;
    }
    const mainBtn = e.target.closest('.card-main');
    if (mainBtn) {
      const card = mainBtn.closest('.song-card');
      if (card) playFromCard(card.dataset.id);
      return;
    }
    const emptyBtn = e.target.closest('.empty-btn');
    if (emptyBtn) {
      if (emptyBtn.dataset.action === 'go-all') {
        state.tab = 'all';
        state.query = '';
        dom.searchInput.value = '';
        dom.clearSearch.hidden = true;
        renderTabs();
        renderList();
      } else if (emptyBtn.dataset.action === 'clear-search') {
        state.query = '';
        dom.searchInput.value = '';
        dom.clearSearch.hidden = true;
        renderTabs();
        renderList();
      }
    }
  });

  // mode buttons
  $$('.mode-btn').forEach((btn) => {
    btn.addEventListener('click', () => startMode(btn.dataset.mode));
  });

  // shuffle kind
  dom.shuffleDaily.addEventListener('click', () => setShuffleKind('daily'));
  dom.shuffleRandom.addEventListener('click', () => setShuffleKind('random'));

  function setShuffleKind(kind) {
    state.shuffleKind = kind;
    savePrefs();
    syncControlUI();
    if (state.mode === 'shuffle' && currentSong) {
      const visible = getVisibleSongs();
      const base = visible.length ? visible.slice() : songs.slice();
      let ordered = kind === 'daily' ? dailyShuffle(base) : randomShuffle(base);
      if (ordered.some((s) => s.id === currentSong.id)) {
        ordered = [currentSong, ...ordered.filter((s) => s.id !== currentSong.id)];
      }
      activeQueue = ordered.map((s) => s.id);
      queueIndex = 0;
      updatePlayerMeta();
    }
    showToast(kind === 'daily' ? '📅 오늘의 랜덤 순서를 쓸게요' : '🎲 누를 때마다 새롭게 섞을게요');
  }

  // repeat one
  dom.repeatOneBtn.addEventListener('click', () => {
    state.repeatOne = !state.repeatOne;
    savePrefs();
    syncControlUI();
    updatePlayerMeta();
    showToast(state.repeatOne ? '🔁 한 곡 반복을 켰어요' : '한 곡 반복을 껐어요');
  });

  // timer chips
  $$('.timer-chip').forEach((btn) => {
    btn.addEventListener('click', () => setSleepTimer(Number(btn.dataset.min)));
  });

  // player controls
  dom.playPauseBtn.addEventListener('click', togglePlayPause);
  dom.prevBtn.addEventListener('click', prevSong);
  dom.nextBtn.addEventListener('click', () => nextSong(false));
  dom.collapsePlayerBtn.addEventListener('click', collapseDock);
  dom.ytPlaceholder.addEventListener('click', () => {
    if (!currentSong) return;
    if (!ytReady) {
      pendingVideoId = currentSong.id;
      pendingAutoplay = true;
    }
    togglePlayPause();
  });
  dom.ytPosterImg.addEventListener('error', () => { if (dom.ytPosterImg) dom.ytPosterImg.style.opacity = '0'; });
  dom.miniPlayBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!currentSong) {
      startMode(state.mode === 'favorites' && favorites.size ? 'favorites' : (state.mode === 'shuffle' ? 'shuffle' : 'all'));
    } else {
      togglePlayPause();
    }
  });
  dom.miniOpenBtn.addEventListener('click', () => {
    if (!currentSong) {
      startMode(state.mode === 'favorites' && favorites.size ? 'favorites' : (state.mode === 'shuffle' ? 'shuffle' : 'all'));
    } else {
      expandDock();
    }
  });
  dom.miniBar.addEventListener('click', (e) => {
    if (e.target.closest('#miniPlayBtn')) return;
    if (!currentSong) {
      startMode(state.mode === 'favorites' && favorites.size ? 'favorites' : (state.mode === 'shuffle' ? 'shuffle' : 'all'));
    } else {
      expandDock();
    }
  });

  // mini thumb load
  dom.miniThumbImg.addEventListener('load', setMiniThumbFromSong);

  // lyrics drawer
  dom.playerLyricsBtn.addEventListener('click', () => {
    if (!currentSong) {
      showToast('곡을 누른 뒤 📄 가사를 볼 수 있어요');
      return;
    }
    openLyrics(currentSong);
  });
  $$('[data-close-lyrics]').forEach((el) => el.addEventListener('click', closeLyricsModal));

  // install guide
  dom.installBtn.addEventListener('click', openInstallModal);
  $$('[data-close-install]').forEach((el) => el.addEventListener('click', closeInstallModal));
  dom.installNow.addEventListener('click', async () => {
    if (!deferredInstallPrompt) {
      dom.installNow.hidden = true;
      return;
    }
    try {
      deferredInstallPrompt.prompt();
      const choice = await deferredInstallPrompt.userChoice;
      if (choice && choice.outcome === 'accepted') showToast('홈 화면에 추가를 시작했어요');
      deferredInstallPrompt = null;
      dom.installNow.hidden = true;
    } catch (e) {
      dom.installNow.hidden = true;
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (!dom.lyricsModal.hidden) closeLyricsModal();
    else if (!dom.installModal.hidden) closeInstallModal();
  });

  // PWA install prompt
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    dom.installNow.hidden = false;
  });
  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    dom.installNow.hidden = true;
    showToast('홈 화면에 추가됐어요! 🎉');
  });
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

function getDeepLinkSong() {
  try {
    const raw = new URLSearchParams(window.location.search).get('song');
    if (raw === null || raw.trim() === '') return null;
    if (!/^\d+$/.test(raw.trim())) return null;
    const num = Number(raw.trim());
    if (!Number.isInteger(num) || num < 1) return null;
    return songs.find((s) => s.num === num) || null;
  } catch (e) {
    return null;
  }
}

function scrollToActiveCard() {
  if (!currentSong) return;
  const card = $(`.song-card[data-id="${CSS.escape(currentSong.id)}"]`, dom.songList);
  if (!card) return;
  const top = card.getBoundingClientRect().top + window.scrollY - 84;
  window.scrollTo({ top: Math.max(0, top), behavior: 'auto' });
}

/* ---------- boot ---------- */
async function init() {
  loadPrefs();
  wireEvents();
  registerServiceWorker();

  try {
    const res = await fetch('./data/songs.json');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!Array.isArray(data)) throw new Error('Invalid song data');
    songs = data;
    songById = new Map(songs.map((s) => [s.id, s]));
  } catch (err) {
    dom.resultMeta.textContent = '동요 목록을 불러오지 못했어요';
    dom.songList.innerHTML = '<div class="empty"><div class="empty-art" aria-hidden="true">😢</div><h3>잠시 문제가 생겼어요</h3><p>인터넷 연결을 확인한 뒤<br>새로고침해 주세요.</p></div>';
    return;
  }

  try {
    const lres = await fetch('./data/lyrics.json');
    if (lres.ok) {
      const ldata = await lres.json();
      if (ldata && typeof ldata === 'object') {
        lyricsByNum = new Map(Object.entries(ldata).map(([k, v]) => [Number(k), v]));
      }
    }
  } catch (err) { /* 가사 데이터가 없어도 앱은 그대로 동작 */ }

  favorites = new Set(Array.from(favorites).filter((id) => songById.has(id)));
  saveFavorites();

  renderTabs();
  renderList();
  syncControlUI();
  updateTimerUI();
  setPlayUI();

  const deepSong = getDeepLinkSong();
  if (deepSong) {
    // QR/링크 딥링크: ?song={num} → 해당 곡을 바로 열고 재생 준비(가능하면 자동 재생)
    state.tab = 'all';
    state.query = '';
    dom.searchInput.value = '';
    dom.clearSearch.hidden = true;
    state.mode = 'all';
    savePrefs();
    renderTabs();
    renderList();
    syncControlUI();
    activeQueue = songs.map((s) => s.id);
    queueIndex = activeQueue.indexOf(deepSong.id);
    loadAndPlay(deepSong, { expand: true });
    setTimeout(scrollToActiveCard, 120);
  } else if (state.lastSongId && songById.has(state.lastSongId)) {
    currentSong = songById.get(state.lastSongId);
    activeQueue = songs.map((s) => s.id);
    queueIndex = activeQueue.indexOf(currentSong.id);
    updatePlayerMeta();
    refreshActiveCard();
    showVideoPoster(currentSong, '탭해서 이어 듣기');
  } else {
    updatePlayerMeta();
  }
}

init();
