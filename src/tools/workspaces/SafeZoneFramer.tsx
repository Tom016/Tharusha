import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react'
import DropZone from '../DropZone'
import { ProExportButton } from '../pro/ProStatus'
import { baseName, downloadBlob, formatBytes } from '../util'

/** A band of the frame covered by app UI, in output pixels. */
type Zone = { x: number; y: number; w: number; h: number; label: string }
type Format = {
  id: string
  platform: string
  name: string
  W: number
  H: number
  zones: Zone[]
  /** Extra outline to show, e.g. the profile-grid crop. */
  guide?: { x: number; y: number; w: number; h: number; label: string }
  note: string
}

// Approximate UI overlays as of late 2026. Apps change their layouts, so these err on the safe side.
export const FORMATS: Format[] = [
  {
    id: 'ig-feed',
    platform: 'Instagram',
    name: 'Feed 4:5',
    W: 1080,
    H: 1350,
    zones: [],
    guide: { x: 33, y: 0, w: 1014, h: 1350, label: 'Profile grid crop 3:4' },
    note: 'Nothing overlays feed posts, but the profile grid shows a 3:4 centre crop, so keep faces and text inside the dashed frame.',
  },
  {
    id: 'ig-story',
    platform: 'Instagram',
    name: 'Story 9:16',
    W: 1080,
    H: 1920,
    zones: [
      { x: 0, y: 0, w: 1080, h: 250, label: 'Profile, progress bar & close' },
      { x: 0, y: 1580, w: 1080, h: 340, label: 'Reply bar & reactions' },
    ],
    note: 'Keep the top 250 px and bottom 340 px free of text, logos and faces.',
  },
  {
    id: 'tiktok',
    platform: 'TikTok',
    name: 'Video 9:16',
    W: 1080,
    H: 1920,
    zones: [
      { x: 0, y: 0, w: 1080, h: 160, label: 'Following · For You tabs' },
      { x: 0, y: 1440, w: 1080, h: 480, label: 'Caption, sound & nav bar' },
      { x: 940, y: 160, w: 140, h: 1280, label: 'Like · comment · share' },
      { x: 0, y: 160, w: 60, h: 1280, label: '' },
    ],
    note: 'The right-hand buttons and the caption block cover the most. Keep key content in the centre-left.',
  },
  {
    id: 'li-landscape',
    platform: 'LinkedIn',
    name: 'Post 1.91:1',
    W: 1200,
    H: 627,
    zones: [],
    guide: { x: 0, y: 0, w: 1200, h: 627, label: '' },
    note: 'Link and landscape images in the feed. Small text gets hard to read on phones; keep it large and central.',
  },
  {
    id: 'li-portrait',
    platform: 'LinkedIn',
    name: 'Portrait 4:5',
    W: 1080,
    H: 1350,
    zones: [],
    guide: { x: 0, y: 0, w: 1080, h: 1080, label: 'Desktop may trim to 1:1' },
    note: 'Takes the most room in the mobile feed. Some desktop layouts trim the bottom, so keep the subject in the top square.',
  },
]

type Crop = { fx: number; fy: number; zoom: number }
const CENTER: Crop = { fx: 0.5, fy: 0.5, zoom: 1 }

/** Source rectangle for a cover-crop of the image into W×H around a focal point. */
export function cropRect(iw: number, ih: number, W: number, H: number, c: Crop) {
  const s = Math.max(W / iw, H / ih) * c.zoom
  const sw = W / s
  const sh = H / s
  const sx = Math.min(Math.max(c.fx * iw - sw / 2, 0), iw - sw)
  const sy = Math.min(Math.max(c.fy * ih - sh / 2, 0), ih - sh)
  return { sx, sy, sw, sh, s }
}

function draw(canvas: HTMLCanvasElement, img: ImageBitmap, f: Format, c: Crop, scale: number, overlay: { zones: boolean; grid: boolean }) {
  const W = Math.round(f.W * scale)
  const H = Math.round(f.H * scale)
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  const { sx, sy, sw, sh } = cropRect(img.width, img.height, f.W, f.H, c)
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, W, H)
  if (overlay.grid) {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'
    ctx.lineWidth = Math.max(1, scale * 2)
    ctx.beginPath()
    for (const t of [1 / 3, 2 / 3]) {
      ctx.moveTo(W * t, 0)
      ctx.lineTo(W * t, H)
      ctx.moveTo(0, H * t)
      ctx.lineTo(W, H * t)
    }
    ctx.stroke()
  }
  if (!overlay.zones) return
  const fs = Math.max(10, Math.round(26 * scale))
  ctx.font = `600 ${fs}px 'Inter', system-ui, sans-serif`
  ctx.textBaseline = 'middle'
  for (const z of f.zones) {
    ctx.fillStyle = 'rgba(255, 70, 70, 0.32)'
    ctx.fillRect(z.x * scale, z.y * scale, z.w * scale, z.h * scale)
    if (z.label && z.w * scale > fs * 4) {
      ctx.fillStyle = 'rgba(255,255,255,0.92)'
      ctx.textAlign = 'center'
      const vertical = z.h > z.w * 2
      if (vertical) {
        ctx.save()
        ctx.translate((z.x + z.w / 2) * scale, (z.y + z.h / 2) * scale)
        ctx.rotate(Math.PI / 2)
        ctx.fillText(z.label, 0, 0)
        ctx.restore()
      } else ctx.fillText(z.label, (z.x + z.w / 2) * scale, (z.y + z.h / 2) * scale)
    }
  }
  if (f.guide && f.guide.label) {
    const g = f.guide
    ctx.setLineDash([fs * 0.6, fs * 0.4])
    ctx.strokeStyle = 'rgba(79, 209, 255, 0.95)'
    ctx.lineWidth = Math.max(1.5, scale * 4)
    ctx.strokeRect(g.x * scale, g.y * scale, g.w * scale, g.h * scale)
    ctx.setLineDash([])
    ctx.fillStyle = 'rgba(10,10,12,0.7)'
    const tw = ctx.measureText(g.label).width + fs
    ctx.fillRect(g.x * scale + fs * 0.4, g.y * scale + fs * 0.4, tw, fs * 1.6)
    ctx.fillStyle = '#bfeeff'
    ctx.textAlign = 'left'
    ctx.fillText(g.label, g.x * scale + fs * 0.9, g.y * scale + fs * 1.2)
  }
  // Safe area outline: the frame minus every zone band.
  if (f.zones.length) {
    const top = Math.max(0, ...f.zones.filter((z) => z.y === 0 && z.w === f.W).map((z) => z.h))
    const bottom = Math.max(0, ...f.zones.filter((z) => z.y + z.h === f.H && z.w === f.W).map((z) => z.h))
    const left = Math.max(0, ...f.zones.filter((z) => z.x === 0 && z.w < f.W).map((z) => z.w))
    const right = Math.max(0, ...f.zones.filter((z) => z.x + z.w === f.W && z.w < f.W).map((z) => z.w))
    ctx.setLineDash([fs * 0.6, fs * 0.4])
    ctx.strokeStyle = 'rgba(143, 240, 196, 0.95)'
    ctx.lineWidth = Math.max(1.5, scale * 4)
    ctx.strokeRect(left * scale, top * scale, (f.W - left - right) * scale, (f.H - top - bottom) * scale)
    ctx.setLineDash([])
  }
}

const toPng = (c: HTMLCanvasElement) => new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Encoding failed'))), 'image/png'))
const fileFor = (name: string, f: Format) => `${baseName(name)}-${f.id}-${f.W}x${f.H}.png`

export default function SafeZoneFramer() {
  const [file, setFile] = useState<File | null>(null)
  const [img, setImg] = useState<ImageBitmap | null>(null)
  const [sel, setSel] = useState(FORMATS[0].id)
  const [crops, setCrops] = useState<Record<string, Crop>>({})
  const [zones, setZones] = useState(true)
  const [grid, setGrid] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState('')
  const preview = useRef<HTMLCanvasElement>(null)
  const thumbs = useRef<Record<string, HTMLCanvasElement | null>>({})
  const drag = useRef<{ x: number; y: number; c: Crop } | null>(null)

  const fmt = FORMATS.find((f) => f.id === sel)!
  const crop = crops[sel] ?? CENTER
  const setCrop = (p: Partial<Crop>) => setCrops((cs) => ({ ...cs, [sel]: { ...(cs[sel] ?? CENTER), ...p } }))

  const load = async ([f]: File[]) => {
    setError('')
    try {
      const bmp = await createImageBitmap(f, { imageOrientation: 'from-image' })
      img?.close()
      setImg(bmp)
      setFile(f)
      setCrops({})
    } catch {
      setError('Couldn’t open that image. Try a JPG, PNG or WebP.')
    }
  }

  useEffect(() => {
    if (!img || !preview.current) return
    draw(preview.current, img, fmt, crop, Math.min(1, 640 / fmt.H, 720 / fmt.W) * (window.devicePixelRatio > 1 ? 1.5 : 1), { zones, grid })
  }, [img, fmt, crop, zones, grid])

  useEffect(() => {
    if (!img) return
    for (const f of FORMATS) {
      const c = thumbs.current[f.id]
      if (c) draw(c, img, f, crops[f.id] ?? CENTER, 150 / f.H, { zones: false, grid: false })
    }
  }, [img, crops])

  const onDown = (e: RPointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { x: e.clientX, y: e.clientY, c: crop }
  }
  const onMove = (e: RPointerEvent<HTMLCanvasElement>) => {
    const d = drag.current
    if (!d || !img) return
    const rect = e.currentTarget.getBoundingClientRect()
    const { s } = cropRect(img.width, img.height, fmt.W, fmt.H, d.c)
    const perCss = fmt.W / rect.width / s // source pixels per CSS pixel
    const { sx, sy, sw, sh } = cropRect(img.width, img.height, fmt.W, fmt.H, d.c)
    // Start from the clamped centre so dragging never feels stuck at an edge.
    const cx = (sx + sw / 2 - (e.clientX - d.x) * perCss) / img.width
    const cy = (sy + sh / 2 - (e.clientY - d.y) * perCss) / img.height
    setCrop({ fx: Math.min(1, Math.max(0, cx)), fy: Math.min(1, Math.max(0, cy)) })
  }
  const onUp = () => {
    drag.current = null
  }
  const onKey = (e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 0.05 : 0.01
    const m: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }
    const v = m[e.key]
    if (!v) return
    e.preventDefault()
    setCrop({ fx: Math.min(1, Math.max(0, crop.fx + v[0])), fy: Math.min(1, Math.max(0, crop.fy + v[1])) })
  }

  const render = (f: Format) => {
    const c = document.createElement('canvas')
    draw(c, img!, f, crops[f.id] ?? CENTER, 1, { zones: false, grid: false })
    return c
  }

  const downloadOne = async () => {
    if (!img || !file) return
    setBusy('one')
    try {
      downloadBlob(await toPng(render(fmt)), fileFor(file.name, fmt))
    } finally {
      setBusy(null)
    }
  }

  const downloadZip = async () => {
    if (!img || !file) return
    setBusy('zip')
    try {
      const { default: JSZip } = await import('jszip')
      const zip = new JSZip()
      for (const f of FORMATS) zip.file(fileFor(file.name, f), await toPng(render(f)))
      downloadBlob(await zip.generateAsync({ type: 'blob', compression: 'STORE' }), `${baseName(file.name)}-social-pack.zip`)
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="ws-body">
      {!img && <DropZone accept="image/jpeg,image/png,image/webp,image/avif" label="Drop a photo to check every crop" hint="JPG, PNG, WebP" onFiles={load} />}
      {error && <p className="err">{error}</p>}
      {img && file && (
        <>
          <div className="sz-strip" role="radiogroup" aria-label="Format">
            {FORMATS.map((f) => (
              <button key={f.id} role="radio" aria-checked={sel === f.id} className={`sz-thumb ${sel === f.id ? 'on' : ''}`} onClick={() => setSel(f.id)}>
                <canvas ref={(el) => { thumbs.current[f.id] = el }} aria-hidden="true" />
                <span className="sz-thumb-p">{f.platform}</span>
                <span className="sz-thumb-n">{f.name}</span>
              </button>
            ))}
          </div>
          <div className="frame-layout">
            <div className="frame-preview">
              <canvas
                ref={preview}
                className="sz-canvas"
                tabIndex={0}
                aria-label={`${fmt.platform} ${fmt.name} preview. Drag or use arrow keys to move the crop.`}
                onPointerDown={onDown}
                onPointerMove={onMove}
                onPointerUp={onUp}
                onPointerCancel={onUp}
                onKeyDown={onKey}
              />
              <p className="small dim">Drag the photo to reposition · arrow keys nudge</p>
            </div>
            <div className="frame-form">
              <div className="ctrl">
                <span className="ctrl-label">{fmt.platform} · {fmt.name} <b>{fmt.W} × {fmt.H}</b></span>
                <p className="small dim">{fmt.note}</p>
              </div>
              <label className="ctrl">
                <span className="ctrl-label">Zoom <b>{Math.round(crop.zoom * 100)}%</b></span>
                <input type="range" min={1} max={3} step={0.01} value={crop.zoom} onChange={(e) => setCrop({ zoom: Number(e.target.value) })} />
              </label>
              <div className="checks">
                <label className="check">
                  <input type="checkbox" checked={zones} onChange={(e) => setZones(e.target.checked)} />
                  Show UI safe-zones
                </label>
                <label className="check">
                  <input type="checkbox" checked={grid} onChange={(e) => setGrid(e.target.checked)} />
                  Rule of thirds
                </label>
              </div>
              <div className="sz-legend small">
                <span><i className="sz-key red" /> covered by app UI</span>
                <span><i className="sz-key green" /> safe area</span>
                <span><i className="sz-key cyan" /> crop guide</span>
              </div>
              <div className="ws-actions row">
                <button className="btn btn-primary btn-sm" onClick={downloadOne} disabled={busy !== null}>
                  {busy === 'one' ? 'Rendering…' : `Download ${fmt.name} PNG`}
                </button>
                <button className="btn btn-ghost btn-sm" onClick={() => setCrop(CENTER)}>Re-centre</button>
              </div>
              <div className="sz-pro">
                <p className="small">
                  <b className="amber-text">PRO pack:</b> all {FORMATS.length} formats with your crop for each, as one .zip of full-size PNGs.
                </p>
                <ProExportButton label={`${FORMATS.length}-format social pack (.zip)`} onExport={downloadZip} disabled={busy !== null}>
                  {busy === 'zip' ? 'Packing…' : `Download all ${FORMATS.length} as .zip`}
                </ProExportButton>
              </div>
              <button className="link-btn small" onClick={() => { img.close(); setImg(null); setFile(null) }}>Use a different photo</button>
              <p className="small dim">{file.name} · {formatBytes(file.size)} · {img.width} × {img.height}. Exports never include the overlays.</p>
              {Math.min(img.width / fmt.W, img.height / fmt.H) * (1 / crop.zoom) < 1 && (
                <p className="small amber-text">This crop is upscaled from fewer pixels than {fmt.W} × {fmt.H}; it may look soft.</p>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
