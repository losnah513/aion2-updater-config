import './kinojo-web-bgm.js?v=2026122703';
import './kinojo-bgm-cover.js?v=2026122501';
import './kinojo-bgm-dismiss.js?v=2026122501';
// Web-only transport. The drawer's seek control owns playback and play accounting.
const root = document.querySelector('.kinojo-home-bgm[data-home-bgm]');
if (root?.querySelector('.bgm-rail') && root.querySelector('[data-bgm-time]')) {
  const seek = root.querySelector('[data-bgm-seek]');
  const time = root.querySelector('[data-bgm-time]');
  const rail = root.querySelector('.bgm-rail');
  const meter = document.createElement('div');
  meter.className = 'bgm-meter';
  time.before(meter);
  meter.append(time);
  const fill = document.createElement('div');
  fill.className = 'bgm-sky';
  fill.setAttribute('aria-hidden', 'true');
  const label = document.createElement('span');
  for (let i = 0; i < 19; i++) {
    const star = document.createElement('i');
    star.style.top = (6 + Math.random()*82) + '%';
    star.style.animationDuration = (8 + Math.random()*19) + 's,' + (1.1 + Math.random()*3) + 's';
    star.style.animationDelay = (-Math.random()*26) + 's,' + (-Math.random()*4) + 's';
    fill.append(star);
  }
  fill.append(label);
  const slider = seek.cloneNode(false);
  slider.removeAttribute('data-bgm-seek');
  meter.append(fill, slider);
  rail.remove();
  root.classList.add('bgm-meter-ready');
  function sync() {
    if (slider.disabled !== seek.disabled) slider.disabled = seek.disabled;
    if (slider.max !== seek.max) slider.max = seek.max;
    slider.value = seek.value;
    if (label.textContent === time.textContent) return;
    label.textContent = time.textContent;
    slider.setAttribute('aria-valuetext', time.textContent);
  }
  sync();
  seek.addEventListener('kj-meter-progress', sync);
  slider.addEventListener('input', () => {
    seek.value = slider.value;
    seek.dispatchEvent(new Event('input', { bubbles:true }));
  });

  const volume = root.querySelector('[data-bgm-volume]');
  const tip = document.createElement('span');
  tip.className = 'bgm-level';
  tip.setAttribute('aria-hidden', 'true');
  tip.hidden = true;
  root.append(tip);
  let timer, dragging = false;
  function hide() {
    clearTimeout(timer);
    tip.classList.remove('is-fading');
    tip.hidden = true;
    dragging = false;
  }
  function show() {
    if (volume.disabled) return;
    clearTimeout(timer);
    const bar = volume.getBoundingClientRect();
    const box = root.getBoundingClientRect();
    const x = bar.left - box.left + 7 + (bar.width - 14)*volume.valueAsNumber/100;
    tip.textContent = volume.value + '%';
    tip.style.left = Math.max(30, Math.min(box.width - 30, x)) + 'px';
    tip.style.top = (bar.top - box.top - 5) + 'px';
    tip.classList.remove('is-fading');
    tip.hidden = false;
    if (!dragging) timer = setTimeout(() => {
      tip.classList.add('is-fading');
      timer = setTimeout(hide, 160);
    }, 1500);
  }
  volume.addEventListener('pointerdown', event => {
    volume.setPointerCapture(event.pointerId);
    dragging = true;
    show();
  });
  volume.addEventListener('input', show);
  volume.addEventListener('lostpointercapture', () => {
    if (dragging) { dragging = false; show(); }
  });
  volume.addEventListener('pointercancel', hide);
  window.addEventListener('resize', hide);
  root.querySelector('.bgm-clip').addEventListener('scroll', hide);
  new MutationObserver(hide).observe(root.querySelector('[data-bgm-more]'), {attributes:true,attributeFilter:['aria-expanded']});
}
