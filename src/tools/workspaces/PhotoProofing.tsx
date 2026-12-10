import { useEffect, useRef, useState } from 'react'
import DropZone from '../DropZone'
import { ProExportButton } from '../pro/ProStatus'
import { downloadBlob, formatBytes } from '../util'
import { proofingHtml } from './proofingTemplate'

type Thumb = { name: string; blob: Blob; url: string; w: number; h: number }

async function makeThumb(file: File, edge: number, mark: string): Promise<Omit<Thumb, 'name' | 'url'>> {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const s = Math.min(1, edge / Math.max(bmp.width, bmp.height))
  const w = Math.max(1, Math.round(bmp.width * s))
  const h = Math.max(1, Math.round(bmp.height * s))
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(bmp, 0, 0, w, h)
  bmp.close()
  if (mark.trim()) {
    // Diagonal tiled "proof" mark: hard to crop out, light enough to judge the photo.
    const size = Math.max(14, Math.round(Math.min(w, h) / 14))
    ctx.save()
    ctx.translate(w / 2, h / 2)
    ctx.rotate(-Math.PI / 7)
    ctx.font = `600 ${size}px system-ui, sans-serif`
    ctx.fillStyle = 'rgba(255,255,255,0.22)'
    ctx.strokeStyle = 'rgba(0,0,0,0.12)'
    ctx.lineWidth = Math.max(1, size / 18)
    ctx.textAlign = 'center'
    const tw = ctx.measureText(mark).width + size * 3
    const diag = Math.hypot(w, h)
    for (let y = -diag / 2; y < diag / 2; y += size * 4) {
      for (let x = -diag / 2; x < diag / 2; x += tw) {
        ctx.strokeText(mark, x, y)
        ctx.fillText(mark, x, y)
      }
    }
    ctx.restore()
  }
  const blob = await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('encode'))), 'image/jpeg', 0.74))
  return { blob, w, h }
}

const toDataUrl = (b: Blob) =>
  new Promise<string>((res) => {
    const r = new FileReader()
    r.onload = () => res(r.result as string)
    r.readAsDataURL(b)
  })

export default function PhotoProofing() {
  const [files, setFiles] = useState<File[]>([])
  const [thumbs, setThumbs] = useState<Thumb[]>([])
  const [title, setTitle] = useState('Wedding · Selects')
  const [photographer, setPhotographer] = useState('Tharusha Fernando')
  const [client, setClient] = useState('')
  const [message, setMessage] = useState('')
  const [maxPicks, setMaxPicks] = useState(0)
  const [edge, setEdge] = useState(1000)
  const [watermark, setWatermark] = useState(true)
  const [busy, setBusy] = useState<string>('')
  const urls = useRef<string[]>([])

  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), [])

  const mark = watermark ? `PROOF · ${photographer || 'preview'}` : ''

  // (Re)build thumbnails whenever the files, size or watermark change. One at a time keeps memory low for 50+ photos.
  useEffect(() => {
    if (!files.length) {
      setThumbs([])
      return
    }
    let live = true
    const t = setTimeout(async () => {
      const out: Thumb[] = []
      for (const [i, f] of files.entries()) {
        if (!live) return
        setBusy(`Making previews ${i + 1}/${files.length}…`)
        try {
          const th = await makeThumb(f, edge, mark)
          const url = URL.createObjectURL(th.blob)
          urls.current.push(url)
          out.push({ name: f.name, url, ...th })
        } catch {
          /* skip unreadable files */
        }
      }
      if (live) {
        setThumbs(out)
        setBusy('')
      }
    }, 200)
    return () => {
      live = false
      clearTimeout(t)
    }
  }, [files, edge, mark])

  const total = thumbs.reduce((s, t) => s + t.blob.size, 0)
  const slug = (title || 'gallery').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

  const exportHtml = async () => {
    const photos = await Promise.all(thumbs.map(async (t) => ({ name: t.name, src: await toDataUrl(t.blob), w: t.w, h: t.h })))
    const id = `${slug}-${Date.now().toString(36)}`
    const html = proofingHtml({ title: title || 'Proofing gallery', photographer, client, message, maxPicks, id }, photos)
    downloadBlob(new Blob([html], { type: 'text/html;charset=utf-8' }), `${slug}-proofing.html`)
  }

  const exportPdf = async () => {
    const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib')
    const doc = await PDFDocument.create()
    doc.setTitle(`${title} · contact sheet`)
    const font = await doc.embedFont(StandardFonts.Helvetica)
    const bold = await doc.embedFont(StandardFonts.HelveticaBold)
    const W = 595.28, H = 841.89, M = 36, COLS = 4, ROWS = 5, GAP = 10
    const cw = (W - 2 * M - GAP * (COLS - 1)) / COLS
    const ch = (H - 2 * M - 40 - GAP * (ROWS - 1)) / ROWS
    const safe = (s: string) => s.replace(/[^\x20-\x7e -ÿ]/g, '?')
    const perPage = COLS * ROWS
    for (let i = 0; i < thumbs.length; i++) {
      if (i % perPage === 0) {
        const p = doc.addPage([W, H])
        p.drawText(safe(title), { x: M, y: H - M - 12, size: 14, font: bold })
        const sub = [client && `For ${client}`, photographer && `by ${photographer}`, `${thumbs.length} photos`, `sheet ${i / perPage + 1}/${Math.ceil(thumbs.length / perPage)}`].filter(Boolean).join(' · ')
        p.drawText(safe(sub), { x: M, y: H - M - 28, size: 8.5, font, color: rgb(0.45, 0.47, 0.5) })
      }
      const page = doc.getPages()[doc.getPageCount() - 1]
      const k = i % perPage
      const x = M + (k % COLS) * (cw + GAP)
      const yTop = H - M - 44 - Math.floor(k / COLS) * (ch + GAP)
      const img = await doc.embedJpg(new Uint8Array(await thumbs[i].blob.arrayBuffer()))
      const boxH = ch - 22
      const s = Math.min(cw / img.width, boxH / img.height)
      const w = img.width * s, h = img.height * s
      page.drawRectangle({ x, y: yTop - boxH, width: cw, height: boxH, color: rgb(0.95, 0.95, 0.96) })
      page.drawImage(img, { x: x + (cw - w) / 2, y: yTop - boxH + (boxH - h) / 2, width: w, height: h })
      page.drawRectangle({ x, y: yTop - boxH - 16, width: 9, height: 9, borderColor: rgb(0.6, 0.6, 0.62), borderWidth: 0.8 })
      let name = safe(thumbs[i].name)
      while (font.widthOfTextAtSize(name, 7.5) > cw - 16 && name.length > 4) name = name.slice(0, -2)
      if (name !== safe(thumbs[i].name)) name = name.slice(0, -1) + '…'.replace('…', '..')
      page.drawText(name, { x: x + 14, y: yTop - boxH - 14, size: 7.5, font })
    }
    downloadBlob(new Blob([(await doc.save()) as BlobPart], { type: 'application/pdf' }), `${slug}-contact-sheet.pdf`)
  }

  return (
    <div className="ws-body">
      <DropZone accept="image/jpeg,image/png,image/webp,image/avif" multiple label="Drop the shoot previews" hint="50+ photos is fine" onFiles={(fs) => setFiles((cur) => [...cur, ...fs])} />

      <div className="ws-controls">
        <label className="ctrl"><span className="ctrl-label">Gallery title</span><input className="input" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} /></label>
        <label className="ctrl"><span className="ctrl-label">Client</span><input className="input" value={client} onChange={(e) => setClient(e.target.value)} maxLength={80} placeholder="Giulia & Marco" /></label>
        <label className="ctrl"><span className="ctrl-label">Photographer</span><input className="input" value={photographer} onChange={(e) => setPhotographer(e.target.value)} maxLength={60} /></label>
        <label className="ctrl"><span className="ctrl-label">Pick limit (0 = no limit)</span><input className="input mono" inputMode="numeric" value={maxPicks} onChange={(e) => setMaxPicks(Math.max(0, Math.min(999, Number(e.target.value) || 0)))} /></label>
        <label className="ctrl">
          <span className="ctrl-label">Preview size</span>
          <select className="input mono" value={edge} onChange={(e) => setEdge(Number(e.target.value))}>
            <option value={800}>800 px · smallest file</option>
            <option value={1000}>1000 px · balanced</option>
            <option value={1400}>1400 px · detailed</option>
          </select>
        </label>
      </div>
      <label className="ctrl"><span className="ctrl-label">Message to the client (optional)</span><textarea className="input" rows={2} value={message} onChange={(e) => setMessage(e.target.value)} maxLength={500} placeholder="Pick your 30 favourites for the album by Friday." /></label>
      <label className="check"><input type="checkbox" checked={watermark} onChange={(e) => setWatermark(e.target.checked)} /> Add “PROOF” watermark to previews</label>

      {(thumbs.length > 0 || busy) && (
        <>
          <div className="ws-summary">
            <span>{busy || `${thumbs.length} previews · ${formatBytes(total)} gallery`}</span>
            <span className="ws-summary-actions">
              <button className="btn btn-ghost btn-sm" onClick={() => setFiles([])}>Clear</button>
              <ProExportButton label="proofing gallery (HTML)" onExport={exportHtml} disabled={!!busy || !thumbs.length}>Export HTML gallery</ProExportButton>
              <ProExportButton label="contact sheet PDF" onExport={exportPdf} disabled={!!busy || !thumbs.length}>Contact sheet PDF</ProExportButton>
            </span>
          </div>
          <ul className="proof-grid">
            {thumbs.map((t) => (
              <li key={t.url}>
                <img src={t.url} alt="" loading="lazy" />
                <span className="mono small" title={t.name}>{t.name}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
