import QRCode from 'qrcode'
import { formatDate, formatRange, paintFor, THEMES, tzCity, VIRAL, type Invite, type Paint } from './model'

/** 5 × 7 in at 300 dpi. */
const W = 1500
const H = 2100

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((res, rej) => {
    const img = new Image()
    img.onload = () => res(img)
    img.onerror = rej
    img.src = src
  })
}

function paintBg(ctx: CanvasRenderingContext2D, p: Paint) {
  ctx.fillStyle = p.base
  ctx.fillRect(0, 0, W, H)
  const lin = ctx.createLinearGradient(0, 0, W * 0.6, H)
  lin.addColorStop(0, p.stops[0])
  lin.addColorStop(0.55, p.stops[1])
  lin.addColorStop(1, p.stops[2])
  ctx.fillStyle = lin
  ctx.fillRect(0, 0, W, H)
  const glow = (x: number, y: number, c: string) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, W * 0.85)
    g.addColorStop(0, c)
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, W, H)
  }
  glow(W * 0.18, H * 0.12, p.glows[0])
  glow(W * 0.86, H * 0.88, p.glows[1])
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function wrap(ctx: CanvasRenderingContext2D, text: string, max: number, maxLines: number) {
  const words = text.split(/\s+/)
  const lines: string[] = []
  let cur = ''
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w
    if (ctx.measureText(next).width <= max || !cur) cur = next
    else {
      lines.push(cur)
      cur = w
    }
  }
  if (cur) lines.push(cur)
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines)
    let last = kept[maxLines - 1]
    while (last && ctx.measureText(`${last}…`).width > max) last = last.slice(0, -1)
    kept[maxLines - 1] = `${last.trimEnd()}…`
    return kept
  }
  return lines
}

/** A printable 5 × 7 invitation card with a QR code that opens the guest view. */
export async function renderPrintCard(inv: Invite, qrLink: string): Promise<Blob> {
  await document.fonts?.ready
  const t = THEMES[inv.theme]
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!

  const paint = paintFor(inv)
  if (paint) paintBg(ctx, paint)
  else {
    const img = await loadImage(inv.photo)
    const s = Math.max(W / img.naturalWidth, H / img.naturalHeight)
    const w = img.naturalWidth * s
    const h = img.naturalHeight * s
    ctx.drawImage(img, (W - w) / 2, (H - h) / 2, w, h)
    const scrim = ctx.createLinearGradient(0, 0, 0, H)
    scrim.addColorStop(0, t.light ? 'rgba(246,242,234,0.55)' : 'rgba(4,4,8,0.5)')
    scrim.addColorStop(1, t.light ? 'rgba(246,242,234,0.88)' : 'rgba(4,4,8,0.84)')
    ctx.fillStyle = scrim
    ctx.fillRect(0, 0, W, H)
  }

  // Glass card
  const cx = 110
  const cy = 110
  const cw = W - 220
  const ch = H - 220
  roundRect(ctx, cx, cy, cw, ch, 70)
  ctx.fillStyle = t.light ? 'rgba(255,255,255,0.62)' : t.card.replace(/[\d.]+\)$/, (a) => `${Math.min(0.5, Number(a.slice(0, -1)) + 0.08)})`)
  ctx.fill()
  ctx.lineWidth = 3
  ctx.strokeStyle = t.cardLine
  ctx.stroke()

  const mid = W / 2
  const maxW = cw - 180
  const display = t.serif ? "italic 500 {s}px 'Iowan Old Style', Palatino, Georgia, serif" : "700 {s}px 'Inter Tight', Inter, system-ui, sans-serif"
  const body = (weight: number, s: number) => `${weight} ${s}px Inter, system-ui, sans-serif`
  const mono = (s: number) => `400 ${s}px 'JetBrains Mono', ui-monospace, Menlo, monospace`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'

  let y = cy + 150
  ctx.fillStyle = t.accent
  ctx.font = mono(34)
  ;(ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '8px'
  ctx.fillText('YOU’RE INVITED', mid, y)
  ;(ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '0px'

  // Title: shrink until it fits in three lines.
  let size = 128
  let lines: string[] = []
  for (; size >= 76; size -= 6) {
    ctx.font = display.replace('{s}', String(size))
    lines = wrap(ctx, inv.title, maxW, 3)
    if (lines.length < 3 || !lines[2].endsWith('…')) break
  }
  ctx.fillStyle = t.text
  y += 40
  for (const l of lines) {
    y += size * 1.04
    ctx.fillText(l, mid, y)
  }

  ctx.fillStyle = t.muted
  if (inv.host) {
    y += 76
    ctx.font = body(400, 44)
    ctx.fillText(`Hosted by ${inv.host}`, mid, y)
  }

  y += 64
  ctx.strokeStyle = t.cardLine
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(cx + 140, y)
  ctx.lineTo(cx + cw - 140, y)
  ctx.stroke()

  y += 86
  ctx.fillStyle = t.text
  ctx.font = body(600, 52)
  ctx.fillText(formatDate(inv.start, inv.tz), mid, y)
  y += 64
  ctx.fillStyle = t.muted
  ctx.font = mono(44)
  ctx.fillText(`${formatRange(inv)}  ·  ${tzCity(inv.tz)} time`, mid, y)

  if (inv.venue || inv.address) {
    if (inv.venue) {
      y += 90
      ctx.fillStyle = t.text
      ctx.font = body(600, 46)
      ctx.fillText(wrap(ctx, inv.venue, maxW, 1)[0], mid, y)
    }
    if (inv.address) {
      ctx.fillStyle = t.muted
      ctx.font = body(400, 36)
      for (const l of wrap(ctx, inv.address, maxW, 2)) {
        y += inv.venue ? 52 : 90
        ctx.fillText(l, mid, y)
      }
    }
  }
  if (inv.dress) {
    y += 70
    ctx.fillStyle = t.text
    ctx.font = body(600, 38)
    ctx.fillText(`Dress code · ${inv.dress}`, mid, y)
  }

  // QR: as large as the remaining space allows.
  const footY = cy + ch - 70
  const top = y + 60
  const box = Math.max(300, Math.min(500, footY - 120 - top))
  const qx = mid - box / 2
  roundRect(ctx, qx, top, box, box, 36)
  ctx.fillStyle = '#ffffff'
  ctx.fill()
  const qr = document.createElement('canvas')
  await QRCode.toCanvas(qr, qrLink, {
    width: box - 48,
    margin: 0,
    errorCorrectionLevel: qrLink.length > 1100 ? 'L' : 'M',
    color: { dark: '#0a0a0c', light: '#ffffff' },
  })
  ctx.drawImage(qr, qx + 24, top + 24, box - 48, box - 48)

  ctx.fillStyle = t.muted
  ctx.font = body(500, 32)
  ctx.fillText('Scan for directions, calendar & RSVP', mid, top + box + 56)

  ctx.font = body(400, 24)
  ctx.globalAlpha = 0.8
  ctx.fillText(VIRAL.lead, mid, footY)
  ctx.globalAlpha = 1

  return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('PNG export failed'))), 'image/png'))
}
