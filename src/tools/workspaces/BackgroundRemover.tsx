import { useEffect, useRef, useState } from 'react'
import DropZone from '../DropZone'
import { ProExportButton } from '../pro/ProStatus'
import { baseName, downloadBlob, formatBytes } from '../util'

type Backdrop = 'transparent' | 'white' | 'studio' | 'color'
type Opts = { backdrop: Backdrop; color: string; shadow: boolean; shadowStrength: number }

// Memory guardrails. A 48 MP photo is ~190 MB of raw pixels per canvas, so nothing big is ever kept around.
export const LIMITS = {
  inferenceEdge: 1280, // the AI only ever sees ≤1280 px
  exportEdge: 4096, // HD export cap (~67 MB of pixels, released right after the PNG is encoded)
  maxUploadBytes: 15 * 1024 * 1024, // larger JPEGs are re-compressed in the browser first
  compressEdge: 4096,
}

const canvasOf = (w: number, h: number) => {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}
/** Give the GPU-backed canvas memory back right away instead of waiting for GC. */
const release = (...cs: (HTMLCanvasElement | null | undefined)[]) => cs.forEach((c) => c && ((c.width = 0), (c.height = 0)))
const toBlob = (c: HTMLCanvasElement, type: string, q?: number) => new Promise<Blob>((r, j) => c.toBlob((b) => (b ? r(b) : j(new Error('encode'))), type, q))

/** Decode + downscale in one go. The full-size bitmap is closed immediately. */
async function decodeScaled(src: Blob, maxEdge: number) {
  const bmp = await createImageBitmap(src, { imageOrientation: 'from-image' })
  const s = Math.min(1, maxEdge / Math.max(bmp.width, bmp.height))
  const c = canvasOf(Math.max(1, Math.round(bmp.width * s)), Math.max(1, Math.round(bmp.height * s)))
  const ctx = c.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(bmp, 0, 0, c.width, c.height)
  const natural = { width: bmp.width, height: bmp.height }
  bmp.close()
  return { canvas: c, natural }
}

/** Upscale the low-res mask to the target size with a slight feather so edges don't look jagged. */
function featheredMask(mask: HTMLCanvasElement, w: number, h: number) {
  const out = canvasOf(w, h)
  const ctx = out.getContext('2d')!
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  const feather = Math.max(0.6, (w / mask.width) * 0.6)
  if ('filter' in ctx) ctx.filter = `blur(${feather.toFixed(2)}px)`
  ctx.drawImage(mask, 0, 0, w, h)
  if ('filter' in ctx) ctx.filter = 'none'
  return out
}

function compose(target: HTMLCanvasElement, cutout: HTMLCanvasElement, o: Opts) {
  const W = cutout.width
  const H = cutout.height
  target.width = W
  target.height = H
  const ctx = target.getContext('2d')!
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
    const s = Math.min(W, H)
    ctx.save()
    ctx.shadowColor = `rgba(0,0,0,${0.18 + o.shadowStrength * 0.4})`
    ctx.shadowBlur = s * (0.02 + o.shadowStrength * 0.05)
    ctx.shadowOffsetY = s * (0.01 + o.shadowStrength * 0.025)
    ctx.drawImage(cutout, 0, 0)
    ctx.restore()
  } else ctx.drawImage(cutout, 0, 0)
}

/** Photo × mask → transparent cutout, without reading HD pixels back into JS. */
function applyMask(photo: HTMLCanvasElement, mask: HTMLCanvasElement) {
  const m = featheredMask(mask, photo.width, photo.height)
  const ctx = photo.getContext('2d')!
  ctx.globalCompositeOperation = 'destination-in'
  ctx.drawImage(m, 0, 0)
  ctx.globalCompositeOperation = 'source-over'
  release(m)
  return photo
}

type Job = { name: string; source: Blob; natural: { width: number; height: number }; mask: HTMLCanvasElement; preview: HTMLCanvasElement; note?: string }
type Step = { n: 1 | 2 | 3; pct?: number; detail?: string }
const STEPS = ['Caching AI model', 'Optimizing image size for your device', 'Removing background'] as const

function GuideBanner() {
  return (
    <section className="bg-guide" aria-labelledby="bg-guide-title">
      <h3 id="bg-guide-title">How it works &amp; best results</h3>
      <div className="bg-guide-grid">
        <div>
          <h4><span className="dot cyan" aria-hidden="true" />100% on-device AI</h4>
          <p>
            The cutout runs in your browser’s memory. Your photos are never uploaded to a server. The first run downloads the
            AI model (about 224 MB) and caches it, so it can take a minute or more on a slow connection; after that it starts
            in seconds.
          </p>
        </div>
        <div>
          <h4><span className="dot amber" aria-hidden="true" />Smart auto-sizing</h4>
          <p>
            Large photos (24 MP+ camera files, or anything over 15 MB) are handled for you: the AI works on a 1280 px copy
            (long edge), which keeps the browser responsive and greatly lowers the risk of running out of memory on laptops and
            phones. The HD download is rebuilt from your photo at up to 4096 px, with the cutout edge smoothly upscaled.
          </p>
        </div>
      </div>
      <div className="bg-guide-tips">
        <h4>3 quick tips for clean cutouts</h4>
        <ol>
          <li>Use photos with clear contrast between the subject and the background.</li>
          <li>
            Need exact dimensions? Resize big camera JPEGs with the free <a href="#image-optimizer">Image Optimizer</a> first
            (browsers can’t open RAW files like .CR2 or .NEF, so export a JPEG from your camera app).
          </li>
          <li>On a phone, keep only one heavy tab open when processing several high-res shots.</li>
        </ol>
      </div>
    </section>
  )
}

function StepList({ step }: { step: Step }) {
  return (
    <div className="bg-progress" role="status" aria-live="polite">
      <ol className="bg-steps">
        {STEPS.map((label, i) => {
          const n = i + 1
          const state = n < step.n ? 'done' : n === step.n ? 'active' : 'todo'
          return (
            <li key={label} className={`is-${state}`}>
              <span className="bg-step-n">{state === 'done' ? '✓' : `${n}/3`}</span>
              <span>{label}{state === 'active' ? '…' : ''}</span>
              {state === 'active' && step.detail && <span className="bg-step-detail">{step.detail}</span>}
            </li>
          )
        })}
      </ol>
      {step.pct !== undefined && <div className="meter"><span className="good" style={{ width: `${Math.max(4, step.pct)}%` }} /></div>}
    </div>
  )
}

export default function BackgroundRemover() {
  const [job, setJob] = useState<Job | null>(null)
  const [status, setStatus] = useState<Step | null>(null)
  const [resized, setResized] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [o, setO] = useState<Opts>({ backdrop: 'studio', color: '#f4efe6', shadow: true, shadowStrength: 0.5 })
  const [compare, setCompare] = useState(false)
  const [origUrl, setOrigUrl] = useState('')
  const preview = useRef<HTMLCanvasElement>(null)
  const jobRef = useRef<Job | null>(null)
  const set = (p: Partial<Opts>) => setO((x) => ({ ...x, ...p }))

  // Revoke the old preview URL whenever it changes and when the tool closes.
  useEffect(() => () => { if (origUrl) URL.revokeObjectURL(origUrl) }, [origUrl])
  // Free canvases from the previous job, and on close.
  useEffect(() => {
    const prev = jobRef.current
    jobRef.current = job
    if (prev && prev !== job) release(prev.mask, prev.preview)
  }, [job])
  useEffect(() => () => { const j = jobRef.current; if (j) release(j.mask, j.preview) }, [])
  // Warm up the engine code (not the model) when the tool opens.
  useEffect(() => { import('./bgEngine').catch(() => {}) }, [])

  const run = async ([f]: File[]) => {
    setJob(null)
    setError('')
    setNotice('')
    setResized('')
    let work: HTMLCanvasElement | null = null
    try {
      if (f.size > LIMITS.maxUploadBytes && !/^image\/(jpeg|jpg|webp|png|avif)$/.test(f.type))
        throw new Error(`Files over 15 MB must be JPG, PNG or WebP (this one is ${formatBytes(f.size)}).`)

      // 1/3 Load (or download + cache) the model before any big pixels are in memory.
      setStatus({ n: 1, detail: 'Loading the engine' })
      const { loadModel, segment } = await import('./bgEngine')
      let downloading = false
      await loadModel((pct) => {
        downloading = true
        setStatus({ n: 1, pct, detail: `Fetching the model (about 224 MB on first run, cached after) · ${Math.round(pct)}%` })
      })
      if (!downloading) setStatus({ n: 1, detail: 'Already cached' })

      // 2/3 15 MB guardrail (re-compress big files, ≤4096 px, q0.9), then a ≤1280 px copy for the AI.
      setStatus({ n: 2 })
      let source: Blob = f
      let note = ''
      let original: { width: number; height: number } | null = null
      if (f.size > LIMITS.maxUploadBytes) {
        const big = await decodeScaled(f, LIMITS.compressEdge)
        original = big.natural
        source = await toBlob(big.canvas, 'image/jpeg', 0.9)
        release(big.canvas)
        note = `Large photo (${formatBytes(f.size)}) was compressed to ${formatBytes(source.size)} in your browser before processing.`
        setNotice(note)
      }
      setOrigUrl(URL.createObjectURL(source))
      const small = await decodeScaled(source, LIMITS.inferenceEdge)
      original = original ?? small.natural
      work = small.canvas
      if (work.width < original.width || work.height < original.height)
        setResized(`Auto-optimized from ${original.width}×${original.height} to ${work.width}×${work.height} for smooth on-device processing`)
      const workBlob = await toBlob(work, 'image/png')

      // 3/3 Cutout.
      setStatus({ n: 3, detail: 'Runs on your CPU, so larger photos take a little longer' })
      const { alpha, width, height } = await segment(workBlob)

      // Low-res mask as an alpha-only canvas (kept for the HD export).
      const mask = canvasOf(width, height)
      const mctx = mask.getContext('2d')!
      const md = mctx.createImageData(width, height)
      for (let i = 0, j = 3; i < alpha.length; i++, j += 4) md.data[j] = alpha[i]
      mctx.putImageData(md, 0, 0)

      // Preview cutout at working size.
      const previewCut = applyMask(work, mask)
      work = null
      setJob({ name: f.name, source, natural: small.natural, mask, preview: previewCut, note })
      setStatus(null)
    } catch (e) {
      console.error(e)
      release(work)
      setStatus(null)
      setResized('')
      const msg = (e as Error)?.message || ''
      setError(
        msg.startsWith('Files over')
          ? msg
          : 'The AI model couldn’t load or run in this browser. Check your connection (the model downloads once, about 224 MB) and try again.',
      )
    }
  }

  useEffect(() => {
    if (job && preview.current) compose(preview.current, job.preview, o)
  }, [job, o])

  const exportPng = async () => {
    if (!job) return
    // Build the HD cutout only now, then release every big canvas as soon as the PNG exists.
    const { canvas: photo } = await decodeScaled(job.source, LIMITS.exportEdge)
    const cut = applyMask(photo, job.mask)
    const out = canvasOf(cut.width, cut.height)
    compose(out, cut, o)
    release(cut)
    const blob = await toBlob(out, 'image/png')
    release(out)
    downloadBlob(blob, `${baseName(job.name)}-${o.backdrop === 'transparent' ? 'cutout' : o.backdrop}.png`)
  }

  const reset = () => {
    setJob(null)
    setOrigUrl('')
    setNotice('')
    setResized('')
  }

  const BACKDROPS: [Backdrop, string][] = [['transparent', 'Transparent'], ['white', 'Pure white'], ['studio', 'Dark studio'], ['color', 'Colour']]
  const exportSize = job ? (() => {
    const s = Math.min(1, LIMITS.exportEdge / Math.max(job.natural.width, job.natural.height))
    return `${Math.round(job.natural.width * s)} × ${Math.round(job.natural.height * s)}`
  })() : ''

  return (
    <div className="ws-body">
      {!job && !status && (
        <>
          <GuideBanner />
          <DropZone accept="image/jpeg,image/png,image/webp,image/avif" label="Drop a product or portrait photo" hint="JPG, PNG, WebP · up to 15 MB (bigger JPEGs are compressed first)" onFiles={run} />
        </>
      )}
      {status && <StepList step={status} />}
      {(resized || notice) && (
        <div className="bg-pills">
          {resized && <span className="bg-pill">{resized}</span>}
          {notice && <span className="bg-pill amber">{notice}</span>}
        </div>
      )}
      {error && (
        <div className="ws-actions">
          <p className="err">{error}</p>
          <button className="btn btn-ghost btn-sm" onClick={() => { setError(''); reset() }}>Try another photo</button>
        </div>
      )}
      {job && (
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
              <ProExportButton label="full-resolution PNG" onExport={exportPng}>Download HD PNG</ProExportButton>
              <button className="btn btn-ghost btn-sm" onClick={reset}>New photo</button>
            </div>
            <p className="small dim mono">Export {exportSize} px · PNG{o.backdrop === 'transparent' ? ' with transparency' : ''}</p>
          </div>
        </div>
      )}
    </div>
  )
}
