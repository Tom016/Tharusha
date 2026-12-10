import { useEffect, useRef, useState } from 'react'
import DropZone from '../DropZone'
import { ProExportButton } from '../pro/ProStatus'
import { baseName, downloadBlob } from '../util'

type Backdrop = 'transparent' | 'white' | 'studio' | 'color'
type Opts = { backdrop: Backdrop; color: string; shadow: boolean; shadowStrength: number }

/** Composite the cutout onto the chosen backdrop at the requested scale. */
function compose(target: HTMLCanvasElement, cutout: HTMLCanvasElement, o: Opts, scale = 1) {
  const W = Math.round(cutout.width * scale)
  const H = Math.round(cutout.height * scale)
  target.width = W
  target.height = H
  const ctx = target.getContext('2d')!
  ctx.clearRect(0, 0, W, H)
  if (o.backdrop === 'white') {
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, W, H)
  } else if (o.backdrop === 'studio') {
    const g = ctx.createRadialGradient(W / 2, H * 0.42, 0, W / 2, H * 0.5, Math.max(W, H) * 0.75)
    g.addColorStop(0, '#34363c')
    g.addColorStop(1, '#0b0b0d')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, W, H)
  } else if (o.backdrop === 'color') {
    ctx.fillStyle = o.color
    ctx.fillRect(0, 0, W, H)
  }
  if (o.shadow) {
    ctx.save()
    const s = Math.min(W, H)
    ctx.shadowColor = `rgba(0,0,0,${0.18 + o.shadowStrength * 0.4})`
    ctx.shadowBlur = s * (0.02 + o.shadowStrength * 0.05)
    ctx.shadowOffsetY = s * (0.01 + o.shadowStrength * 0.025)
    ctx.drawImage(cutout, 0, 0, W, H)
    ctx.restore()
  } else {
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(cutout, 0, 0, W, H)
  }
}

export default function BackgroundRemover() {
  const [file, setFile] = useState<File | null>(null)
  const [status, setStatus] = useState<{ pct: number; label: string } | null>(null)
  const [error, setError] = useState('')
  const [cutout, setCutout] = useState<HTMLCanvasElement | null>(null)
  const [o, setO] = useState<Opts>({ backdrop: 'studio', color: '#f4efe6', shadow: true, shadowStrength: 0.5 })
  const [compare, setCompare] = useState(false)
  const [origUrl, setOrigUrl] = useState('')
  const preview = useRef<HTMLCanvasElement>(null)
  const set = (p: Partial<Opts>) => setO((x) => ({ ...x, ...p }))

  useEffect(() => () => { if (origUrl) URL.revokeObjectURL(origUrl) }, [origUrl])
  // Warm up the engine code (not the model) as soon as the tool opens.
  useEffect(() => {
    import('./bgEngine').catch(() => {})
  }, [])

  const run = async ([f]: File[]) => {
    setFile(f)
    setCutout(null)
    setError('')
    setOrigUrl(URL.createObjectURL(f))
    setStatus({ pct: 0, label: 'Loading AI engine…' })
    try {
      // Normalise orientation/size first; very large photos are capped at 4096 px to keep memory sane.
      const bmp = await createImageBitmap(f, { imageOrientation: 'from-image' })
      const s = Math.min(1, 4096 / Math.max(bmp.width, bmp.height))
      const src = document.createElement('canvas')
      src.width = Math.round(bmp.width * s)
      src.height = Math.round(bmp.height * s)
      src.getContext('2d')!.drawImage(bmp, 0, 0, src.width, src.height)
      bmp.close()
      const srcBlob = await new Promise<Blob>((r) => src.toBlob((b) => r(b!), 'image/png'))

      const { segment } = await import('./bgEngine')
      const mask = await segment(srcBlob, (pct, label) => setStatus({ pct, label }))

      const ctx = src.getContext('2d')!
      const img = ctx.getImageData(0, 0, src.width, src.height)
      const channels = mask.data.length / (mask.width * mask.height)
      for (let i = 0, j = 3; i < mask.width * mask.height; i++, j += 4) img.data[j] = mask.data[i * channels]
      ctx.putImageData(img, 0, 0)
      setCutout(src)
      setStatus(null)
    } catch (e) {
      console.error(e)
      setStatus(null)
      setError('The AI model couldn’t load or run in this browser. Check your connection (the model downloads once, ~115 MB) or try Chrome/Edge on a computer.')
    }
  }

  useEffect(() => {
    if (!cutout || !preview.current) return
    compose(preview.current, cutout, o, Math.min(1, 1000 / Math.max(cutout.width, cutout.height)))
  }, [cutout, o])

  const exportPng = async () => {
    if (!cutout || !file) return
    const c = document.createElement('canvas')
    compose(c, cutout, o, 1)
    const blob = await new Promise<Blob>((r) => c.toBlob((b) => r(b!), 'image/png'))
    downloadBlob(blob, `${baseName(file.name)}-${o.backdrop === 'transparent' ? 'cutout' : o.backdrop}.png`)
  }

  const BACKDROPS: [Backdrop, string][] = [['transparent', 'Transparent'], ['white', 'Pure white'], ['studio', 'Dark studio'], ['color', 'Colour']]

  return (
    <div className="ws-body">
      {!file && (
        <>
          <DropZone accept="image/jpeg,image/png,image/webp,image/avif" label="Drop a product or portrait photo" hint="JPG, PNG, WebP" onFiles={run} />
          <p className="ws-note">Runs fully on your device. The first cutout downloads an AI model (about 115 MB, then cached). Fastest in Chrome or Edge with WebGPU.</p>
        </>
      )}
      {status && (
        <div className="bg-progress" role="status">
          <span>{status.label}</span>
          <div className="meter"><span className="good" style={{ width: `${Math.max(4, status.pct)}%` }} /></div>
        </div>
      )}
      {error && (
        <div className="ws-actions">
          <p className="err">{error}</p>
          <button className="btn btn-ghost btn-sm" onClick={() => { setFile(null); setError('') }}>Try another photo</button>
        </div>
      )}
      {cutout && file && (
        <div className="frame-layout">
          <div className="frame-preview">
            <div className={`bg-stage ${o.backdrop === 'transparent' ? 'checker' : ''}`}>
              {compare ? <img src={origUrl} alt="Original" /> : <canvas ref={preview} aria-label="Cutout preview" />}
            </div>
            <button className="link-btn" onMouseDown={() => setCompare(true)} onMouseUp={() => setCompare(false)} onMouseLeave={() => setCompare(false)} onTouchStart={() => setCompare(true)} onTouchEnd={() => setCompare(false)}>
              Hold to compare with original
            </button>
          </div>
          <div className="frame-form">
            <div className="ctrl">
              <span className="ctrl-label">Backdrop</span>
              <div className="seg" role="radiogroup" aria-label="Backdrop">
                {BACKDROPS.map(([id, l]) => (
                  <button key={id} role="radio" aria-checked={o.backdrop === id} className={o.backdrop === id ? 'on' : ''} onClick={() => set({ backdrop: id })}>{l}</button>
                ))}
              </div>
              {o.backdrop === 'color' && <input type="color" className="bg-color" value={o.color} onChange={(e) => set({ color: e.target.value })} aria-label="Backdrop colour" />}
            </div>
            <label className="check"><input type="checkbox" checked={o.shadow} onChange={(e) => set({ shadow: e.target.checked })} /> Soft drop shadow</label>
            {o.shadow && (
              <label className="ctrl">
                <span className="ctrl-label">Shadow strength <b>{Math.round(o.shadowStrength * 100)}%</b></span>
                <input type="range" min={0} max={1} step={0.05} value={o.shadowStrength} onChange={(e) => set({ shadowStrength: Number(e.target.value) })} />
              </label>
            )}
            <div className="ws-actions row">
              <ProExportButton label="full-resolution PNG" onExport={exportPng}>Download full-res PNG</ProExportButton>
              <button className="btn btn-ghost btn-sm" onClick={() => { setFile(null); setCutout(null) }}>New photo</button>
            </div>
            <p className="small dim mono">{cutout.width} × {cutout.height} px · PNG{o.backdrop === 'transparent' ? ' with transparency' : ''}</p>
          </div>
        </div>
      )}
    </div>
  )
}
