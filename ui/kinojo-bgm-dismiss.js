// Only the web shell loads this module. Reuse the player's own slide and ARIA state.
const bound = new WeakSet();

function outsideToggle(event) {
  const player = document.querySelector('[data-home-bgm].bgm-expanded');
  if (!player || event.composedPath().includes(player) || player.querySelector('dialog[open]')) return;
  return player.querySelector('[data-bgm-more][aria-expanded="true"]');
}

function bind(surface) {
  if (bound.has(surface)) return;
  bound.add(surface);
  const capture = { capture: true, passive: true };
  let tap;
  // WebKit can omit click when a finger taps non-interactive page space.
  surface.addEventListener('pointerdown', event => {
    tap = event.isTrusted && event.pointerType === 'touch' && event.isPrimary && outsideToggle(event)
      ? { id: event.pointerId, x: event.clientX, y: event.clientY } : null;
  }, capture);
  surface.addEventListener('pointercancel', () => { tap = null; }, capture);
  surface.addEventListener('pointerup', event => {
    const start = tap;
    tap = null;
    if (start && start.id === event.pointerId && event.isTrusted &&
        Math.hypot(event.clientX - start.x, event.clientY - start.y) <= 10) {
      outsideToggle(event)?.click();
    }
  }, capture);
  surface.addEventListener('click', event => {
    if (event.isTrusted) outsideToggle(event)?.click();
  }, capture);
}

if (window === window.top) {
  bind(document);
  // The persistent shell replaces the frame document on navigation.
  function bindFrame(frame) {
    if (frame?.matches?.('iframe.kinojo-bgm-page') && frame.contentDocument) {
      bind(frame.contentDocument);
    }
  }
  document.addEventListener('load', event => bindFrame(event.target), true);
  bindFrame(document.querySelector('iframe.kinojo-bgm-page'));
}
