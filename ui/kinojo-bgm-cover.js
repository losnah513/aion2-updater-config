// Keep the artwork node owned by the player so track and image updates stay live.
const player = document.querySelector('[data-home-bgm]');
const artwork = player?.querySelector('.bgm-summary .kinojo-bgm-cover-art');
const lyrics = player?.querySelector('[data-bgm-full-lyrics]');
const dialog = player?.querySelector('[data-bgm-lyrics-dialog]');

if (artwork && lyrics && dialog) {
  const cover = document.createElement('button');
  cover.type = 'button';
  cover.className = 'bgm-cover-lyrics';
  cover.setAttribute('aria-label', '현재 곡 전체 가사');
  cover.setAttribute('aria-haspopup', 'dialog');
  cover.title = '전체 가사 보기';
  artwork.replaceWith(cover);
  cover.append(artwork);

  const syncAvailability = () => { cover.disabled = lyrics.disabled; };
  syncAvailability();
  new MutationObserver(syncAvailability).observe(lyrics, { attributes: true, attributeFilter: ['disabled'] });

  cover.addEventListener('click', () => {
    if (lyrics.disabled || dialog.open) return;
    lyrics.click();
    if (dialog.open) {
      dialog.addEventListener('close', () => {
        if (!dialog.open) cover.focus({ preventScroll: true });
      }, { once: true });
    }
  });
}
