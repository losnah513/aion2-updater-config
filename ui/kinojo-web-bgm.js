/* ISC License

Copyright (c) 2026 Lucide Icons and Contributors

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.

---

The following Lucide icons are derived from the Feather project:

airplay, alert-circle, alert-octagon, alert-triangle, aperture, arrow-down-circle, arrow-down-left, arrow-down-right, arrow-down, arrow-left-circle, arrow-left, arrow-right-circle, arrow-right, arrow-up-circle, arrow-up-left, arrow-up-right, arrow-up, at-sign, calendar, cast, check, chevron-down, chevron-left, chevron-right, chevron-up, chevrons-down, chevrons-left, chevrons-right, chevrons-up, circle, clipboard, clock, code, columns, command, compass, corner-down-left, corner-down-right, corner-left-down, corner-left-up, corner-right-down, corner-right-up, corner-up-left, corner-up-right, crosshair, database, divide-circle, divide-square, dollar-sign, download, external-link, feather, frown, hash, headphones, help-circle, info, italic, key, layout, life-buoy, link-2, link, loader, lock, log-in, log-out, maximize, meh, minimize, minimize-2, minus-circle, minus-square, minus, monitor, moon, more-horizontal, more-vertical, move, music, navigation-2, navigation, octagon, pause-circle, percent, plus-circle, plus-square, plus, power, radio, rss, search, server, share, shopping-bag, sidebar, smartphone, smile, square, table-2, tablet, target, terminal, trash-2, trash, triangle, tv, type, upload, x-circle, x-octagon, x-square, x, zoom-in, zoom-out

The MIT License (MIT) (for the icons listed above)

Copyright (c) 2013-present Cole Bemis

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
 */
(function () {
  'use strict';
  if (window !== window.top) return;
  if (document.querySelector('[data-home-bgm]')) return;
  const template = document.createElement('template');
  template.innerHTML = `<section class="kinojo-home-bgm" data-home-bgm aria-label="배경 음악">
  <div class="kinojo-bgm-lyrics">
    <p data-bgm-lyrics data-bgm-lyric-line aria-label="현재 가사" hidden></p>
    <p data-bgm-lyric-secondary lang="ko" hidden></p>
  </div>
  <div class="kinojo-bgm-slide" id="bgm-options" inert>
    <div class="bgm-clip"><div class="bgm-panel">
      <div class="bgm-band">
        <div class="bgm-progress"><small data-elapsed>0:00</small>
          <input data-bgm-seek type="range" min="0" max="1" step="0.1" value="0" aria-label="재생 위치" disabled>
          <small data-duration>0:00</small>
        </div>
        <div class="kinojo-bgm-track-tools">
          <button class="kinojo-bgm-list" type="button" data-bgm-list aria-label="곡 목록" aria-haspopup="dialog"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5h13v2H3zm0 5h13v2H3zm0 5h8v2H3zm15-9h3v10a3.5 3.5 0 1 1-2-3.15V8h-1z"/></svg></button>
          <button class="kinojo-bgm-full-lyrics" type="button" data-bgm-full-lyrics aria-label="전체 가사" title="전체 가사" aria-haspopup="dialog" disabled><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3h6l4 4v14H6V3h2Zm5 0v5h5M9 12h6m-6 4h6"/></svg></button>
          <button class="kinojo-bgm-vocals" type="button" data-bgm-vocals aria-label="보컬" aria-pressed="true" title="보컬 켜짐" disabled><svg class="bgm-stroke-icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v5M8 22h8"/><path class="bgm-mic-off" d="M3 3l18 18"/></svg></button>
          <button class="kinojo-bgm-video" type="button" data-bgm-video aria-label="YouTube 영상 재생" title="등록된 영상이 없습니다" aria-haspopup="dialog" disabled><svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M2 8a4 4 0 0 1 4-4h12a4 4 0 0 1 4 4v8a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4zm8 0v8l6-4z"/></svg></button>
        </div>
      </div>
      <div class="bgm-options"></div>
    </div></div>
  </div>
  <div class="kinojo-bgm-inner">
    <div class="bgm-summary">
      <span class="kinojo-bgm-cover-art" aria-hidden="true">♫</span>
      <div class="kinojo-bgm-track">
        <strong data-bgm-title role="button" tabindex="0" aria-haspopup="dialog" aria-live="polite">BGM 목록 불러오는 중…</strong><small data-bgm-time>0:00 / 0:00</small>
        <small class="bgm-stats"><span class="kinojo-bgm-play-count" data-bgm-play-count hidden></span></small>
        <div class="bgm-rail"></div>
      </div>
      <button class="kinojo-bgm-like" type="button" data-bgm-like aria-label="좋아요" aria-pressed="false" disabled>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 8.6c0 4.2-8.8 9.3-8.8 9.3S3.2 12.8 3.2 8.6a4.65 4.65 0 0 1 8.8-2.1 4.65 4.65 0 0 1 8.8 2.1Z"/></svg>
        <small data-bgm-like-count>—</small>
      </button>
    </div>
    <div class="kinojo-bgm-controls">
      <button type="button" data-bgm-shuffle aria-label="셔플" aria-pressed="false" disabled><svg class="bgm-stroke-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h3c4 0 8 12 12 12h3m-4-4 4 4-4 4M3 18h3c1.5 0 3-1.7 4.5-4m3-4C15 7.7 16.5 6 18 6h3m-4-4 4 4-4 4"/></svg></button>
      <button type="button" data-bgm-previous aria-label="이전 곡" title="이전 곡" disabled><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h3v16H4zm16 0v16L8 12z"/></svg></button>
      <button type="button" data-bgm-play data-playing="false" aria-label="재생" disabled><svg class="bgm-play-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4v16l14-8z"/></svg><svg class="bgm-pause-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4h4v16H6zm8 0h4v16h-4z"/></svg></button>
      <button type="button" data-bgm-next aria-label="다음 곡" disabled><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4v16l12-8zm13 0h3v16h-3z"/></svg></button>
      <button type="button" data-bgm-repeat aria-label="반복" disabled><svg class="bgm-stroke-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 7h-13a3 3 0 0 0-3 3v2m12-9 4 4-4 4M4 17h13a3 3 0 0 0 3-3v-2M8 13l-4 4 4 4"/></svg><span class="bgm-repeat-one" aria-hidden="true">1</span></button>
    </div>
    <div class="bgm-end">
      <div class="kinojo-bgm-volume">
        <button type="button" data-bgm-mute aria-label="음소거" aria-pressed="false" title="음소거"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5Z"/><path class="bgm-volume-waves" d="M15 9a4 4 0 0 1 0 6m2-9a8 8 0 0 1 0 12"/><path class="bgm-volume-cross" d="m15 9 6 6m0-6-6 6"/></svg></button>
        <input type="range" data-bgm-volume min="0" max="100" step="1" value="100" aria-label="볼륨">
      </div>
      <button type="button" data-bgm-more aria-controls="bgm-options" aria-expanded="false" aria-label="더보기"><span>더보기</span><svg class="bgm-stroke-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 11l6-6 6 6M6 19l6-6 6 6"/></svg></button>
    </div>
  </div>
  <small class="kinojo-bgm-status" data-bgm-status role="status"></small>
  <audio preload="none"></audio>
  <dialog class="kinojo-bgm-dialog kinojo-bgm-cover-dialog" data-bgm-dialog aria-labelledby="bgm-list-heading">
    <header><h2 id="bgm-list-heading">곡 목록</h2><form method="dialog"><button type="submit" data-bgm-close aria-label="곡 목록 닫기">×</button></form></header>
    <div class="kinojo-bgm-tracks" data-bgm-tracks></div>
    <div class="kinojo-bgm-cover-nav" data-bgm-cover-nav hidden>
      <button type="button" data-bgm-cover-back aria-label="목록에서 이전 페이지 보기">⌃</button>
      <span data-bgm-cover-count aria-live="polite"></span>
      <button type="button" data-bgm-cover-forward aria-label="목록에서 다음 페이지 보기">⌄</button>
    </div>
  </dialog>
  <dialog class="kinojo-bgm-dialog kinojo-bgm-video-dialog" data-bgm-video-dialog aria-labelledby="bgm-video-heading">
    <header><h2 id="bgm-video-heading"></h2><form method="dialog"><button type="submit" aria-label="영상 닫기" autofocus>×</button></form></header>
    <div class="kinojo-bgm-video-frame"></div>
    <a target="_blank" rel="noopener noreferrer">YouTube에서 보기</a>
  </dialog>
  <dialog class="kinojo-bgm-dialog kinojo-bgm-lyrics-dialog" data-bgm-lyrics-dialog aria-labelledby="bgm-full-lyrics-heading">
    <header><h2 id="bgm-full-lyrics-heading">전체 가사<small data-bgm-lyrics-title></small></h2><form method="dialog"><button type="submit" aria-label="전체 가사 닫기" autofocus>×</button></form></header>
    <div class="bgm-square">
      <div class="kinojo-bgm-lyrics-art" aria-hidden="true"></div>
      <div class="kinojo-bgm-lyrics-body" tabindex="0"><p data-bgm-lyrics-status role="status"></p><ol data-bgm-lyrics-text role="list" hidden></ol><p data-bgm-plain-lyrics hidden></p></div>
    </div>
  </dialog>
</section>`;
  const root = template.content.firstElementChild;
  const more = root.querySelector('[data-bgm-more]');
  const slide = root.querySelector('.kinojo-bgm-slide');
  const thumbnail = root.querySelector('.bgm-summary .kinojo-bgm-cover-art');
  const elapsed = root.querySelector('[data-elapsed]');
  const totalTime = root.querySelector('[data-duration]');
  function expand(open) {
    root.classList.toggle('bgm-expanded', open);
    slide.inert = !open;
    more.setAttribute('aria-expanded', String(open));
    more.firstElementChild.textContent = open ? '접기' : '더보기';
    more.setAttribute('aria-label', more.firstElementChild.textContent);
  }
  more.addEventListener('click', () => expand(slide.inert));
  root.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !slide.inert && !root.querySelector('dialog[open]')) {
      expand(false);
      more.focus();
    }
  });
  document.body.append(root);
  function reportSize() {
    document.documentElement.style.setProperty(
      '--kinojo-bgm-bar-height',
      Math.ceil(root.getBoundingClientRect().height) + 'px',
    );
    window.dispatchEvent(new Event('kinojo:bgm-size-changed'));
  }
  reportSize();
  if (window.ResizeObserver) new ResizeObserver(reportSize).observe(root);
  const title = root.querySelector('[data-bgm-title]');
  const play = root.querySelector('[data-bgm-play]');
  const next = root.querySelector('[data-bgm-next]');
  const previous = root.querySelector('[data-bgm-previous]');
  const mute = root.querySelector('[data-bgm-mute]');
  const volume = root.querySelector('[data-bgm-volume]');
  const like = root.querySelector('[data-bgm-like]');
  const playCount = root.querySelector('[data-bgm-play-count]');
  const shuffleButton = root.querySelector('[data-bgm-shuffle]');
  const repeatButton = root.querySelector('[data-bgm-repeat]');
  const seek = root.querySelector('[data-bgm-seek]');
  const time = root.querySelector('[data-bgm-time]');
  const status = root.querySelector('[data-bgm-status]');
  const audio = root.querySelector('audio');
  const listButton = root.querySelector('[data-bgm-list]');
  const dialog = root.querySelector('[data-bgm-dialog]');
  const list = root.querySelector('[data-bgm-tracks]');
  const coverNav = root.querySelector('[data-bgm-cover-nav]');
  const coverCount = coverNav.querySelector('[data-bgm-cover-count]');
  let coverOrder = [],
    covers = {};
  const lyricLine = root.querySelector('[data-bgm-lyric-line]');
  const lyricSecondary = root.querySelector('[data-bgm-lyric-secondary]');
  const lyricsButton = root.querySelector('[data-bgm-full-lyrics]');
  const vocalsButton = root.querySelector('[data-bgm-vocals]');
  const videoButton = root.querySelector('[data-bgm-video]');
  const videoDialog = root.querySelector('[data-bgm-video-dialog]');
  const videoFrame = videoDialog.querySelector('.kinojo-bgm-video-frame');
  const videoHeading = videoDialog.querySelector('h2');
  const videoLink = videoDialog.querySelector('a');
  const lyricsDialog = root.querySelector('[data-bgm-lyrics-dialog]');
  const lyricsArtwork = lyricsDialog.querySelector('.kinojo-bgm-lyrics-art');
  const lyricsBody = lyricsDialog.querySelector('.kinojo-bgm-lyrics-body');
  const lyricsTitle = root.querySelector('[data-bgm-lyrics-title]');
  const lyricsStatus = root.querySelector('[data-bgm-lyrics-status]');
  const lyricsText = root.querySelector('[data-bgm-lyrics-text]');
  const plainLyricsText = root.querySelector('[data-bgm-plain-lyrics]');
  const backTracks = [],
    forwardTracks = [];
  let tracks = [],
    queue = [],
    index = 0,
    loading = false,
    failed = false,
    generation = 0;
  let allSongs = [],
    catalog = [],
    vocalsOn = true,
    resumePosition = 0;
  let config,
    client,
    lyricRequest,
    cues = [],
    activeCue = -1,
    lyricSpans = [],
    lyricFrame = 0;
  let lyricsState = 'idle',
    plainLyrics = '',
    lyricsAlignment = '',
    lyricsColor = '',
    modalCue = -1,
    modalRows = [];
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const mobile = matchMedia('(width < 600px)');
  function layoutControls() {
    const options = root.querySelector('.bgm-options');
    const controls = root.querySelector('.kinojo-bgm-controls');
    const sound = root.querySelector('.kinojo-bgm-volume');
    const tools = root.querySelector('.kinojo-bgm-track-tools');
    {
      const lyrics = tools.querySelector('[data-bgm-full-lyrics]');
      const video = tools.querySelector('[data-bgm-video]');
      (mobile.matches ? lyrics : video).before(vocalsButton);
    }
    if (mobile.matches) {
      options.before(tools);
      options.append(shuffleButton, repeatButton, sound);
    } else {
      root.querySelector('.bgm-band').append(tools);
      controls.prepend(shuffleButton);
      controls.append(repeatButton);
      more.before(sound);
    }
  }
  root.querySelector('.bgm-panel').classList.add('kj-more');
  layoutControls();
  mobile.addEventListener('change', layoutControls);
  let autoPending = /^\/(?:m\/)?(?:index\.html|home\.html)?$/.test(location.pathname);
  const current = () => queue[index];
  const emptyMessage = () => (vocalsOn ? '등록된 곡이 없습니다' : '등록된 반주곡이 없습니다');
  const repeatLabels = { off: '반복 끄기', all: '전체 반복', one: '한 곡 반복' };
  let playSeconds = 0,
    playReported = false,
    playSample;
  let userShuffle = false,
    shuffleOn = true,
    repeatMode = 'all';
  try {
    const modes = JSON.parse(localStorage.getItem('kinojo-bgm-playback-modes'));
    if (typeof modes?.shuffle === 'boolean') {
      userShuffle = true;
      shuffleOn = modes.shuffle;
    }
    if (Object.hasOwn(repeatLabels, modes?.repeat)) repeatMode = modes.repeat;
  } catch {
    /* Playback controls still work when storage is unavailable. */
  }
  function saveModes() {
    try {
      localStorage.setItem(
        'kinojo-bgm-playback-modes',
        JSON.stringify({ shuffle: shuffleOn, repeat: repeatMode }),
      );
    } catch {
      /* Preferences are optional. */
    }
  }
  const audioSettingsKey = 'kinojo-bgm-volume';
  let volumeLevel = 100,
    muted = false;
  try {
    const settings = JSON.parse(localStorage.getItem(audioSettingsKey));
    if (Number.isInteger(settings?.level) && settings.level >= 0 && settings.level <= 100)
      volumeLevel = settings.level;
    muted = settings?.muted === true;
  } catch {
    /* Playback still works when storage is unavailable. */
  }
  function canSetVolume() {
    try {
      if (CSS.supports('selector(audio:volume-locked)') && audio.matches(':volume-locked')) return false;
      const initial = audio.volume;
      audio.volume = 0.5;
      const supported = audio.volume === 0.5;
      audio.volume = initial;
      return supported;
    } catch {
      return false;
    }
  }
  const volumeAdjustable = canSetVolume();
  volume.disabled = !volumeAdjustable;
  if (!volumeAdjustable) {
    volume.title = '기기의 볼륨 버튼을 사용해 주세요';
    mute.parentElement.title = volume.title;
  }
  function applyVolume() {
    if (volumeAdjustable) audio.volume = volumeLevel / 100;
    audio.muted = muted;
    volume.value = volumeLevel;
    volume.style.setProperty('--progress', volumeLevel + '%');
    volume.setAttribute('aria-valuetext', volumeLevel + '%');
    mute.setAttribute('aria-pressed', String(muted));
    mute.title = muted ? '음소거 해제' : '음소거';
    mute.dataset.silent = String(muted || (volumeAdjustable && volumeLevel === 0));
  }
  function saveVolume() {
    applyVolume();
    try {
      localStorage.setItem(audioSettingsKey, JSON.stringify({ level: volumeLevel, muted }));
    } catch {
      /* The current document still retains its volume. */
    }
  }
  applyVolume();
  function renderModes() {
    shuffleButton.disabled = repeatButton.disabled = !current();
    shuffleButton.setAttribute('aria-pressed', String(shuffleOn));
    shuffleButton.title = shuffleOn ? '셔플 켜짐' : '셔플 꺼짐';
    repeatButton.dataset.mode = repeatMode;
    repeatButton.title = repeatLabels[repeatMode];
    repeatButton.setAttribute('aria-label', '반복 모드, 현재 ' + repeatLabels[repeatMode]);
    next.disabled =
      tracks.length < 2 || (!forwardTracks.length && repeatMode === 'off' && index + 1 === queue.length);
    previous.disabled = !current() || (!backTracks.length && index === 0);
  }
  const deviceKey = 'kinojo-bgm-device-v1';
  const changeKey = 'kinojo-bgm-heart-change';
  const sessionToken = () => window.KinojoAuth?.getSession?.()?.token || window.KinojoAuth?.getToken?.() || '';
  let hearts = new Map(), owner = '', member = false, available = false, reading, voting = false;
  async function deviceId() {
    const get = () => {
      let id = localStorage.getItem(deviceKey);
      if (!id) {
        id = crypto.randomUUID();
        localStorage.setItem(deviceKey, id);
      }
      return localStorage.getItem(deviceKey);
    };
    try {
      return navigator.locks ? await navigator.locks.request(deviceKey, get) : get();
    } catch {
      return null;
    }
  }
  function paintHeart(button, id, name = '') {
    const entry = hearts.get(id);
    const count = entry?.count;
    const liked = !!entry?.liked;
    button.querySelector('small').textContent = count == null ? '—' : count >= 1000 ? '1k+' : String(count);
    button.disabled = !entry || !available || (liked && !entry.undo) || voting;
    button.setAttribute('aria-pressed', String(liked));
    const action = !liked ? '좋아요' : entry.undo ? '좋아요 취소' : '좋아요한 계정에서 취소 가능';
    button.title = (name ? name + ' · ' : '') + action +
      (count == null ? '' : ', ' + count.toLocaleString('ko-KR') + '개');
    button.setAttribute('aria-label', button.title);
  }
  function renderLike() {
    paintHeart(like, current()?.id);
    favorites.hidden = !member;
    if (!dialog.open) return;
    for (const button of list.querySelectorAll('[data-heart]')) {
      paintHeart(button, button.dataset.heart, button.dataset.song);
    }
  }
  function resetIdentity(token) {
    owner = token;
    member = available = false;
    hearts.clear();
    draft.favorites = false;
    if (active.favorites) {
      active.favorites = false;
      catalog = allSongs.filter(t => match(t, active));
      tracks = vocalsOn ? catalog : catalog.filter(t => t.instUrl);
      const now = current();
      queue = shuffleOn ? shuffle(now) : tracks;
      index = Math.max(0, queue.indexOf(now));
      backTracks.length = forwardTracks.length = 0;
      updateNow();
      renderModes();
    }
    if (dialog.open) draw(false);
    renderLike();
  }
  async function refreshLikes(id = null) {
    if (!client || !config) return;
    const token = sessionToken();
    if (owner !== token) resetIdentity(token);
    const entry = hearts.get(id);
    if (voting || (id && (!available || !entry || (entry.liked && !entry.undo)))) return;
    reading?.abort();
    const controller = new AbortController();
    reading = controller;
    if (id) {
      voting = true;
      renderLike();
    }
    try {
      const device = await deviceId();
      const headers = new Headers(client.headers(config));
      if (token) headers.set('x-kinojo-session', token);
      if (device) headers.set('x-bgm-device', device);
      const operation = entry?.liked ? 'unheart&remove=' + encodeURIComponent(entry.undo) : 'hearts';
      const url = config.url + '/functions/v1/kinojo-home-bgm?action=' + operation + (id ? '&id=' + id : '');
      const response = await fetch(url, {
        method: 'POST', headers, cache: 'no-store',
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]),
      });
      const result = await response.json();
      if (!response.ok || !result.ok || !Array.isArray(result.items)) throw new Error('hearts');
      if (controller.signal.aborted || sessionToken() !== token) return;
      if (member && !result.member) resetIdentity(token);
      member = !!token && result.member === true;
      available = !!device && result.available === true;
      hearts = new Map(result.items.map(item => [item.id, item]));
      if (dialog.open && draft.favorites) draw(false);
      if (id) {
        try { localStorage.setItem(changeKey, String(Date.now())); } catch {}
      }
    } catch {
      if (!controller.signal.aborted && id) status.textContent = '좋아요를 저장하지 못했습니다. 다시 확인해 주세요.';
    } finally {
      if (reading === controller) {
        reading = null;
        voting = false;
        renderLike();
        if (token !== sessionToken()) void refreshLikes();
      }
    }
  }
  window.addEventListener('kinojo:auth-changed', () => { if (owner !== sessionToken()) void refreshLikes(); });
  window.addEventListener('storage', e => {
    if (e.key === changeKey || e.key === deviceKey || owner !== sessionToken()) void refreshLikes();
  });
  const clock = (value) => {
    const seconds = Math.max(0, Math.floor(value || 0));
    return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
  };
  function renderPlayCount() {
    const count = current()?.playCount;
    playCount.hidden = !Number.isSafeInteger(count) || count < 0;
    if (playCount.hidden) return;
    const unit = count >= 10000 ? 10000 : count >= 1000 ? 1000 : 1;
    playCount.textContent =
      unit === 1
        ? count + '회 재생'
        : (Math.floor(count / (unit / 10)) / 10).toFixed(1) + (unit === 10000 ? '만' : '천') + ' 회 재생';
    playCount.title = count.toLocaleString('ko-KR') + '회 재생';
  }
  async function recordPlay(track) {
    try {
      const response = await fetch(
        config.url + '/functions/v1/kinojo-home-bgm?action=record-play&id=' + encodeURIComponent(track.id),
        {
          method: 'POST',
          headers: client.headers(config),
          keepalive: true,
          signal: AbortSignal.timeout(8000),
        },
      );
      const result = await response.json();
      if (!response.ok || result.ok !== true || !Number.isSafeInteger(result.playCount) || result.playCount < 0)
        return;
      track.playCount = Math.max(track.playCount ?? 0, result.playCount);
      if (track === current()) renderPlayCount();
    } catch {
      /* A response can be lost after the increment, so do not repeat it. */
    }
  }
  function resetPlayCount() {
    playSeconds = 0;
    playReported = false;
    playSample = undefined;
  }
  function markPlaySample() {
    if (!playReported && !audio.paused && !audio.seeking && audio.readyState >= 2) {
      playSample = { position: audio.currentTime, at: performance.now() };
    }
  }
  function measurePlay() {
    const track = current();
    if (!track || playReported || !playSample || audio.seeking) return;
    const position = audio.currentTime,
      at = performance.now();
    const elapsed = (at - playSample.at) / 1000;
    const played = (position - playSample.position) / audio.playbackRate;
    playSample = { position, at };
    // Ignore playhead jumps and count only elapsed time backed by advancing audio.
    if (played > 0 && played <= elapsed + 0.35) playSeconds += Math.min(played, elapsed);
    if (playSeconds >= 10) {
      playReported = true;
      playSample = undefined;
      void recordPlay(track);
    }
  }
  function stopPlaySample() {
    measurePlay();
    playSample = undefined;
  }
  function progress() {
    const duration = Number.isFinite(audio.duration) ? audio.duration : 0;
    if (seek.disabled !== (duration <= 0)) seek.disabled = duration <= 0;
    if (seek.max !== String(duration || 1)) seek.max = duration || 1;
    seek.value = Math.min(duration, audio.currentTime);
    const played = clock(audio.currentTime), total = clock(duration), label = played + ' / ' + total;
    if (time.textContent !== label) time.textContent = label;
    if (elapsed.textContent !== played) elapsed.textContent = played;
    if (totalTime.textContent !== total) totalTime.textContent = total;
    root.style.setProperty('--progress', (100 * seek.valueAsNumber) / Number(seek.max) + '%');
    if (seek.getAttribute('aria-valuetext') !== label) seek.setAttribute('aria-valuetext', label);
    seek.dispatchEvent(new Event('kj-meter-progress'));
  }
  function button() {
    const playing = !audio.paused && !audio.ended;
    play.dataset.playing = String(playing);
    play.setAttribute('aria-label', failed ? 'BGM 목록 다시 불러오기' : playing ? '일시정지' : '재생');
  }
  function shuffle(exceptFirst) {
    const order = tracks.slice();
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    if (order.length > 1 && order[0] === exceptFirst) {
      const j = 1 + Math.floor(Math.random() * (order.length - 1));
      [order[0], order[j]] = [order[j], order[0]];
    }
    return order;
  }
  function resetCoverOrder() {
    const before = backTracks.at(-1);
    const after = forwardTracks.at(-1);
    const active = current();
    if (dialog.open) {
      coverOrder = getTracks(draft);
      return;
    }
    coverOrder = [...queue];
    if (coverOrder.length > 2 && active) {
      for (const [neighbor, shift] of [
        [before, 0],
        [after, 1],
      ]) {
        if (!neighbor || neighbor === active || !coverOrder.includes(neighbor)) continue;
        coverOrder.splice(coverOrder.indexOf(neighbor), 1);
        coverOrder.splice(coverOrder.indexOf(active) + shift, 0, neighbor);
      }
    }
  }
  function sizeTitle() {
    const name = title.firstElementChild;
    if (!name) return;
    const delta = title.clientWidth - name.offsetWidth;
    title.style.setProperty('--title-shift', Math.min(0, delta) + 'px');
    title.classList.toggle('long', delta < 0);
  }
  function setTitle(value) {
    const name = document.createElement('span');
    name.textContent = value;
    title.replaceChildren(name);
    sizeTitle();
  }
  new ResizeObserver(sizeTitle).observe(title);
  function fitTags() {
    if (!dialog.open) return;
    for (const bar of list.querySelectorAll('.rowtags')) {
      bar.querySelector('.more')?.remove();
      const parts = [...bar.children];
      for (const e of parts) e.hidden = false;
      if (bar.scrollWidth <= bar.clientWidth) continue;
      const more = document.createElement('em');
      more.className = 'more';
      bar.append(more);
      let i = parts.length;
      while (i > 1 && bar.scrollWidth > bar.clientWidth) {
        parts[--i].hidden = true;
        more.textContent = '+' + (parts.length - i);
      }
      if (bar.scrollWidth > bar.clientWidth) more.remove();
    }
  }
  new ResizeObserver(fitTags).observe(list);
  let preview = null;
  function renderList(focusCurrent = false) {
    if (!dialog.open) return;
    const focused = document.activeElement?.dataset.bgmTrack;
    const reading = document.activeElement?.dataset.bgmRead;
    list.replaceChildren();
    if (!coverOrder.length) {
      list.innerHTML =
        '<div class="nothing">조건에 맞는 곡이 없습니다.<button type="button">필터 초기화</button></div>';
      list.querySelector('button').onclick = () => {
        if (!vocalsOn && !getTracks(fresh(draft.cat)).length) {
          dialog.close();
          vocalsButton.click();
          showSongs();
        } else clearAll();
      };
    }
    for (const [i, track] of coverOrder.entries()) {
      const item = document.createElement('button');
      item.type = 'button';
      item.dataset.bgmTrack = track.id;
      item.setAttribute('aria-label', track.title);
      const number = document.createElement('small');
      number.textContent = String(i + 1).padStart(2, '0');
      if (track === current()) item.setAttribute('aria-current', 'true');
      const artwork = document.createElement('span');
      artwork.className = 'kinojo-bgm-cover-art';
      artwork.setAttribute('aria-hidden', 'true');
      const fallback = document.createElement('span');
      fallback.textContent = '♫';
      artwork.append(fallback);
      setCoverArtwork(artwork, track.id);
      const label = document.createElement('span');
      const name = document.createElement('span');
      name.className = 'track-name';
      name.textContent = track.title;
      label.append(name);
      const info = document.createElement('small');
      info.className = 'rowtags';
      const chip = (v, c = '') => {
        const e = document.createElement('em');
        e.className = c;
        e.textContent = v;
        info.append(e);
      };
      if (draft.cat === ALL) chip(names.get(track.cat), 'kind');
      const used = track.jobs.filter((v) => draft.jobs.includes(v));
      const jobsHere = used.length ? used : track.jobs;
      if (jobsHere.length) chip(jobsHere[0] + (jobsHere.length > 1 ? ' +' + (jobsHere.length - 1) : ''), 'job');
      const tags = [...new Set([...draft.tags, ...track.tags])];
      for (const tag of tags.slice(0, Math.max(1, 4 - info.childElementCount))) chip('#' + tag);
      if (!info.childElementCount) chip(Number(track.playCount || 0).toLocaleString('ko-KR') + '회 재생');
      label.append(info);
      item.title = [track.title, ...track.jobs, ...track.tags].join(' · ');
      const icon = document.createElement('span');
      icon.className = 'rowicon' + (vocalsOn ? ' real' : '');
      icon.innerHTML =
        (track === current()
          ? '<svg viewBox="0 0 24 24" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M2 10v3"/><path d="M6 6v11"/><path d="M10 3v18"/><path d="M14 8v7"/><path d="M18 5v13"/><path d="M22 10v3"/></svg>'
          : '<svg viewBox="0 0 24 24" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z"/></svg>') +
        (vocalsOn ? '원곡' : '반주');
      item.append(number, artwork, label, icon);
      const row = document.createElement('div');
      row.className = 'bgm-song-row';
      const read = document.createElement('button');
      read.type = 'button';
      read.dataset.bgmRead = track.id;
      read.disabled = !track.hasLyrics;
      read.setAttribute('aria-haspopup', 'dialog');
      read.setAttribute('aria-label', track.title + (read.disabled ? ' 가사 미등록' : ' 가사 보기'));
      read.title = read.disabled ? '등록된 가사가 없습니다' : '가사 보기';
      const documentIcon = lyricsButton.querySelector('svg').cloneNode(true);
      documentIcon.classList.add('bgm-stroke-icon');
      read.append(documentIcon, '가사');
      const heart = like.cloneNode(true);
      heart.removeAttribute('data-bgm-like');
      heart.querySelector('small').removeAttribute('data-bgm-like-count');
      heart.dataset.heart = track.id;
      heart.dataset.song = track.title;
      heart.classList.remove('kj-live');
      heart.querySelector('canvas')?.remove();
      paintHeart(heart, track.id, track.title);
      row.append(item, read, heart);
      list.append(row);
      if (!focusCurrent && track.id === reading) (read.disabled ? item : read).focus({ preventScroll: true });
      if (focusCurrent ? track === current() : track.id === focused) item.focus({ preventScroll: true });
    }
    fitTags();
    if (focusCurrent) list.querySelector('[aria-current]')?.scrollIntoView({ block: 'center' });
    updatePage();
  }
  function setCoverArtwork(artwork, id) {
    const version = covers[id];
    const src = version
      ? config.url + '/functions/v1/kinojo-home-bgm?action=cover&id=' + id + '&v=' + version
      : '';
    const oldImage = artwork.querySelector('img');
    if (oldImage?.getAttribute('src') === src) return;
    oldImage?.remove();
    if (!src) return;
    const image = document.createElement('img');
    image.alt = '';
    image.decoding = 'async';
    image.dataset.version = version;
    image.addEventListener('error', () => image.remove(), { once: true });
    image.src = src;
    artwork.append(image);
  }
  async function loadCovers() {
    if (!config || !allSongs.length) return;
    try {
      let result;
      if (allSongs.every((t) => t.coverVersion !== undefined)) {
        result = { covers: Object.fromEntries(allSongs.map((t) => [t.id, t.coverVersion])) };
      } else {
        const response = await fetch(config.url + '/functions/v1/kinojo-home-bgm?action=covers', {
          headers: client.headers(config),
          signal: AbortSignal.timeout(8000),
          cache: 'no-store',
        });
        result = await response.json();
        if (!response.ok || result.ok !== true || !result.covers) return;
      }
      covers = Object.fromEntries(
        allSongs.flatMap((track) => {
          const version = result.covers[track.id];
          return typeof version === 'string' && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(version)
            ? [[track.id, version]]
            : [];
        }),
      );
      setCoverArtwork(thumbnail, current()?.id);
      if (lyricsDialog.open) setCoverArtwork(lyricsArtwork, preview?.track.id ?? current()?.id);
      if (!dialog.open) return;
      for (const card of list.querySelectorAll('[data-bgm-track]')) {
        setCoverArtwork(card.querySelector('.kinojo-bgm-cover-art'), card.dataset.bgmTrack);
      }
    } catch {
      /* Track selection remains available. */
    }
  }
  function pageRows() {
    return Math.max(1, Math.floor(list.clientHeight / (list.firstElementChild?.offsetHeight || 1)));
  }
  function updatePage() {
    if (!dialog.open) return;
    coverNav.hidden = !coverOrder.length;
    const start = Math.min(
      Math.max(0, coverOrder.length - pageRows()),
      Math.round(list.scrollTop / (list.firstElementChild?.offsetHeight || 1)),
    );
    coverCount.textContent =
      start + 1 + '–' + Math.min(coverOrder.length, start + pageRows()) + ' / ' + coverOrder.length;
    coverNav.firstElementChild.disabled = list.scrollTop <= 1;
    coverNav.lastElementChild.disabled = list.scrollTop + list.clientHeight >= list.scrollHeight - 1;
  }
  function browseCovers(step) {
    if (!list.firstElementChild) return;
    list.scrollBy({
      top: step * pageRows() * list.firstElementChild.offsetHeight,
      behavior: reducedMotion.matches ? 'auto' : 'smooth',
    });
  }
  list.addEventListener('scroll', updatePage);
  window.addEventListener('resize', updatePage);
  const hangul = /\p{Script=Hangul}/u;
  function separateTranslation(segments) {
    const lyric = segments.map((segment) => segment.text).join('');
    const match = lyric.match(/\s+[(（]([^()（）]*\p{Script=Hangul}[^()（）]*)[)）]$/u);
    if (!match) return { segments, lyric };
    const original = lyric.slice(0, match.index);
    const japanese = /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u.test(original);
    if (hangul.test(original) || (!japanese && !/\p{Script=Latin}/u.test(original))) return { segments, lyric };
    let remaining = original.length;
    const primary = [];
    for (const segment of segments) {
      if (remaining <= 0) break;
      primary.push({ start: segment.start, text: segment.text.slice(0, remaining) });
      remaining -= segment.text.length;
    }
    const translation = match[1].trim();
    return { segments: primary, lyric: original, translation: japanese ? '(' + translation + ')' : translation };
  }
  function parseLrc(source) {
    const offset = Number(source.match(/^\s*\[offset\s*:\s*([+-]?\d{1,6})\]/im)?.[1] || 0) / 1000;
    const at = (match) => Number(match[1]) * 60 + Number(match[2]) + Number('0.' + (match[3] || 0));
    const rows = new Map();
    for (const line of source.split(/\r?\n/)) {
      const prefix = line.match(/^\s*(?:\[\d{1,3}:[0-5]\d(?:\.\d{1,3})?\])+/)?.[0];
      if (!prefix) continue;
      const times = [...prefix.matchAll(/\[(\d+):([0-5]\d)(?:\.(\d{1,3}))?\]/g)];
      const body = line.slice(prefix.length).trimStart();
      const styles =
        body.match(/^(?:\[(?:color:#[0-9a-f]{6}|part:[^\[\]\r\n]{1,32}|reveal)\][ \t]*)+/i)?.[0] || '';
      const color = styles.match(/\[color:(#[0-9a-f]{6})\]/i)?.[1];
      const part = styles.match(/\[part:([^\[\]\r\n]{1,32})\]/i)?.[1].trim();
      const reveal = /\[reveal\]/i.test(styles);
      const text = body.slice(styles.length).trim();
      const marks = [...text.matchAll(/<(\d{1,3}):([0-5]\d)(?:\.(\d{1,3}))?>/g)];
      for (const time of times) {
        const origin = at(time) + offset;
        const segments = [];
        let start = Math.max(0, origin),
          cursor = 0;
        for (const mark of marks) {
          const word = text.slice(cursor, mark.index);
          if (word) segments.push({ start, text: word });
          start = Math.max(start, at(mark) + offset + at(time) - at(times[0]));
          cursor = mark.index + mark[0].length;
        }
        const tail = text.slice(cursor);
        if (tail) segments.push({ start, text: tail });
        rows.set(Math.max(0, origin), {
          start: Math.max(0, origin),
          color,
          part,
          reveal,
          ...separateTranslation(segments),
        });
      }
    }
    const sequence = [...rows.values()].sort((a, b) => a.start - b.start);
    if (!sequence.some((cue) => cue.segments.length)) return [];
    if (!sequence[0].segments.length) sequence[0].start = 0;
    else if (sequence[0].start > 0) sequence.unshift({ start: 0, segments: [] });
    const first = sequence.findIndex((cue) => cue.segments.length);
    const last = sequence.findLastIndex((cue) => cue.segments.length);
    return sequence
      .map((cue, i) =>
        cue.segments.length
          ? cue
          : {
              ...cue,
              instrumental: i < first ? '♪ 전주 ♪' : i > last ? '♪ 후주 ♪' : '♪ 간주 ♪',
            },
      )
      .filter((cue, i, rows) => !cue.instrumental || cue.instrumental !== rows[i - 1]?.instrumental);
  }
  function setLyricColor(element, color) {
    element.classList.toggle('kinojo-bgm-lyric-colored', Boolean(color));
    if (color) element.style.setProperty('--bgm-lyric-color', color);
    else element.style.removeProperty('--bgm-lyric-color');
  }
  function lyricPart(cue, color = lyricsColor) {
    if (!cue?.part) return [];
    const label = document.createElement('span');
    label.className = 'kinojo-bgm-lyric-part';
    label.textContent = '[' + cue.part + '] ';
    setLyricColor(label, cue.color || color);
    return [label];
  }
  function lyricWords(cue, color = lyricsColor) {
    return (cue?.segments || []).map((segment) => {
      const span = document.createElement('span');
      span.setAttribute('data-bgm-lyric-word', '');
      span.textContent = segment.text;
      setLyricColor(span, cue.color || color);
      return span;
    });
  }
  let manualScrollUntil = 0;
  for (const type of ['wheel', 'touchstart', 'keydown']) {
    lyricsBody.addEventListener(
      type,
      () => {
        manualScrollUntil = performance.now() + 3500;
      },
      { passive: true },
    );
  }
  function followModalCue(position) {
    if (preview || !lyricsDialog.open || position === modalCue) return;
    modalRows[modalCue]?.row.removeAttribute('aria-current');
    modalCue = position;
    modalRows.forEach(({ row, reveal }, index) => {
      if (reveal) row.style.visibility = index > position ? 'hidden' : '';
    });
    const row = modalRows[position]?.row;
    if (!row) return;
    row.setAttribute('aria-current', 'true');
    if (performance.now() < manualScrollUntil) return;
    const rowBox = row.getBoundingClientRect();
    const bodyTop = lyricsBody.getBoundingClientRect().top;
    const top = lyricsBody.scrollTop + rowBox.top - bodyTop + (rowBox.height - lyricsBody.clientHeight) / 2;
    lyricsBody.scrollTo({
      top,
      behavior: reducedMotion.matches || audio.paused || audio.seeking ? 'auto' : 'smooth',
    });
  }
  // Rebuild on seeks, a new line, or when the modal opens mid-line.
  let lastLine, lastModal, lastTime = -1, lastEnd, firstUnfilled = 0;
  function paintLyrics() {
    const now = audio.currentTime;
    let lo = 0,
      hi = cues.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (cues[mid].start <= now) lo = mid + 1;
      else hi = mid;
    }
    const position = lo - 1,
      cue = cues[position];
    if (activeCue !== position) {
      activeCue = position;
      lyricSpans = lyricWords(cue);
      lyricLine.toggleAttribute('data-bgm-instrumental', Boolean(cue?.instrumental));
      lyricLine.replaceChildren(...(cue?.instrumental ? [cue.instrumental] : [...lyricPart(cue), ...lyricSpans]));
      const translation = cue?.translation;
      const upcoming =
        cue?.lyric && hangul.test(cue.lyric) && !cues.some((line) => line.translation)
          ? cues.slice(position + 1).find((next) => !next.instrumental)
          : null;
      const nextCue = upcoming?.reveal ? null : upcoming;
      const nextLyric = nextCue?.lyric;
      setLyricColor(lyricSecondary, nextCue ? nextCue.color || lyricsColor : '');
      lyricSecondary.replaceChildren(...lyricPart(nextCue), translation || nextLyric || '');
      lyricSecondary.hidden = !lyricSecondary.textContent;
      lyricSecondary.toggleAttribute('data-bgm-lyric-preview', Boolean(nextLyric));
      lyricSecondary.setAttribute('aria-label', translation ? '한국어 번역' : '다음 가사');
    }
    lyricLine.hidden = !cue;
    followModalCue(position);
    if (!cue || cue.instrumental) return;
    const modalSpans = lyricsDialog.open && !preview ? modalRows[position]?.spans : null;
    const end = cues[position + 1]?.start ?? (Number.isFinite(audio.duration) ? audio.duration : cue.start + 4);
    const reset = lastLine !== lyricSpans || lastModal !== modalSpans || now < lastTime || end !== lastEnd;
    lastLine = lyricSpans;
    lastModal = modalSpans;
    lastTime = now;
    lastEnd = end;
    if (reset) firstUnfilled = 0;
    for (let i = firstUnfilled; i < cue.segments.length; i++) {
      const segment = cue.segments[i];
      if (!reset && !cue.reveal && segment.start > now) continue;
      const until = cue.segments[i + 1]?.start ?? end;
      const fraction = Math.min(1, Math.max(0, (now - segment.start) / Math.max(0.05, until - segment.start)));
      const fill = cue.reveal ? '100%' : (fraction * 100).toFixed(1) + '%';
      if (lyricSpans[i].style.getPropertyValue('--bgm-fill') !== fill) lyricSpans[i].style.setProperty('--bgm-fill', fill);
      if (modalSpans?.[i] && modalSpans[i].style.getPropertyValue('--bgm-fill') !== fill) modalSpans[i].style.setProperty('--bgm-fill', fill);
      if (i === firstUnfilled && (fraction === 1 || cue.reveal)) firstUnfilled++;
    }
  }
  function lyricTick() {
    lyricFrame = 0;
    paintLyrics();
    if (cues.length && !audio.paused && !audio.ended) lyricFrame = requestAnimationFrame(lyricTick);
  }
  function updateLyrics() {
    if (lyricFrame) cancelAnimationFrame(lyricFrame);
    lyricTick();
  }
  function resetLyrics() {
    lastLine = lastModal = null;
    lyricRequest?.abort();
    lyricRequest = null;
    lyricsState = 'idle';
    plainLyrics = '';
    lyricsAlignment = '';
    lyricsColor = '';
    cues = [];
    setLyricColor(lyricSecondary, '');
    activeCue = -1;
    lyricSpans = [];
    lyricLine.replaceChildren();
    lyricLine.removeAttribute('data-bgm-instrumental');
    lyricSecondary.textContent = '';
    lyricSecondary.hidden = true;
    updateLyrics();
  }
  function renderLyricsDialog() {
    if (!lyricsDialog.open || preview) return;
    displayLyrics(current(), { cues, plainLyrics, lyricsColor, lyricsAlignment, lyricsState });
    paintLyrics();
  }
  function displayLyrics(track, { cues, plainLyrics, lyricsColor, lyricsAlignment, lyricsState }) {
    lyricsTitle.textContent = track?.title || '';
    lyricsText.style.textAlign = lyricsAlignment;
    plainLyricsText.style.textAlign = lyricsAlignment;
    setLyricColor(plainLyricsText, lyricsColor);
    modalCue = -1;
    modalRows = cues.map((cue) => {
      const row = document.createElement('li');
      row.setAttribute('data-bgm-lyrics-row', '');
      const spans = lyricWords(cue, lyricsColor);
      if (cue.instrumental) {
        row.setAttribute('data-bgm-instrumental', '');
        row.textContent = cue.instrumental;
      } else {
        row.append(...lyricPart(cue, lyricsColor), ...spans);
        if (cue.translation) {
          const translation = document.createElement('span');
          translation.setAttribute('data-bgm-lyric-translation', '');
          translation.lang = 'ko';
          translation.textContent = cue.translation;
          row.append(translation);
        }
      }
      if (preview) return { row, spans };
      row.addEventListener('click', () => {
        if (!Number.isFinite(audio.duration)) return;
        manualScrollUntil = 0;
        audio.currentTime = Math.min(cue.start, audio.duration);
      });
      if (cue.reveal) row.style.visibility = 'hidden';
      return { row, spans, reveal: cue.reveal };
    });
    lyricsText.replaceChildren(...modalRows.map((item) => item.row));
    lyricsText.hidden = !modalRows.length;
    plainLyricsText.hidden = !plainLyrics;
    plainLyricsText.replaceChildren();
    if (plainLyrics) {
      for (const [index, line] of plainLyrics.split('\n').entries()) {
        if (index) plainLyricsText.append(document.createElement('br'));
        plainLyricsText.append(line);
      }
    }
    const hasLyrics = Boolean(modalRows.length || plainLyrics);
    lyricsStatus.hidden = hasLyrics;
    lyricsStatus.textContent = hasLyrics
      ? ''
      : lyricsState === 'error'
        ? '가사를 불러오지 못했습니다. 창을 다시 열어 주세요.'
        : track?.hasLyrics && lyricsState !== 'ready'
          ? '가사를 불러오는 중…'
          : '등록된 가사가 없습니다.';
  }
  async function fetchLyrics(track, signal) {
    const response = await fetch(config.url + '/functions/v1/kinojo-home-bgm?action=lyrics&id=' + track.id, {
      headers: client.headers(config),
      signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]),
      cache: 'no-store',
    });
    const result = await response.json();
    if (!response.ok || result.ok !== true) throw new Error('lyrics');
    const source = typeof result.lyrics === 'string' ? result.lyrics : '';
    const lyricsAlignment = source.match(/^\[align:(left|center|right)\][ \t]*$/im)?.[1].toLowerCase() || '';
    const lyricsColor = source.match(/^\[color:(#[0-9a-f]{6})\][ \t]*$/im)?.[1] || '';
    const cues = parseLrc(source);
    const plainLyrics = cues.length
      ? ''
      : source.replace(/^\[(?:align:(?:left|center|right)|color:#[0-9a-f]{6})\][ \t]*(?:\r?\n|$)/gim, '').trim();
    return { cues, plainLyrics, lyricsColor, lyricsAlignment };
  }
  async function readLyrics(track) {
    preview?.controller.abort();
    const controller = new AbortController();
    preview = { track, version: track.lyricsVersion, controller };
    lyricsDialog.setAttribute('data-reading', '');
    setCoverArtwork(lyricsArtwork, track.id);
    if (!lyricsDialog.open) lyricsDialog.showModal();
    lyricsBody.scrollTop = 0;
    displayLyrics(track, { cues: [], lyricsState: 'loading', lyricsAlignment: '' });
    try {
      const data = await fetchLyrics(track, controller.signal);
      if (!controller.signal.aborted && lyricsDialog.open) displayLyrics(track, { ...data, lyricsState: 'ready' });
    } catch {
      if (!controller.signal.aborted && lyricsDialog.open) displayLyrics(track, { cues: [], lyricsState: 'error' });
    }
  }
  async function loadLyrics(track) {
    if (!track?.hasLyrics || lyricRequest || lyricsState === 'ready') return;
    const controller = new AbortController();
    lyricRequest = controller;
    lyricsState = 'loading';
    renderLyricsDialog();
    try {
      const data = await fetchLyrics(track, controller.signal);
      if (lyricRequest !== controller) return;
      ({ cues, plainLyrics, lyricsColor, lyricsAlignment } = data);
      lyricsState = 'ready';
      updateLyrics();
    } catch {
      if (lyricRequest === controller) lyricsState = 'error';
    } finally {
      if (lyricRequest === controller) {
        lyricRequest = null;
        renderLyricsDialog();
      }
    }
  }
  function select(i, position = 0, sameTrack = false) {
    if (sameTrack) stopPlaySample();
    else resetPlayCount();
    resumePosition = position;
    generation++;
    resetLyrics();
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    index = i;
    updateNow();
    setCoverArtwork(thumbnail, current()?.id);
    setTitle(current()?.title || emptyMessage());
    renderLike();
    renderPlayCount();
    renderModes();
    play.disabled = tracks.length === 0;
    status.textContent = '';
    progress();
    button();
    resetCoverOrder();
    renderList();
    if (dialog.open) void loadCovers();
    lyricsButton.disabled = !current();
    videoButton.disabled = !current()?.youtubeId;
    videoButton.title = videoButton.disabled ? '등록된 영상이 없습니다' : 'YouTube 영상 재생';
    if (lyricsDialog.open && !preview) {
      setCoverArtwork(lyricsArtwork, current()?.id);
      lyricsBody.scrollTop = 0;
      renderLyricsDialog();
      void loadLyrics(current());
    }
  }
  function stopAutoplay() {
    autoPending = false;
    play.removeAttribute('aria-description');
    document.removeEventListener('click', onHomeClick, true);
    window.removeEventListener('kinojo:bgm-frame-activation', onFrameActivation);
  }
  function onFrameActivation() {
    if (autoPending && audio.paused && navigator.userActivation?.isActive) void start(true);
  }
  function onHomeClick(event) {
    if (
      !autoPending ||
      !event.isTrusted ||
      !audio.paused ||
      event.target.closest?.('[data-home-bgm] :is(button,input,dialog):not([data-bgm-list])')
    )
      return;
    // Call play directly in the click/tap handler while user activation is available.
    void start(true);
  }
  async function start(automatic = false) {
    const track = current();
    if (!track) return;
    const attempt = ++generation;
    play.removeAttribute('aria-description');
    status.textContent = '';
    if (!audio.getAttribute('src') || audio.error) audio.src = vocalsOn ? track.url : track.instUrl;
    try {
      await audio.play();
      if (attempt === generation) {
        stopAutoplay();
        void loadLyrics(track);
      }
    } catch (error) {
      if (attempt !== generation) return;
      if (automatic && autoPending && error?.name === 'NotAllowedError') {
        // A blocked autoplay attempt is a normal idle state, not a status row.
        play.setAttribute('aria-description', '화면을 누르면 BGM 재생을 시작합니다.');
        document.addEventListener('click', onHomeClick, true);
        window.addEventListener('kinojo:bgm-frame-activation', onFrameActivation);
      } else {
        stopAutoplay();
        status.textContent = '재생할 수 없습니다. 다시 재생하거나 다음 곡을 선택해 주세요.';
      }
    }
    button();
  }
  function rememberBack(track) {
    if (track) backTracks.push(track);
    if (backTracks.length > 100) backTracks.shift();
  }
  function advance(continuePlaying) {
    const track = current();
    if (!track) return;
    let target = queue.indexOf(forwardTracks.pop());
    if (target < 0) {
      target = index + 1;
      if (target === queue.length) {
        if (repeatMode === 'off') return;
        queue = shuffleOn ? shuffle(track) : tracks;
        target = 0;
      }
    }
    if (queue[target] !== track) rememberBack(track);
    select(target);
    if (continuePlaying) void start();
  }
  const $ = (s) => dialog.querySelector(s);
  const fresh = (cat) => ({ cat, tags: [], jobs: [], q: '' });
  const ALL = '*',
    scopeKey = 'kinojo-bgm-scope-v1';
  let primary = '',
    active = fresh(primary),
    draft = fresh(primary),
    panel = '',
    remember = false;
  let options = new Map(),
    names = new Map();
  const esc = (v) =>
    String(v).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
  let policyKey;
  function readPolicy(result) {
    policyKey = JSON.stringify([result.categories, result.settings]);
    const prefs = result.settings || {};
    primary = prefs.main || 'default';
    names = new Map((result.categories || [{ id: primary, name: '기본' }]).map((c) => [c.id, c.name]));
    options = new Map([...names].filter(([id]) => id === primary || prefs.choose));
    if (prefs.all) options.set(ALL, '전체');
    remember = !!prefs.remember;
    if (!remember) {
      try {
        localStorage.removeItem(scopeKey);
      } catch {}
    }
  }
  function configureLibrary(result) {
    readPolicy(result);
    if (!userShuffle) shuffleOn = result.settings?.shuffle !== false;
    active = { ...fresh(primary), defaultOnly: true };
    try {
      const saved = remember && JSON.parse(localStorage.getItem(scopeKey));
      if (options.has(saved?.cat) && Array.isArray(saved.tags) && Array.isArray(saved.jobs)) {
        const choice = { ...fresh(saved.cat), tags: saved.tags, jobs: saved.jobs };
        if (getTracks(choice).length) active = choice;
      }
    } catch {}
    catalog = allSongs.filter((t) => match(t, active));
  }
  const jobs = ['검성', '수호성', '살성', '궁성', '마도성', '정령성', '치유성', '호법성', '권성'];
  const filters = document.createElement('div');
  filters.className = 'filters';
  filters.innerHTML = `<div class="cats"></div><div class="searchrow"><label><svg viewBox="0 0 24 24" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="m21 21-4.34-4.34"/><circle cx="11" cy="11" r="8"/></svg><input type="search" placeholder="곡명, 태그 검색" aria-label="곡명, 태그 검색"></label><button data-panel="tags"><svg viewBox="0 0 24 24" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r=".5" fill="currentColor"/></svg><span>태그</span></button><button data-panel="jobs"><svg viewBox="0 0 24 24" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/></svg><span>클래스</span></button></div><div class="choices" hidden></div><div class="applied" hidden></div>`;
  const favorites = document.createElement('button');
  favorites.type = 'button';
  favorites.hidden = true;
  favorites.dataset.favorites = '';
  favorites.title = '좋아요한 곡만 보기';
  favorites.setAttribute('aria-label', favorites.title);
  favorites.append(like.querySelector('svg').cloneNode(true));
  filters.querySelector('[data-panel="tags"]').after(favorites);
  list.before(filters);
  const foot = document.createElement('div');
  foot.className = 'scopefoot';
  dialog.append(foot);
  foot.append(coverNav);
  foot.insertAdjacentHTML('beforeend', '<button class="playResults"></button>');
  $('#bgm-list-heading').insertAdjacentHTML('afterend', '<span id="liveScope"></span>');
  const search = $('input'),
    apply = $('.playResults');
  const norm = (x) => x.replace(/[#\s]/g, '').toLowerCase();
  const match = (t, s) =>
    (!s.favorites || (member && hearts.get(t.id)?.mine)) &&
    (!s.defaultOnly || !t.skip) &&
    (s.cat === ALL || t.cat === s.cat) &&
    s.tags.every((v) => t.tags.includes(v)) &&
    (!s.jobs.length || t.jobs.some((v) => s.jobs.includes(v))) &&
    (!s.q || [t.title, ...t.tags, ...t.jobs].some((v) => norm(v).includes(norm(s.q))));
  const getTracks = (s) => allSongs.filter((t) => match(t, s) && (vocalsOn || t.instUrl));
  function updateNow() {
    $('#liveScope').textContent =
      `현재 목록 · ${options.get(active.cat) || '기본'} ${tracks.length}곡${vocalsOn ? '' : ' · 반주'}`;
    const t = current();
    listButton.title = `곡 목록 · ${options.get(active.cat) || '기본'} ${tracks.length}곡`;
    const text = root.querySelector('[data-bgm-title]');
    text.dataset.scope = options.get(active.cat) || '';
    text.setAttribute('aria-label', (t?.title || 'BGM') + ' · 곡 목록 열기');
    text.title = `${t?.title || ''} · ${options.get(active.cat) || '기본'} ${tracks.length}곡`;
  }
  function draw(top = true) {
    updateNow();
    favorites.setAttribute('aria-pressed', String(!!draft.favorites));
    favorites.classList.toggle('chosen', !!draft.favorites);
    const matches = getTracks(draft);
    coverOrder = matches;
    $('.cats').innerHTML = [...options]
      .map(
        ([c, label]) =>
          `<button data-cat="${esc(c)}" aria-pressed="${draft.cat === c}">${c === primary ? '<svg viewBox="0 0 24 24" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z"/></svg>' : ''}${esc(label)}<small>${getTracks(fresh(c)).length}</small></button>`,
      )
      .join('');
    for (let k of ['tags', 'jobs']) {
      const b = $('[data-panel="' + k + '"]');
      b.setAttribute('aria-expanded', panel === k);
      b.classList.toggle('chosen', !!draft[k].length);
      b.querySelector('span').textContent =
        (k === 'jobs' ? '클래스' : '태그') + (draft[k].length ? ' ' + draft[k].length : '');
    }
    const box = $('.choices');
    box.hidden = !panel;
    if (panel) {
      const pool = getTracks(fresh(draft.cat));
      const values = panel === 'jobs' ? jobs : [...new Set([...draft.tags, ...pool.flatMap((t) => t.tags)])];
      box.innerHTML = `<div class="filterhead"><b>${panel === 'jobs' ? '클래스 중 하나 이상 포함' : '선택한 태그 모두 포함'}</b><button data-done>완료</button></div><div class="pick">${values.length ? '' : '등록된 태그가 없습니다.'}${values.map((v) => `<button data-pick="${esc(v)}" aria-pressed="${draft[panel].includes(v)}" ${!draft[panel].includes(v) && !pool.some((t) => t[panel].includes(v)) ? 'disabled' : ''}>${panel === 'tags' ? '#' : ''}${esc(v)}</button>`).join('')}</div>`;
    }
    const chosen = $('.applied');
    chosen.hidden = !(draft.tags.length || draft.jobs.length || draft.q);
    chosen.innerHTML = `<div>${['tags', 'jobs'].flatMap((k) => draft[k].map((v) => `<button data-drop="${k}" data-value="${esc(v)}">${esc(v)} ×</button>`)).join('')}</div><button data-clear>초기화</button>`;
    apply.disabled = !matches.length;
    apply.innerHTML = `<svg viewBox="0 0 24 24" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z"/></svg> ${matches.length}곡 ${draft.cat === ALL && !draft.favorites && !draft.tags.length && !draft.jobs.length && !draft.q ? '전체 ' : ''}재생`;
    renderList();
    if (top) list.scrollTop = 0;
    updatePage();
  }
  function clearAll() {
    draft = fresh(draft.cat);
    search.value = '';
    panel = '';
    draw();
  }
  filters.onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if ('favorites' in d && member) draft.favorites = !draft.favorites;
    if (d.cat) {
      draft = { ...fresh(d.cat), favorites: draft.favorites };
      panel = '';
      search.value = '';
    }
    if (d.panel) panel = panel === d.panel ? '' : d.panel;
    if (d.pick)
      draft[panel] = draft[panel].includes(d.pick)
        ? draft[panel].filter((v) => v !== d.pick)
        : draft[panel].concat(d.pick);
    if (d.drop) draft[d.drop] = draft[d.drop].filter((v) => v !== d.value);
    if ('done' in d) panel = '';
    if ('clear' in d) return clearAll();
    const y = $('.pick')?.scrollTop || 0;
    draw(!d.panel && !('done' in d));
    if (d.pick && $('.pick')) $('.pick').scrollTop = y;
  };
  search.oninput = () => {
    draft.q = search.value.trim();
    panel = '';
    draw();
  };
  search.onkeydown = (e) => {
    if (e.key === 'Enter' && !apply.disabled) apply.click();
  };
  function applyScope(chosen) {
    const found = getTracks(draft);
    if (!found.length) return;
    stopAutoplay();
    const old = current();
    const sameScope = tracks.length === found.length && tracks.every((t, i) => t === found[i]);
    active = structuredClone(draft);
    try {
      if (remember)
        localStorage.setItem(scopeKey, JSON.stringify({ cat: active.cat, tags: active.tags, jobs: active.jobs }));
    } catch {}
    vocalsButton.disabled = false;
    catalog = allSongs.filter((t) => match(t, active));
    tracks = found;
    queue = shuffleOn ? shuffle() : tracks;
    if (chosen && shuffleOn) queue = [chosen, ...queue.filter((t) => t !== chosen)];
    if (!sameScope || !chosen) backTracks.length = forwardTracks.length = 0;
    else if (old !== chosen) {
      rememberBack(old);
      forwardTracks.length = 0;
    }
    const i = chosen ? queue.indexOf(chosen) : 0;
    dialog.close();
    if (chosen && old === chosen) {
      index = i;
      renderModes();
      updateNow();
    } else select(i);
    if (audio.paused || audio.ended) void start();
  }
  apply.onclick = () => applyScope();
  function showSongs() {
    if (loading) return;
    if (failed) {
      void load();
      return;
    }
    if (!subscribed) invalidate();
    if (!reading) void refreshLikes();
    draft = structuredClone(active);
    delete draft.defaultOnly;
    search.value = draft.q;
    panel = '';
    if (!dialog.open) dialog.showModal();
    draw();
    list.querySelector('[aria-current]')?.focus({ preventScroll: true });
    list.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' });
    updatePage();
    void loadCovers();
  }

  function readSongs(result) {
    return (result.library || result.tracks)
      .filter(
        (t) =>
          /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(t.id) &&
          ['mp3', 'm4a', 'ogg'].includes(t.extension) &&
          typeof t.title === 'string',
      )
      .map((t) => ({
        id: t.id,
        lyricsVersion: t.lyricsVersion,
        coverVersion: t.coverVersion,
        cat: t.cat || 'default',
        jobs: t.classes || [],
        tags: t.tags || [],
        skip: !!t.skip,
        title: t.title,
        hasLyrics: t.hasLyrics === true,
        playCount: t.playCount,
        youtubeId: typeof t.youtubeId === 'string' && /^[A-Za-z0-9_-]{11}$/.test(t.youtubeId) ? t.youtubeId : null,
        url: config.url + '/storage/v1/object/public/kinojo-home-bgm/' + t.id + '.' + t.extension,
        instUrl:
          (t.instSlot === 1 || t.instSlot === 2) && typeof t.instVersion === 'string'
            ? config.url +
              '/storage/v1/object/public/kinojo-home-bgm/' +
              t.id +
              '.inst-' +
              t.instSlot +
              '?v=' +
              encodeURIComponent(t.instVersion)
            : null,
      }));
  }
  // Reuse objects referenced by the audio element, history and pending play/like requests.
  function reconcile(result) {
    const incoming = readSongs(result);
    const before = current();
    const previous = new Map(allSongs.map((t) => [t.id, t]));
    const same =
      incoming.length === allSongs.length &&
      incoming.every((t, i) => {
        const old = allSongs[i];
        return Object.keys(t).every(
          (k) =>
            k === 'playCount' ||
            (Array.isArray(t[k]) ? JSON.stringify(t[k]) === JSON.stringify(old[k]) : t[k] === old[k]),
        );
      });
    const oldLyrics = before?.lyricsVersion,
      hadLyrics = before?.hasLyrics;
    const oldPolicy = policyKey;
    readPolicy(result);
    allSongs = incoming.map((t) => {
      const old = previous.get(t.id);
      if (!old) return t;
      t.playCount = Math.max(old.playCount || 0, t.playCount || 0);
      return Object.assign(old, t);
    });
    if (preview && lyricsDialog.open) {
      const track = allSongs.find(t => t.id === preview.track.id);
      if (!track?.hasLyrics) lyricsDialog.close();
      else if (track.lyricsVersion !== preview.version) void readLyrics(track);
      else lyricsTitle.textContent = track.title;
    }
    renderPlayCount();
    if (!same && !reading) void refreshLikes();
    if (same && policyKey === oldPolicy) {
      if (lyricsState === 'error' && (lyricsDialog.open || !audio.paused)) void loadLyrics(before);
      return;
    }
    if (active.defaultOnly || !options.has(active.cat)) active = { ...fresh(primary), defaultOnly: true };
    if (dialog.open && !options.has(draft.cat)) {
      draft = fresh(primary);
      search.value = panel = '';
    }
    catalog = allSongs.filter((t) => match(t, active));
    tracks = vocalsOn ? catalog : catalog.filter((t) => t.instUrl);
    vocalsButton.disabled = vocalsOn && !catalog.length;
    const keep = (t) => tracks.includes(t);
    for (const history of [backTracks, forwardTracks]) {
      const retained = history.filter(keep);
      history.splice(0, history.length, ...retained);
    }
    const wasPlaying = !audio.paused && !audio.ended;
    if (shuffleOn) {
      const retained = queue.filter(keep);
      const added = shuffle().filter((t) => !retained.includes(t));
      queue = retained.concat(added);
    } else queue = tracks;
    if (before && keep(before)) {
      index = queue.indexOf(before);
      setTitle(before.title);
      lyricsTitle.textContent = before.title;
      videoButton.disabled = !before.youtubeId;
      videoButton.title = videoButton.disabled ? '등록된 영상이 없습니다' : 'YouTube 영상 재생';
      updateNow();
      renderModes();
      if (oldLyrics !== before.lyricsVersion || hadLyrics !== before.hasLyrics) {
        resetLyrics();
        renderLyricsDialog();
        if (lyricsDialog.open || audio.getAttribute('src')) void loadLyrics(before);
      }
    } else {
      select(0);
      if (current() && (wasPlaying || autoPending)) void start(!wasPlaying);
    }
    if (dialog.open) {
      const y = list.scrollTop,
        chips = $('.cats').scrollLeft,
        picks = $('.pick')?.scrollTop;
      draw(false);
      list.scrollTop = y;
      $('.cats').scrollLeft = chips;
      if ($('.pick')) $('.pick').scrollTop = picks || 0;
      updatePage();
    }
    void loadCovers();
  }

  let checking = false,
    pendingRefresh = false;
  async function refreshLibrary() {
    if (!config || loading || checking) {
      pendingRefresh = true;
      return;
    }
    if (suspended || navigator.onLine === false) return;
    if (failed) return void load();
    checking = true;
    try {
      const result = await playlist(client, config);
      reconcile(result);
      syncFailures = 0;
    } catch {
      // Retries are bounded and only follow an invalidation that failed.
      if (!suspended && syncFailures < 3) {
        clearTimeout(retryTimer);
        retryTimer = setTimeout(() => void refreshLibrary(), 2000 * 2 ** syncFailures++);
      }
    } finally {
      checking = false;
      flushRefresh();
    }
  }
  function flushRefresh() {
    if (!pendingRefresh) return;
    pendingRefresh = false;
    void refreshLibrary();
  }
  // Supabase Realtime, Phoenix JSON protocol v1. Messages only invalidate the
  // catalog. Always obtain actual tracks and visibility from the playlist API.
  const topic = 'realtime:kinojo:bgm:v1';
  let socket, reconnectTimer, heartbeatTimer, joinTimer, changeTimer, retryTimer;
  let subscribed = false,
    suspended = false,
    failures = 0,
    syncFailures = 0;
  let firstJoin,
    joinResolved = false;

  function invalidate() {
    clearTimeout(changeTimer);
    clearTimeout(retryTimer);
    syncFailures = 0;
    changeTimer = setTimeout(() => void refreshLibrary(), 400 + Math.random() * 300);
  }
  function disconnect() {
    clearTimeout(reconnectTimer);
    clearTimeout(joinTimer);
    clearInterval(heartbeatTimer);
    const old = socket;
    socket = null;
    subscribed = false;
    old?.close();
  }
  function connect() {
    if (socket || suspended || navigator.onLine === false || !config?.publishableKey || !window.WebSocket) return;
    clearTimeout(reconnectTimer);
    let ws;
    function recover() {
      if (socket !== ws) return;
      disconnect();
      const backoff = Math.min(60000, 1000 * 2 ** Math.min(6, failures++));
      reconnectTimer = setTimeout(connect, backoff + Math.random() * 1000);
    }
    try {
      const url = new URL('/realtime/v1/websocket', config.url);
      url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
      url.searchParams.set('apikey', config.publishableKey);
      url.searchParams.set('vsn', '1.0.0');
      socket = ws = new WebSocket(url);
    } catch {
      return;
    }
    let serial = 1,
      outstanding;
    const send = (message) => {
      if (socket !== ws) return;
      try {
        ws.send(JSON.stringify(message));
      } catch {
        recover();
      }
    };
    joinTimer = setTimeout(recover, 12000);
    ws.onclose = ws.onerror = recover;
    ws.onopen = () =>
      send({
        topic,
        event: 'phx_join',
        join_ref: '1',
        ref: '1',
        payload: {
          config: {
            private: true,
            broadcast: { self: false, ack: false },
            presence: { enabled: false },
            postgres_changes: [],
          },
        },
      });
    ws.onmessage = ({ data }) => {
      if (ws !== socket) return;
      let m;
      try {
        m = JSON.parse(data);
      } catch {
        return;
      }
      if (m?.topic === 'phoenix' && m.event === 'phx_reply' && m.ref === outstanding) {
        outstanding = undefined;
        return;
      }
      if (m?.topic !== topic) return;
      if (m.event === 'phx_error' || m.event === 'phx_close' || m.payload?.status === 'error') return recover();
      if (m.event === 'phx_reply' && m.ref === '1' && m.payload?.status === 'ok' && !subscribed) {
        subscribed = true;
        failures = 0;
        clearTimeout(joinTimer);
        // Heartbeats keep the socket alive. They never read the playlist.
        heartbeatTimer = setInterval(() => {
          if (outstanding) return recover();
          outstanding = String(++serial);
          send({ topic: 'phoenix', event: 'heartbeat', payload: {}, ref: outstanding });
        }, 25000);
        if (joinResolved) invalidate();
        else firstJoin?.();
      }
      if (subscribed && m.event === 'broadcast' && m.payload?.event === 'changed') invalidate();
    };
  }
  async function startSubscription() {
    if (joinResolved || !config.publishableKey || !window.WebSocket) return;
    // Join before reading to avoid missing a concurrent save. Slow/offline
    // connections must not block playback. A late join reconciles once.
    await new Promise((resolve) => {
      const timeout = setTimeout(done, 800);
      function done() {
        clearTimeout(timeout);
        firstJoin = undefined;
        joinResolved = true;
        resolve();
      }
      firstJoin = done;
      connect();
    });
  }
  window.addEventListener('storage', (event) => {
    if (!subscribed && event.key === 'kinojo-bgm-changed') invalidate();
  });
  window.addEventListener('offline', disconnect);
  window.addEventListener('online', connect);
  window.addEventListener('pagehide', () => {
    suspended = true;
    disconnect();
  });
  window.addEventListener('pageshow', (event) => {
    suspended = false;
    if (event.persisted) connect();
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !subscribed) connect();
  });

  async function playlist(client, config) {
    const key = 'kj:playlist:3:' + config.url;
    try {
      const cached = JSON.parse(sessionStorage.getItem(key) || 'null');
      const age = Date.now() - cached?.time;
      if (age >= 0 && age < 15000 && cached?.denied) throw new Error('playlist-denied');
    } catch (e) {
      if (e?.message === 'playlist-denied') throw e;
    }
    const response = await fetch(config.url + '/functions/v1/kinojo-home-bgm?action=playlist', {
      headers: client.headers(config),
      signal: AbortSignal.timeout(12000),
      cache: 'no-store',
    });
    if (response.status === 403) {
      try {
        sessionStorage.setItem(key, JSON.stringify({ time: Date.now(), denied: true }));
      } catch {}
      throw new Error('playlist-denied');
    }
    const result = await response.json();
    if (!response.ok || result.ok !== true || !Array.isArray(result.tracks)) throw new Error('playlist');
    try {
      sessionStorage.removeItem(key);
    } catch {}
    return result;
  }
  async function load() {
    if (loading) return;
    loading = true;
    play.disabled = true;
    title.textContent = '곡 목록 불러오는 중…';
    status.textContent = '';
    try {
      client = window.KinojoSupabaseClientCore;
      config = await client.ensureConfig();
      await startSubscription();
      const result = await playlist(client, config);
      allSongs = readSongs(result);
      configureLibrary(result);
      void refreshLikes();
      tracks = vocalsOn ? catalog : catalog.filter((t) => t.instUrl);
      failed = false;
      vocalsButton.disabled = catalog.length === 0;
      queue = shuffleOn ? shuffle() : tracks;
      backTracks.length = forwardTracks.length = 0;
      select(0);
      void loadCovers();
      if (autoPending && tracks.length) void start(true);
    } catch {
      failed = true;
      title.textContent = 'BGM 목록을 불러오지 못했습니다';
      play.disabled = false;
      button();
    } finally {
      loading = false;
      renderList();
      flushRefresh();
    }
  }
  like.addEventListener('click', () => { if (current()) void refreshLikes(current().id); });
  vocalsButton.addEventListener('click', () => {
    const track = current();
    const playing = !audio.paused && !audio.ended;
    const position = audio.ended ? 0 : audio.currentTime || resumePosition;
    stopAutoplay();
    if (vocalsOn && !catalog.some((t) => t.instUrl)) {
      status.textContent = '현재 목록에 반주가 없습니다.';
      return;
    }
    vocalsOn = !vocalsOn;
    vocalsButton.setAttribute('aria-pressed', String(vocalsOn));
    vocalsButton.title = vocalsOn ? '보컬 켜짐' : '보컬 꺼짐 · 반주만 재생';
    tracks = vocalsOn ? catalog : catalog.filter((t) => t.instUrl);
    queue = shuffleOn ? shuffle() : tracks;
    backTracks.length = forwardTracks.length = 0;
    const sameTrack = Boolean(track && queue.includes(track));
    select(sameTrack ? queue.indexOf(track) : 0, sameTrack ? position : 0, sameTrack);
    if (playing && current()) void start();
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && current()) void refreshLikes();
  });
  shuffleButton.addEventListener('click', () => {
    const track = current();
    shuffleOn = !shuffleOn;
    queue = shuffleOn ? [track, ...shuffle().filter((item) => item !== track)] : tracks;
    index = queue.indexOf(track);
    forwardTracks.length = 0;
    saveModes();
    renderModes();
  });
  repeatButton.addEventListener('click', () => {
    repeatMode = { off: 'all', all: 'one', one: 'off' }[repeatMode];
    saveModes();
    renderModes();
  });
  play.addEventListener('click', () => {
    if (failed) return void load();
    stopAutoplay();
    if (!audio.paused) {
      generation++;
      audio.pause();
    } else void start();
  });
  mute.addEventListener('click', () => {
    muted = !muted;
    saveVolume();
  });
  volume.addEventListener('input', () => {
    volumeLevel = volume.valueAsNumber;
    if (volumeLevel > 0) muted = false;
    saveVolume();
  });
  videoButton.addEventListener('click', () => {
    const track = current();
    if (!track?.youtubeId || videoDialog.open) return;
    stopAutoplay();
    generation++;
    audio.pause();
    status.textContent = '';

    videoHeading.textContent = track.title;
    videoLink.href = 'https://www.youtube.com/watch?v=' + track.youtubeId;
    videoDialog.showModal();

    const frame = document.createElement('iframe');
    frame.title = track.title + ' · YouTube';
    frame.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture';
    frame.allowFullscreen = true;
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    frame.src = 'https://www.youtube.com/embed/' + track.youtubeId + '?autoplay=1&rel=0';
    videoFrame.replaceChildren(frame);
  });
  videoDialog.addEventListener('close', () => {
    if (videoDialog.open) return;
    videoFrame.replaceChildren();
    videoButton.focus();
  });
  lyricsButton.addEventListener('click', () => {
    setCoverArtwork(lyricsArtwork, current()?.id);
    manualScrollUntil = 0;
    lyricsDialog.showModal();
    renderLyricsDialog();
    void loadCovers();
    void loadLyrics(current());
  });
  lyricsDialog.addEventListener('close', () => {
    if (lyricsDialog.open) return;
    modalCue = -1;
    modalRows = [];
    lyricsText.replaceChildren();
    if (preview) {
      const id = preview.track.id;
      preview.controller.abort();
      preview = null;
      lyricsDialog.removeAttribute('data-reading');
      const button = Array.from(list.querySelectorAll('[data-bgm-read]:enabled')).find(el => el.dataset.bgmRead === id);
      (button || search).focus({ preventScroll: true });
    } else lyricsButton.focus();
  });
  previous.addEventListener('click', () => {
    const keepPlaying = autoPending || (!audio.paused && !audio.ended);
    stopAutoplay();
    const target = backTracks.length ? queue.indexOf(backTracks.pop()) : index - 1;
    if (target < 0) return;
    forwardTracks.push(current());
    select(target);
    if (keepPlaying) void start();
  });
  next.addEventListener('click', () => {
    const continuePlaying = autoPending || (!audio.paused && !audio.ended);
    stopAutoplay();
    advance(continuePlaying);
  });
  let listOpener = listButton;
  for (const trigger of [listButton, title]) {
    trigger.addEventListener('click', () => {
      listOpener = trigger;
      showSongs();
    });
  }
  title.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    if (!event.repeat) title.click();
  });
  coverNav.querySelector('[data-bgm-cover-back]').addEventListener('click', () => browseCovers(-1));
  coverNav.querySelector('[data-bgm-cover-forward]').addEventListener('click', () => browseCovers(1));
  dialog.addEventListener('keydown', (event) => {
    if (event.target === search || !['ArrowUp', 'ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    const selector = event.target.matches('[data-bgm-read]') ? '[data-bgm-read]:enabled' : '[data-bgm-track]';
    const buttons = Array.from(list.querySelectorAll(selector));
    const from = buttons.indexOf(document.activeElement);
    const target = from < 0 ? 0 : from + (event.key === 'ArrowDown' ? 1 : -1);
    buttons[target]?.focus();
  });
  for (const modal of [dialog, lyricsDialog, videoDialog]) {
    modal.addEventListener('click', (event) => {
      if (event.target !== modal) return;
      const box = modal.getBoundingClientRect();
      if (
        event.clientX < box.left ||
        event.clientX > box.right ||
        event.clientY < box.top ||
        event.clientY > box.bottom
      )
        modal.close();
    });
  }
  dialog.addEventListener('close', () => {
    listOpener.focus({ preventScroll: true });
  });
  list.addEventListener('click', (event) => {
    const heart = event.target.closest('[data-heart]');
    if (heart) {
      void refreshLikes(heart.dataset.heart);
      return;
    }
    const read = event.target.closest('[data-bgm-read]');
    if (read) {
      const track = coverOrder.find(t => t.id === read.dataset.bgmRead);
      if (track?.hasLyrics) void readLyrics(track);
      return;
    }
    const id = event.target.closest('[data-bgm-track]')?.dataset.bgmTrack;
    const track = coverOrder.find((t) => t.id === id);
    if (track) applyScope(track);
  });
  seek.addEventListener('input', () => {
    if (!seek.disabled) {
      stopPlaySample();
      audio.currentTime = Number(seek.value);
    }
  });
  for (const name of ['playing', 'seeked']) audio.addEventListener(name, markPlaySample);
  for (const name of ['pause', 'waiting', 'ended']) audio.addEventListener(name, stopPlaySample);
  for (const name of ['seeking', 'emptied', 'error']) {
    audio.addEventListener(name, () => {
      playSample = undefined;
    });
  }
  audio.addEventListener('timeupdate', measurePlay);
  audio.addEventListener('loadedmetadata', () => {
    if (!resumePosition) return;
    const position = resumePosition;
    resumePosition = 0;
    if (position < audio.duration) audio.currentTime = position;
  });
  for (const name of ['timeupdate', 'durationchange', 'loadedmetadata', 'emptied'])
    audio.addEventListener(name, progress);
  for (const name of ['play', 'pause', 'ended']) audio.addEventListener(name, button);
  for (const name of ['playing', 'pause', 'seeking', 'seeked', 'durationchange', 'timeupdate'])
    audio.addEventListener(name, updateLyrics);
  audio.addEventListener('playing', () => {
    root.dataset.bgmFlow = 'on';
  });
  for (const name of ['waiting', 'pause', 'ended', 'emptied', 'error']) {
    audio.addEventListener(name, () => {
      delete root.dataset.bgmFlow;
    });
  }
  audio.addEventListener('ended', () => {
    resetPlayCount();
    if (repeatMode === 'one') {
      audio.currentTime = 0;
      void start();
    } else advance(true);
  });
  audio.addEventListener('error', () => {
    if (audio.getAttribute('src'))
      status.textContent = '음원을 불러오지 못했습니다. 재생 또는 다음 곡을 눌러 주세요.';
  });
  if (document.readyState === 'complete') void load();
  else window.addEventListener('load', load, { once: true });
})();

(() => {
  if (!document.querySelector('[data-home-bgm]')) return;
  // Keep the tooltip above controls and outside clipped button and drawer boxes.
  const root = document.querySelector('[data-home-bgm]');
  const tip = document.createElement('div');
  tip.id = 'playerTip';
  tip.setAttribute('role', 'tooltip');
  tip.hidden = true;
  const pop = typeof tip.showPopover === 'function';
  if (pop) tip.setAttribute('popover', 'manual');
  const labels = new WeakMap();
  let target = null,
    timer,
    raf,
    keyboard = false;
  const selector = 'button,[data-bgm-title],[data-bgm-play-count],[data-bgm-volume]';
  function capture(el) {
    if (!el.hasAttribute('title')) return;
    labels.set(el, el.title);
    el.removeAttribute('title');
  }
  function hide() {
    if (target && labels.has(target) && !target.hasAttribute('title')) target.title = labels.get(target);
    clearTimeout(timer);
    cancelAnimationFrame(raf);
    if (pop && tip.matches(':popover-open')) tip.hidePopover();
    tip.hidden = true;
    tip.remove();
    target = null;
  }
  function place() {
    const el = target;
    if (
      !el?.isConnected ||
      !el.getClientRects().length ||
      el.closest('[inert]') ||
      (root.querySelector('dialog[open]') && !el.closest('dialog[open]'))
    )
      return hide();
    if (el.hasAttribute('title')) capture(el);
    const label = labels.get(el) || el.getAttribute('aria-label');
    if (!label) return hide();
    if (tip.textContent !== label) tip.textContent = label;
    const r = el.getBoundingClientRect(),
      v = window.visualViewport;
    const left = (v?.offsetLeft || 0) + 8,
      top = (v?.offsetTop || 0) + 8;
    const right = left + (v?.width || innerWidth) - 16,
      bottom = top + (v?.height || innerHeight) - 16;
    if (r.bottom < top || r.top > bottom || r.right < left || r.left > right) return hide();
    const max = Math.min(310, right - left) + 'px';
    if (tip.style.maxWidth !== max) tip.style.maxWidth = max;
    const w = tip.offsetWidth,
      h = tip.offsetHeight;
    const x = Math.max(left, Math.min(right - w, r.left + (r.width - w) / 2));
    const above = r.top - 8 - h;
    const y = above >= top ? above : r.bottom + 8;
    tip.style.left = Math.round(x) + 'px';
    tip.style.top = Math.round(Math.min(bottom - h, Math.max(top, y))) + 'px';
    raf = requestAnimationFrame(place);
  }
  function display(el) {
    if (el === target) return;
    hide();
    if (el) capture(el);
    if (!el || (!labels.get(el) && !el.hasAttribute('aria-label'))) return;
    target = el;
    timer = setTimeout(
      () => {
        if (!el.isConnected) return hide();
        const owner = el.closest('dialog[open]') || document.body;
        owner.append(tip);
        tip.hidden = false;
        if (pop) tip.showPopover();
        place();
      },
      el.hasAttribute('data-bgm-track') ? 480 : 130,
    );
  }
  root.addEventListener(
    'pointerover',
    (e) => {
      if (e.pointerType === 'touch') return;
      keyboard = false;
      display(e.target.closest(selector));
    },
    true,
  );
  root.addEventListener(
    'pointerout',
    (e) => {
      if (target && !target.contains(e.relatedTarget)) hide();
    },
    true,
  );
  document.addEventListener(
    'pointerdown',
    () => {
      keyboard = false;
      hide();
    },
    true,
  );
  document.addEventListener(
    'keydown',
    (e) => {
      keyboard = e.key === 'Tab';
      hide();
    },
    true,
  );
  root.addEventListener('focusin', (e) => {
    if (keyboard) display(e.target.closest(selector));
  });
  root.addEventListener('focusout', hide);
  document.addEventListener('close', hide, true);
  document.addEventListener('scroll', hide, true);
  window.addEventListener('blur', hide);
  window.addEventListener('resize', hide);
  document.addEventListener('visibilitychange', hide);
})();
