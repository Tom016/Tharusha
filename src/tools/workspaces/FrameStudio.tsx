import { useEffect, useRef, useState } from 'react'
import DropZone from '../DropZone'
import { baseName, downloadBlob, formatBytes } from '../util'

const RATIOS = [
  { id: '4:5', w: 4, h: 5, label: '4:5 · Feed portrait' },
  { id: '1:1', w: 1, h: 1, label: '1:1 · Square' },
  { id: '9:16', w: 9, h: 16, label: '9:16 · Stories & Reels' },
  { id: '16:9', w: 16, h: 9, label: '16:9 · Landscape' },
] as const
type RatioId = (typeof RATIOS)[number]['id']
type Bg = 'blur' | 'solid'
type Fit = 'pad' | 'crop'

type Opts = { ratio: RatioId; bg: Bg; color: string; pad: number; fit: Fit; width: number }

function size(o: Opts) {
  const r = RATIOS.find((x) => x.id === o.ratio)!
  return { W: o.width, H: Math.round((o.width * r.h) / r.w) }
}

/** Draw the framed photo onto a canvas of the target size. */
function render(canvas: HTMLCanvasElement, img: ImageBitmap, o: Opts) {
  const { W, H } = size(o)
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  const cover = Math.max(W / img.width, H / img.height)
  if (o.fit === 'crop') {
    const w = img.width * cover
    const h = img.height * cover
    ctx.drawImage(img, (W - w) / 2, (H - h) / 2, w, h)
    return
  }
  if (o.bg === 'blur') {
    // Downscale-then-upscale blur: works in every browser (Safari lacks canvas ctx.filter).
    const w = img.width * cover * 1.1
    const h = img.height * cover * 1.1
    const small = document.createElement('canvas')
    small.width = Math.max(8, Math.round(W / 28))
    small.height = Math.max(8, Math.round(H / 28))
    const sctx = small.getContext('2d')!
    sctx.drawImage(img, ((W - w) / 2 / W) * small.width, ((H - h) / 2 / H) * small.height, (w / W) * small.width, (h / H) * small.height)
    const mid = document.createElement('canvas')
    mid.width = small.width * 4
    mid.height = small.height * 4
    const mctx = mid.getContext('2d')!
    mctx.imageSmoothingQuality = 'high'
    mctx.drawImage(small, 0, 0, mid.width, mid.height)
    ctx.drawImage(mid, 0, 0, W, H)
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)'
    ctx.fillRect(0, 0, W, H)
  } else {
    ctx.fillStyle = o.color
    ctx.fillRect(0, 0, W, H)
  }
  const m = (Math.min(W, H) * o.pad) / 100
  const contain = Math.min((W - 2 * m) / img.width, (H - 2 * m) / img.height)
  const w = img.width * contain
  const h = img.height * contain
  ctx.drawImage(img, (W - w) / 2, (H - h) / 2, w, h)
}

export default function FrameStudio() {
  const [file, setFile] = useState<File | null>(null)
  const [img, setImg] = useState<ImageBitmap | null>(null)
  const [opts, setOpts] = useState<Opts>({ ratio: '4:5', bg: 'blur', color: '#ffffff', pad: 4, fit: 'pad', width: 1080 })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const preview = useRef<HTMLCanvasElement>(null)
  const set = (p: Partial<Opts>) => setOpts((o) => ({ ...o, ...p }))

  const load = async ([f]: File[]) => {
    setError('')
    try {
      const bmp = await createImageBitmap(f, { imageOrientation: 'from-image' })
      img?.close()
      setImg(bmp)
      setFile(f)
    } catch {
      setError('Couldn’t open that image. Try a JPG, PNG or WebP.')
    }
  }

  useEffect(() => {
    if (img && preview.current) render(preview.current, img, { ...opts, width: 540 })
  }, [img, opts])

  const exportIt = async () => {
    if (!img || !file) return
    setBusy(true)
    const c = document.createElement('canvas')
    render(c, img, opts)
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.93))
    setBusy(false)
    if (blob) downloadBlob(blob, `${baseName(file.name)}-${opts.ratio.replace(':', 'x')}-${opts.width}.jpg`)
  }

  const { W, H } = size(opts)

  return (
    <div className="ws-body">
      {!img && <DropZone accept="image/jpeg,image/png,image/webp,image/avif" label="Drop a photo to frame" hint="JPG, PNG, WebP" onFiles={load} />}
      {error && <p className="err">{error}</p>}
      {img && file && (
        <div className="frame-layout">
          <div className="frame-preview">
            <canvas ref={preview} aria-label={`Preview, ${opts.ratio}`} />
          </div>
          <div className="frame-form">
            <div className="ctrl">
              <span className="ctrl-label">Aspect ratio</span>
              <div className="seg" role="radiogroup" aria-label="Aspect ratio">
                {RATIOS.map((r) => (
                  <button key={r.id} role="radio" aria-checked={opts.ratio === r.id} className={opts.ratio === r.id ? 'on' : ''} onClick={() => set({ ratio: r.id })} title={r.label}>
                    {r.id}
                  </button>
                ))}
              </div>
              <span className="small dim">{RATIOS.find((r) => r.id === opts.ratio)!.label}</span>
            </div>
            <div className="ctrl">
              <span className="ctrl-label">Fit</span>
              <div className="seg" role="radiogroup" aria-label="Fit">
                <button role="radio" aria-checked={opts.fit === 'pad'} className={opts.fit === 'pad' ? 'on' : ''} onClick={() => set({ fit: 'pad' })}>Whole photo + padding</button>
                <button role="radio" aria-checked={opts.fit === 'crop'} className={opts.fit === 'crop' ? 'on' : ''} onClick={() => set({ fit: 'crop' })}>Crop to fill</button>
              </div>
            </div>
            {opts.fit === 'pad' && (
              <>
                <div className="ctrl">
                  <span className="ctrl-label">Padding style</span>
                  <div className="seg" role="radiogroup" aria-label="Padding style">
                    <button role="radio" aria-checked={opts.bg === 'blur'} className={opts.bg === 'blur' ? 'on' : ''} onClick={() => set({ bg: 'blur' })}>Blurred photo</button>
                    <button role="radio" aria-checked={opts.bg === 'solid'} className={opts.bg === 'solid' ? 'on' : ''} onClick={() => set({ bg: 'solid' })}>Solid colour</button>
                  </div>
                </div>
                {opts.bg === 'solid' && (
                  <div className="ctrl">
                    <span className="ctrl-label">Colour</span>
                    <span className="swatches">
                      {['#ffffff', '#000000', '#0a0a0c', '#f4efe6'].map((c) => (
                        <button key={c} className={`swatch ${opts.color === c ? 'on' : ''}`} style={{ background: c }} onClick={() => set({ color: c })} aria-label={`Colour ${c}`} />
                      ))}
                      <input type="color" value={opts.color} onChange={(e) => set({ color: e.target.value })} aria-label="Custom colour" />
                    </span>
                  </div>
                )}
                <label className="ctrl">
                  <span className="ctrl-label">Border <b>{opts.pad}%</b></span>
                  <input type="range" min={0} max={15} step={1} value={opts.pad} onChange={(e) => set({ pad: Number(e.target.value) })} />
                </label>
              </>
            )}
            <div className="ctrl">
              <span className="ctrl-label">Export size</span>
              <div className="seg" role="radiogroup" aria-label="Export size">
                <button role="radio" aria-checked={opts.width === 1080} className={opts.width === 1080 ? 'on' : ''} onClick={() => set({ width: 1080 })}>Instagram 1080</button>
                <button role="radio" aria-checked={opts.width === 2160} className={opts.width === 2160 ? 'on' : ''} onClick={() => set({ width: 2160 })}>High-res 2160</button>
              </div>
              <span className="small dim mono">{W} × {H} px · JPG</span>
            </div>
            <div className="ws-actions row">
              <button className="btn btn-primary btn-sm" onClick={exportIt} disabled={busy}>{busy ? 'Rendering…' : 'Download framed photo'}</button>
              <button className="btn btn-ghost btn-sm" onClick={() => { img.close(); setImg(null); setFile(null) }}>New photo</button>
            </div>
            <p className="small dim">{file.name} · {formatBytes(file.size)} · {img.width} × {img.height}</p>
          </div>
        </div>
      )}
    </div>
  )
}
