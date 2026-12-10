import { useEffect, useRef, useState } from 'react'
import DropZone from '../DropZone'
import { ProExportButton } from '../pro/ProStatus'
import { baseName, downloadBlob, formatBytes } from '../util'

type Pos = 'tl' | 'tr' | 'bl' | 'br' | 'c'
type Fmt = 'image/webp' | 'image/jpeg'
type Opts = {
  mode: 'text' | 'logo'
  text: string
  color: 'light' | 'dark'
  pos: Pos
  opacity: number
  scale: number // watermark width as % of photo width
  margin: number // % of the short side
  format: Fmt
  quality: number
  maxEdge: number
}

const POS: { id: Pos; label: string }[] = [
  { id: 'tl', label: '↖' },
  { id: 'tr', label: '↗' },
  { id: 'c', label: '•' },
  { id: 'bl', label: '↙' },
  { id: 'br', label: '↘' },
]

async function renderOne(file: File, o: Opts, logo: ImageBitmap | null, maxEdge = o.maxEdge) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const s = Math.min(1, maxEdge > 0 ? maxEdge / Math.max(bmp.width, bmp.height) : 1)
  const W = Math.round(bmp.width * s)
  const H = Math.round(bmp.height * s)
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const ctx = c.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(bmp, 0, 0, W, H)
  bmp.close()

  const m = (Math.min(W, H) * o.margin) / 100
  const targetW = (W * o.scale) / 100
  ctx.globalAlpha = o.opacity
  let w = 0
  let h = 0
  let draw: (x: number, y: number) => void = () => {}
  if (o.mode === 'logo' && logo) {
    w = targetW
    h = (logo.height / logo.width) * w
    draw = (x, y) => ctx.drawImage(logo, x, y, w, h)
  } else if (o.text.trim()) {
    const t = o.text.trim()
    ctx.font = `600 100px 'Inter Tight', 'Inter', system-ui, sans-serif`
    const size = (100 * targetW) / Math.max(1, ctx.measureText(t).width)
    ctx.font = `600 ${size}px 'Inter Tight', 'Inter', system-ui, sans-serif`
    w = ctx.measureText(t).width
    h = size
    ctx.textBaseline = 'top'
    draw = (x, y) => {
      ctx.shadowColor = o.color === 'light' ? 'rgba(0,0,0,0.45)' : 'rgba(255,255,255,0.35)'
      ctx.shadowBlur = size * 0.12
      ctx.fillStyle = o.color === 'light' ? '#ffffff' : '#0a0a0c'
      ctx.fillText(t, x, y - size * 0.1)
    }
  }
  if (w && h) {
    const x = o.pos === 'tl' || o.pos === 'bl' ? m : o.pos === 'c' ? (W - w) / 2 : W - w - m
    const y = o.pos === 'tl' || o.pos === 'tr' ? m : o.pos === 'c' ? (H - h) / 2 : H - h - m
    draw(x, y)
  }
  ctx.globalAlpha = 1
  return c
}

const toBlob = (c: HTMLCanvasElement, fmt: Fmt, q: number) =>
  new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Encoding failed'))), fmt, q))

export default function BatchWatermark() {
  const [files, setFiles] = useState<File[]>([])
  const [sel, setSel] = useState(0)
  const [logo, setLogo] = useState<ImageBitmap | null>(null)
  const [o, setO] = useState<Opts>({ mode: 'text', text: '© Tharusha Fernando', color: 'light', pos: 'br', opacity: 0.7, scale: 22, margin: 3, format: 'image/webp', quality: 0.82, maxEdge: 2048 })
  const [progress, setProgress] = useState<number | null>(null)
  const [error, setError] = useState('')
  const preview = useRef<HTMLCanvasElement>(null)
  const set = (p: Partial<Opts>) => setO((x) => ({ ...x, ...p }))

  useEffect(() => {
    const f = files[sel]
    if (!f) return
    let live = true
    renderOne(f, o, logo, 1200)
      .then((c) => {
        if (!live || !preview.current) return
        preview.current.width = c.width
        preview.current.height = c.height
        preview.current.getContext('2d')!.drawImage(c, 0, 0)
      })
      .catch(() => live && setError(`Couldn’t open ${f.name}.`))
    return () => {
      live = false
    }
  }, [files, sel, o, logo])

  const ext = o.format === 'image/webp' ? 'webp' : 'jpg'
  const total = files.reduce((s, f) => s + f.size, 0)

  const exportZip = async () => {
    setError('')
    const { default: JSZip } = await import('jszip')
    const zip = new JSZip()
    const used = new Set<string>()
    setProgress(0)
    try {
      for (const [i, f] of files.entries()) {
        const c = await renderOne(f, o, logo)
        const blob = await toBlob(c, o.format, o.quality)
        let name = `${baseName(f.name)}.${ext}`
        for (let n = 2; used.has(name); n++) name = `${baseName(f.name)}-${n}.${ext}`
        used.add(name)
        zip.file(name, blob)
        setProgress(i + 1)
      }
      const out = await zip.generateAsync({ type: 'blob', compression: 'STORE' })
      downloadBlob(out, `watermarked-${files.length}-photos.zip`)
    } finally {
      setProgress(null)
    }
  }

  return (
    <div className="ws-body">
      <DropZone accept="image/jpeg,image/png,image/webp,image/avif" multiple label="Drop the whole shoot" hint="JPG, PNG, WebP · as many as you like" onFiles={(fs) => setFiles((cur) => [...cur, ...fs])} />
      {error && <p className="err">{error}</p>}

      {files.length > 0 && (
        <div className="frame-layout">
          <div className="frame-preview">
            <canvas ref={preview} aria-label="Watermark preview" />
            <div className="thumbs" role="listbox" aria-label="Photos">
              {files.slice(0, 40).map((f, i) => (
                <button key={`${f.name}-${i}`} role="option" aria-selected={i === sel} className={i === sel ? 'on' : ''} onClick={() => setSel(i)} title={f.name}>
                  {i + 1}
                </button>
              ))}
              {files.length > 40 && <span className="small dim">+{files.length - 40}</span>}
            </div>
          </div>
          <div className="frame-form">
            <div className="ctrl">
              <span className="ctrl-label">Watermark</span>
              <div className="seg" role="radiogroup" aria-label="Watermark type">
                <button role="radio" aria-checked={o.mode === 'text'} className={o.mode === 'text' ? 'on' : ''} onClick={() => set({ mode: 'text' })}>Text</button>
                <button role="radio" aria-checked={o.mode === 'logo'} className={o.mode === 'logo' ? 'on' : ''} onClick={() => set({ mode: 'logo' })}>Logo (PNG)</button>
              </div>
            </div>
            {o.mode === 'text' ? (
              <>
                <label className="ctrl">
                  <span className="ctrl-label">Text</span>
                  <input className="input" value={o.text} onChange={(e) => set({ text: e.target.value })} maxLength={60} />
                </label>
                <div className="seg" role="radiogroup" aria-label="Text colour">
                  <button role="radio" aria-checked={o.color === 'light'} className={o.color === 'light' ? 'on' : ''} onClick={() => set({ color: 'light' })}>White</button>
                  <button role="radio" aria-checked={o.color === 'dark'} className={o.color === 'dark' ? 'on' : ''} onClick={() => set({ color: 'dark' })}>Black</button>
                </div>
              </>
            ) : (
              <label className="ctrl">
                <span className="ctrl-label">Logo file {logo ? '✓' : ''}</span>
                <input
                  className="input"
                  type="file"
                  accept="image/png,image/svg+xml,image/webp"
                  onChange={async (e) => {
                    const f = e.target.files?.[0]
                    if (!f) return
                    try {
                      setLogo(await createImageBitmap(f))
                    } catch {
                      setError('Couldn’t read that logo. Use a PNG with transparency.')
                    }
                  }}
                />
              </label>
            )}
            <div className="ctrl">
              <span className="ctrl-label">Position</span>
              <div className="seg" role="radiogroup" aria-label="Position">
                {POS.map((p) => (
                  <button key={p.id} role="radio" aria-checked={o.pos === p.id} className={o.pos === p.id ? 'on' : ''} onClick={() => set({ pos: p.id })} aria-label={p.id}>
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
            <label className="ctrl">
              <span className="ctrl-label">Opacity <b>{Math.round(o.opacity * 100)}%</b></span>
              <input type="range" min={0.1} max={1} step={0.05} value={o.opacity} onChange={(e) => set({ opacity: Number(e.target.value) })} />
            </label>
            <label className="ctrl">
              <span className="ctrl-label">Size <b>{o.scale}% of width</b></span>
              <input type="range" min={5} max={60} value={o.scale} onChange={(e) => set({ scale: Number(e.target.value) })} />
            </label>
            <label className="ctrl">
              <span className="ctrl-label">Edge margin <b>{o.margin}%</b></span>
              <input type="range" min={0} max={10} step={0.5} value={o.margin} onChange={(e) => set({ margin: Number(e.target.value) })} />
            </label>
            <div className="ctrl">
              <span className="ctrl-label">Output</span>
              <div className="seg" role="radiogroup" aria-label="Output format">
                <button role="radio" aria-checked={o.format === 'image/webp'} className={o.format === 'image/webp' ? 'on' : ''} onClick={() => set({ format: 'image/webp' })}>WebP</button>
                <button role="radio" aria-checked={o.format === 'image/jpeg'} className={o.format === 'image/jpeg' ? 'on' : ''} onClick={() => set({ format: 'image/jpeg' })}>JPG</button>
              </div>
            </div>
            <label className="ctrl">
              <span className="ctrl-label">Quality <b>{Math.round(o.quality * 100)}%</b></span>
              <input type="range" min={0.4} max={1} step={0.01} value={o.quality} onChange={(e) => set({ quality: Number(e.target.value) })} />
            </label>
            <label className="ctrl">
              <span className="ctrl-label">Longest edge</span>
              <select className="input mono" value={o.maxEdge} onChange={(e) => set({ maxEdge: Number(e.target.value) })}>
                <option value={1600}>1600 px · web gallery</option>
                <option value={2048}>2048 px · social</option>
                <option value={3000}>3000 px · client delivery</option>
                <option value={0}>Original size</option>
              </select>
            </label>
            <div className="ws-actions row">
              <ProExportButton label={`ZIP of ${files.length} photos`} onExport={exportZip} disabled={progress !== null}>
                {progress !== null ? `Processing ${progress}/${files.length}…` : `Download ${files.length} as .zip`}
              </ProExportButton>
              <button className="btn btn-ghost btn-sm" onClick={() => { setFiles([]); setSel(0) }}>Clear</button>
            </div>
            <p className="small dim">{files.length} photos · {formatBytes(total)} · output .{ext}</p>
          </div>
        </div>
      )}
    </div>
  )
}
