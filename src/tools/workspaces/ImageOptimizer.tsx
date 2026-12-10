import { useEffect, useRef, useState } from 'react'
import DropZone from '../DropZone'
import { baseName, downloadBlob, formatBytes } from '../util'

type Format = 'image/webp' | 'image/jpeg' | 'image/png'
const formats: { id: Format; label: string; ext: string }[] = [
  { id: 'image/webp', label: 'WebP', ext: 'webp' },
  { id: 'image/jpeg', label: 'JPG', ext: 'jpg' },
  { id: 'image/png', label: 'PNG', ext: 'png' },
]

type Item = {
  key: string
  file: File
  srcUrl: string
  width?: number
  height?: number
  out?: { blob: Blob; url: string; width: number; height: number }
  error?: string
  busy?: boolean
}

async function encode(file: File, format: Format, quality: number, maxW: number, maxH: number) {
  // imageOrientation keeps phone photos upright (EXIF rotation is applied, then dropped).
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const scale = Math.min(1, maxW > 0 ? maxW / bmp.width : 1, maxH > 0 ? maxH / bmp.height : 1)
  const width = Math.max(1, Math.round(bmp.width * scale))
  const height = Math.max(1, Math.round(bmp.height * scale))
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')!
  if (format === 'image/jpeg') {
    // JPG has no transparency: flatten onto white instead of black.
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, width, height)
  }
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(bmp, 0, 0, width, height)
  const source = { width: bmp.width, height: bmp.height }
  bmp.close()
  const blob = await new Promise<Blob>((res, rej) =>
    canvas.toBlob((b) => (b ? res(b) : rej(new Error('This browser cannot encode that format.'))), format, quality),
  )
  if (format !== 'image/png' && blob.type !== format) throw new Error('This browser cannot encode that format.')
  return { blob, width, height, source }
}

export default function ImageOptimizer() {
  const [items, setItems] = useState<Item[]>([])
  const [format, setFormat] = useState<Format>('image/webp')
  const [quality, setQuality] = useState(0.8)
  const [maxW, setMaxW] = useState(2000)
  const [maxH, setMaxH] = useState(0)
  const urls = useRef<string[]>([])

  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), [])

  const track = (u: string) => {
    urls.current.push(u)
    return u
  }

  const add = (files: File[]) => {
    const next = files.map((file) => ({ key: `${file.name}-${file.size}-${Math.random()}`, file, srcUrl: track(URL.createObjectURL(file)) }))
    setItems((cur) => [...cur, ...next])
  }

  // Re-encode whenever files or settings change (debounced for the sliders).
  useEffect(() => {
    if (items.length === 0) return
    let cancelled = false
    const t = setTimeout(async () => {
      for (const it of items) {
        if (cancelled) return
        try {
          const r = await encode(it.file, format, quality, maxW, maxH)
          if (cancelled) return
          const url = track(URL.createObjectURL(r.blob))
          setItems((cur) =>
            cur.map((x) =>
              x.key === it.key
                ? { ...x, width: r.source.width, height: r.source.height, out: { blob: r.blob, url, width: r.width, height: r.height }, error: undefined }
                : x,
            ),
          )
        } catch (e) {
          if (cancelled) return
          setItems((cur) => cur.map((x) => (x.key === it.key ? { ...x, error: (e as Error).message || 'Could not read this image.', out: undefined } : x)))
        }
      }
    }, 250)
    return () => {
      cancelled = true
      clearTimeout(t)
    }
  }, [items.length, format, quality, maxW, maxH])

  const ext = formats.find((f) => f.id === format)!.ext
  const totalIn = items.reduce((s, it) => s + it.file.size, 0)
  const totalOut = items.reduce((s, it) => s + (it.out?.blob.size ?? 0), 0)
  const allDone = items.length > 0 && items.every((it) => it.out || it.error)

  return (
    <div className="ws-body">
      <DropZone accept="image/jpeg,image/png,image/webp,image/avif,image/gif,image/bmp" multiple label="Add images to optimize" hint="JPG, PNG, WebP" onFiles={add} />

      <div className="ws-controls">
        <div className="ctrl">
          <span className="ctrl-label">Output format</span>
          <div className="seg" role="radiogroup" aria-label="Output format">
            {formats.map((f) => (
              <button key={f.id} role="radio" aria-checked={format === f.id} className={format === f.id ? 'on' : ''} onClick={() => setFormat(f.id)}>
                {f.label}
              </button>
            ))}
          </div>
        </div>
        <label className="ctrl">
          <span className="ctrl-label">
            Quality <b>{format === 'image/png' ? 'lossless' : `${Math.round(quality * 100)}%`}</b>
          </span>
          <input type="range" min={0.1} max={1} step={0.01} value={quality} disabled={format === 'image/png'} onChange={(e) => setQuality(Number(e.target.value))} />
        </label>
        <label className="ctrl">
          <span className="ctrl-label">Max width (px)</span>
          <input className="input" type="number" min={0} step={10} value={maxW || ''} placeholder="Original" onChange={(e) => setMaxW(Math.max(0, Number(e.target.value) || 0))} />
        </label>
        <label className="ctrl">
          <span className="ctrl-label">Max height (px)</span>
          <input className="input" type="number" min={0} step={10} value={maxH || ''} placeholder="Original" onChange={(e) => setMaxH(Math.max(0, Number(e.target.value) || 0))} />
        </label>
      </div>

      {items.length > 0 && (
        <>
          <div className="ws-summary">
            <span>
              {items.length} image{items.length > 1 ? 's' : ''} · {formatBytes(totalIn)} → <b>{allDone ? formatBytes(totalOut) : '…'}</b>
            </span>
            {allDone && totalIn > 0 && <Savings before={totalIn} after={totalOut} />}
            <span className="ws-summary-actions">
              <button className="btn btn-ghost btn-sm" onClick={() => setItems([])}>Clear</button>
              <button
                className="btn btn-primary btn-sm"
                disabled={!allDone}
                onClick={() => items.forEach((it, i) => it.out && setTimeout(() => downloadBlob(it.out!.blob, `${baseName(it.file.name)}.${ext}`), i * 250))}
              >
                Download all
              </button>
            </span>
          </div>
          <ul className="img-list">
            {items.map((it) => (
              <li key={it.key} className="img-row">
                <div className="img-compare">
                  <figure>
                    <img src={it.srcUrl} alt="" />
                    <figcaption>Before · {formatBytes(it.file.size)}</figcaption>
                  </figure>
                  <figure>
                    {it.out ? <img src={it.out.url} alt="" /> : <div className="img-ph" />}
                    <figcaption>After · {it.out ? formatBytes(it.out.blob.size) : '…'}</figcaption>
                  </figure>
                </div>
                <div className="img-meta">
                  <p className="img-name" title={it.file.name}>{it.file.name}</p>
                  {it.error ? (
                    <p className="err">{it.error}</p>
                  ) : (
                    <p className="mono dim">
                      {it.width ? `${it.width}×${it.height}` : '…'} → {it.out ? `${it.out.width}×${it.out.height}` : '…'}
                    </p>
                  )}
                  {it.out && <Savings before={it.file.size} after={it.out.blob.size} />}
                </div>
                <div className="img-actions">
                  <button className="btn btn-primary btn-sm" disabled={!it.out} onClick={() => it.out && downloadBlob(it.out.blob, `${baseName(it.file.name)}.${ext}`)}>
                    Download .{ext}
                  </button>
                  <button className="link-btn" onClick={() => setItems((cur) => cur.filter((x) => x.key !== it.key))}>
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
      <p className="ws-note">Re-encoding through the canvas also drops EXIF metadata, including GPS location.</p>
    </div>
  )
}

function Savings({ before, after }: { before: number; after: number }) {
  const pct = Math.round((1 - after / before) * 100)
  const smaller = pct > 0
  return (
    <span className={`savings ${smaller ? 'good' : 'bad'}`}>
      {smaller ? `−${pct}% smaller` : `+${Math.abs(pct)}% larger`}
    </span>
  )
}
