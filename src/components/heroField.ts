// Canvas particle field: a drifting network mesh that folds into a camera
// aperture as the visitor scrolls. Only transforms a fixed set of points,
// so it stays cheap enough for 60fps on phones.

interface Pt {
  nx: number // network position (0..1 of field box)
  ny: number
  vx: number
  vy: number
  ax: number // aperture position (relative to centre, in R units)
  ay: number
  warm: boolean
  size: number
  phase: number
}

const TAU = Math.PI * 2
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

function aperturePoints(n: number): { x: number; y: number }[] {
  const pts: { x: number; y: number }[] = []
  const ring = Math.floor(n * 0.42)
  for (let i = 0; i < ring; i++) {
    const a = (i / ring) * TAU
    pts.push({ x: Math.cos(a), y: Math.sin(a) })
  }
  const blades = 6
  const per = Math.floor((n - ring) / blades)
  const inner = 0.38
  for (let k = 0; k < blades; k++) {
    const a0 = (k / blades) * TAU
    const a1 = ((k + 1) / blades) * TAU + 0.35
    const sx = Math.cos(a0)
    const sy = Math.sin(a0)
    const ex = Math.cos(a1) * inner
    const ey = Math.sin(a1) * inner
    for (let j = 0; j < per; j++) {
      const t = (j + 1) / (per + 1)
      pts.push({ x: sx + (ex - sx) * t, y: sy + (ey - sy) * t })
    }
  }
  while (pts.length < n) {
    const a = Math.random() * TAU
    pts.push({ x: Math.cos(a) * inner, y: Math.sin(a) * inner })
  }
  return pts
}

export function createHeroField(canvas: HTMLCanvasElement, opts: { reduced: boolean }) {
  const ctx = canvas.getContext('2d', { alpha: true })!
  let w = 0
  let h = 0
  let dpr = 1
  let pts: Pt[] = []
  let xs = new Float32Array(0)
  let ys = new Float32Array(0)
  let progress = 0
  let shown = 0
  let raf = 0
  let running = false
  const mouse = { x: -9999, y: -9999 }

  function build() {
    const n = w < 700 ? 70 : 130
    const ap = aperturePoints(n).sort(() => Math.random() - 0.5)
    pts = ap.map((a, i) => ({
      nx: Math.random(),
      ny: Math.random(),
      vx: (Math.random() - 0.5) * 0.00035,
      vy: (Math.random() - 0.5) * 0.00035,
      ax: a.x,
      ay: a.y,
      warm: i % 5 === 0,
      size: 1 + Math.random() * 1.4,
      phase: Math.random() * TAU,
    }))
    xs = new Float32Array(n)
    ys = new Float32Array(n)
  }

  function resize() {
    const r = canvas.getBoundingClientRect()
    dpr = Math.min(window.devicePixelRatio || 1, 2)
    w = r.width
    h = r.height
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    if (!pts.length || (w < 700) !== (pts.length === 70)) build()
  }

  function frame(time: number) {
    // Ease the displayed progress toward the scroll progress for buttery motion
    shown += (progress - shown) * 0.12
    const p = easeInOut(Math.min(1, Math.max(0, shown)))
    const mobile = w < 760
    const cx = mobile ? w * 0.5 : w * 0.7
    const cy = mobile ? h * 0.7 : h * 0.52
    const R = Math.min(w, h) * (mobile ? 0.3 : 0.32)
    const fieldX = mobile ? 0 : w * 0.38
    const fieldW = mobile ? w : w * 0.62
    const rot = p * 0.9 + time * 0.00004

    ctx.clearRect(0, 0, w, h)

    for (let i = 0; i < pts.length; i++) {
      const q = pts[i]
      if (!opts.reduced) {
        q.nx += q.vx
        q.ny += q.vy
        if (q.nx < 0 || q.nx > 1) q.vx *= -1
        if (q.ny < 0 || q.ny > 1) q.vy *= -1
      }
      let nx = fieldX + q.nx * fieldW
      let ny = q.ny * h
      const dx = nx - mouse.x
      const dy = ny - mouse.y
      const d2 = dx * dx + dy * dy
      if (d2 < 14400) {
        const f = (1 - Math.sqrt(d2) / 120) * 28
        const d = Math.sqrt(d2) || 1
        nx += (dx / d) * f
        ny += (dy / d) * f
      }
      const c = Math.cos(rot)
      const s = Math.sin(rot)
      const breathe = 1 + Math.sin(time * 0.0012 + q.phase) * 0.012
      const ax = cx + (q.ax * c - q.ay * s) * R * breathe
      const ay = cy + (q.ax * s + q.ay * c) * R * breathe
      xs[i] = nx + (ax - nx) * p
      ys[i] = ny + (ay - ny) * p
    }

    // Network links fade as the aperture forms
    const linkAlpha = 0.28 * (1 - p * 0.85)
    if (linkAlpha > 0.01) {
      const maxD = mobile ? 90 : 120
      const maxD2 = maxD * maxD
      ctx.lineWidth = 1
      for (let i = 0; i < pts.length; i++) {
        for (let j = i + 1; j < pts.length; j++) {
          const dx = xs[i] - xs[j]
          const dy = ys[i] - ys[j]
          const d2 = dx * dx + dy * dy
          if (d2 < maxD2) {
            const a = (1 - d2 / maxD2) * linkAlpha
            ctx.strokeStyle = `rgba(79,209,255,${a.toFixed(3)})`
            ctx.beginPath()
            ctx.moveTo(xs[i], ys[i])
            ctx.lineTo(xs[j], ys[j])
            ctx.stroke()
          }
        }
      }
    }

    // Aperture outline
    if (p > 0.02) {
      ctx.strokeStyle = `rgba(255,181,71,${(0.35 * p).toFixed(3)})`
      ctx.lineWidth = 1.2
      ctx.beginPath()
      ctx.arc(cx, cy, R * 1.08, 0, TAU)
      ctx.stroke()
      ctx.strokeStyle = `rgba(245,245,247,${(0.12 * p).toFixed(3)})`
      ctx.beginPath()
      ctx.arc(cx, cy, R * 1.22, 0, TAU)
      ctx.stroke()
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 0.5)
      g.addColorStop(0, `rgba(255,181,71,${(0.22 * p).toFixed(3)})`)
      g.addColorStop(1, 'rgba(255,181,71,0)')
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.arc(cx, cy, R * 0.5, 0, TAU)
      ctx.fill()
    }

    for (let i = 0; i < pts.length; i++) {
      const q = pts[i]
      const warm = q.warm || p > 0.6
      ctx.fillStyle = warm ? `rgba(255,181,71,${0.55 + 0.4 * p})` : 'rgba(150,226,255,0.85)'
      ctx.beginPath()
      ctx.arc(xs[i], ys[i], q.size, 0, TAU)
      ctx.fill()
    }

    if (running) raf = requestAnimationFrame(frame)
  }

  const onMove = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect()
    mouse.x = e.clientX - r.left
    mouse.y = e.clientY - r.top
  }
  const onLeave = () => {
    mouse.x = -9999
    mouse.y = -9999
  }

  const ro = new ResizeObserver(resize)
  ro.observe(canvas)
  resize()
  window.addEventListener('pointermove', onMove, { passive: true })
  document.addEventListener('pointerleave', onLeave)

  const start = () => {
    if (running) return
    running = true
    raf = requestAnimationFrame(frame)
  }
  const stop = () => {
    running = false
    cancelAnimationFrame(raf)
  }

  if (opts.reduced) frame(0)

  return {
    setProgress(v: number) {
      progress = v
      if (opts.reduced) {
        shown = v
        frame(0)
      }
    },
    start: () => (opts.reduced ? frame(0) : start()),
    stop,
    destroy() {
      stop()
      ro.disconnect()
      window.removeEventListener('pointermove', onMove)
      document.removeEventListener('pointerleave', onLeave)
    },
  }
}
