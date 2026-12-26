// Shared by the desktop pages and the offline shell's same-origin views.
function installStarMotion(w) {
  const root = w.document.documentElement
  if (w.kjStarMotion) return
  w.kjStarMotion = true
  const reduced = w.matchMedia('(prefers-reduced-motion: reduce)')
  let x = 0, y = 0, goalX = 0, goalY = 0, frame = 0, last = 0

  function paint() {
    root.style.setProperty('--kj-star-x', x.toFixed(2) + 'px')
    root.style.setProperty('--kj-star-y', y.toFixed(2) + 'px')
  }
  function step(now) {
    const ease = 1 - Math.exp(-Math.max(0, now - last) / 135)
    last = now
    x += (goalX - x) * ease
    y += (goalY - y) * ease
    if (Math.abs(goalX - x) + Math.abs(goalY - y) < .05) {
      x = goalX
      y = goalY
      frame = 0
    } else frame = w.requestAnimationFrame(step)
    paint()
  }
  function aim(a, b) {
    goalX = a
    goalY = b
    if (!frame && (x !== a || y !== b)) {
      last = w.performance.now()
      frame = w.requestAnimationFrame(step)
    }
  }
  function reset() {
    if (reduced.matches || w.document.hidden) {
      w.cancelAnimationFrame(frame)
      frame = x = y = goalX = goalY = 0
      paint()
    } else aim(0, 0)
  }
  const axis = (v, size) => Math.max(-1, Math.min(1, 2 * v / Math.max(1, size) - 1))
  w.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || reduced.matches) return
    aim(30 * axis(e.clientX, w.innerWidth), 18 * axis(e.clientY, w.innerHeight))
  }, {capture:true, passive:true})
  root.addEventListener('pointerleave', reset)
  w.addEventListener('blur', reset)
  w.addEventListener('resize', reset)
  w.document.addEventListener('visibilitychange', reset)
  reduced.addEventListener('change', reset)
}
installStarMotion(window)
