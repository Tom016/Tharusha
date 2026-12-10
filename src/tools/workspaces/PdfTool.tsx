import { useState } from 'react'
import { PDFDocument } from 'pdf-lib'
import DropZone from '../DropZone'
import { baseName, downloadBlob, formatBytes } from '../util'

type Doc = { key: string; file: File; pages: number; error?: string }

async function pageCount(file: File) {
  const doc = await PDFDocument.load(await file.arrayBuffer(), { updateMetadata: false })
  return doc.getPageCount()
}

const pdfBlob = (bytes: Uint8Array) => new Blob([bytes as BlobPart], { type: 'application/pdf' })

/** Parse "1-3, 5, 8-" into 0-based page index groups. */
export function parseRanges(input: string, total: number): number[][] {
  const groups: number[][] = []
  for (const raw of input.split(/[,;\s]+/).filter(Boolean)) {
    const m = raw.match(/^(\d*)\s*-\s*(\d*)$/)
    let a: number, b: number
    if (m) {
      a = m[1] ? Number(m[1]) : 1
      b = m[2] ? Number(m[2]) : total
    } else if (/^\d+$/.test(raw)) {
      a = b = Number(raw)
    } else throw new Error(`“${raw}” isn’t a page or range.`)
    if (a < 1 || b < 1 || a > total || b > total) throw new Error(`“${raw}” is outside 1–${total}.`)
    const step = a <= b ? 1 : -1
    const g: number[] = []
    for (let p = a; p !== b + step; p += step) g.push(p - 1)
    groups.push(g)
  }
  if (!groups.length) throw new Error('Enter at least one page or range.')
  return groups
}

export default function PdfTool() {
  const [mode, setMode] = useState<'merge' | 'split'>('merge')
  return (
    <div className="ws-body">
      <div className="seg seg-lg" role="tablist" aria-label="PDF mode">
        <button role="tab" aria-selected={mode === 'merge'} className={mode === 'merge' ? 'on' : ''} onClick={() => setMode('merge')}>
          Merge PDFs
        </button>
        <button role="tab" aria-selected={mode === 'split'} className={mode === 'split' ? 'on' : ''} onClick={() => setMode('split')}>
          Split / extract pages
        </button>
      </div>
      {mode === 'merge' ? <Merge /> : <Split />}
    </div>
  )
}

function Merge() {
  const [docs, setDocs] = useState<Doc[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const add = async (files: File[]) => {
    setError('')
    const next: Doc[] = await Promise.all(
      files.map(async (file) => {
        const key = `${file.name}-${Math.random()}`
        try {
          return { key, file, pages: await pageCount(file) }
        } catch {
          return { key, file, pages: 0, error: 'Can’t read this PDF (it may be password-protected or damaged).' }
        }
      }),
    )
    setDocs((cur) => [...cur, ...next])
  }

  const move = (i: number, d: number) =>
    setDocs((cur) => {
      const j = i + d
      if (j < 0 || j >= cur.length) return cur
      const copy = [...cur]
      ;[copy[i], copy[j]] = [copy[j], copy[i]]
      return copy
    })

  const ok = docs.filter((d) => !d.error)
  const merge = async () => {
    setBusy(true)
    setError('')
    try {
      const out = await PDFDocument.create()
      for (const d of ok) {
        const src = await PDFDocument.load(await d.file.arrayBuffer())
        const pages = await out.copyPages(src, src.getPageIndices())
        pages.forEach((p) => out.addPage(p))
      }
      downloadBlob(pdfBlob(await out.save()), 'merged.pdf')
    } catch (e) {
      setError((e as Error).message || 'Merging failed.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <DropZone accept="application/pdf,.pdf" multiple label="Add PDFs to merge" hint="they join in the order listed" onFiles={add} />
      {docs.length > 0 && (
        <>
          <ol className="file-list">
            {docs.map((d, i) => (
              <li key={d.key}>
                <span className="file-idx mono">{i + 1}</span>
                <span className="file-name" title={d.file.name}>{d.file.name}</span>
                <span className="mono dim">{d.error ? <span className="err">{d.error}</span> : `${d.pages} pp · ${formatBytes(d.file.size)}`}</span>
                <span className="file-btns">
                  <button aria-label={`Move ${d.file.name} up`} onClick={() => move(i, -1)} disabled={i === 0}>↑</button>
                  <button aria-label={`Move ${d.file.name} down`} onClick={() => move(i, 1)} disabled={i === docs.length - 1}>↓</button>
                  <button aria-label={`Remove ${d.file.name}`} onClick={() => setDocs((c) => c.filter((x) => x.key !== d.key))}>✕</button>
                </span>
              </li>
            ))}
          </ol>
          <div className="ws-actions row">
            <button className="btn btn-primary btn-sm" disabled={ok.length < 2 || busy} onClick={merge}>
              {busy ? 'Merging…' : `Merge ${ok.length} PDFs · ${ok.reduce((s, d) => s + d.pages, 0)} pages`}
            </button>
            <button className="btn btn-ghost btn-sm" onClick={() => setDocs([])}>Clear</button>
            {ok.length < 2 && <span className="dim small">Add at least two PDFs.</span>}
          </div>
        </>
      )}
      {error && <p className="err">{error}</p>}
    </>
  )
}

function Split() {
  const [doc, setDoc] = useState<Doc | null>(null)
  const [ranges, setRanges] = useState('')
  const [separate, setSeparate] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const load = async ([file]: File[]) => {
    setError('')
    try {
      const pages = await pageCount(file)
      setDoc({ key: file.name, file, pages })
      setRanges(pages > 1 ? `1-${Math.min(pages, 3)}` : '1')
    } catch {
      setDoc(null)
      setError('Can’t read this PDF (it may be password-protected or damaged).')
    }
  }

  let parsed: number[][] = []
  let parseError = ''
  if (doc) {
    try {
      parsed = parseRanges(ranges, doc.pages)
    } catch (e) {
      parseError = (e as Error).message
    }
  }

  const run = async () => {
    if (!doc || parseError) return
    setBusy(true)
    setError('')
    try {
      const src = await PDFDocument.load(await doc.file.arrayBuffer())
      const build = async (idx: number[]) => {
        const out = await PDFDocument.create()
        ;(await out.copyPages(src, idx)).forEach((p) => out.addPage(p))
        return pdfBlob(await out.save())
      }
      const name = baseName(doc.file.name)
      const label = (g: number[]) => (g.length === 1 ? `p${g[0] + 1}` : `p${g[0] + 1}-${g[g.length - 1] + 1}`)
      if (separate) {
        for (const [i, g] of parsed.entries()) {
          const blob = await build(g)
          setTimeout(() => downloadBlob(blob, `${name}-${label(g)}.pdf`), i * 300)
        }
      } else {
        downloadBlob(await build(parsed.flat()), `${name}-extract.pdf`)
      }
    } catch (e) {
      setError((e as Error).message || 'Splitting failed.')
    } finally {
      setBusy(false)
    }
  }

  const count = parsed.flat().length
  return (
    <>
      <DropZone accept="application/pdf,.pdf" label="Drop a PDF to split" onFiles={load} />
      {doc && (
        <div className="split-panel">
          <p>
            <b className="file-name">{doc.file.name}</b> <span className="mono dim">· {doc.pages} pages · {formatBytes(doc.file.size)}</span>
          </p>
          <label className="ctrl">
            <span className="ctrl-label">Pages to extract</span>
            <input className="input mono" value={ranges} onChange={(e) => setRanges(e.target.value)} placeholder="e.g. 1-3, 5, 8-" aria-describedby="range-help" spellCheck={false} />
            <span id="range-help" className={parseError ? 'err small' : 'dim small'}>
              {parseError || `Commas separate ranges. “8-” means page 8 to the end. ${count} page${count === 1 ? '' : 's'} selected.`}
            </span>
          </label>
          <label className="check">
            <input type="checkbox" checked={separate} onChange={(e) => setSeparate(e.target.checked)} />
            Save each range as its own PDF ({parsed.length} file{parsed.length === 1 ? '' : 's'})
          </label>
          <div className="quick-row">
            <button className="link-btn" onClick={() => setRanges(Array.from({ length: doc.pages }, (_, i) => i + 1).filter((p) => p % 2).join(','))}>Odd pages</button>
            <button className="link-btn" onClick={() => setRanges(Array.from({ length: doc.pages }, (_, i) => i + 1).filter((p) => !(p % 2)).join(',') || '1')}>Even pages</button>
            <button className="link-btn" onClick={() => { setRanges(Array.from({ length: doc.pages }, (_, i) => i + 1).join(',')); setSeparate(true) }}>Every page separately</button>
          </div>
          <div className="ws-actions row">
            <button className="btn btn-primary btn-sm" disabled={!!parseError || busy} onClick={run}>
              {busy ? 'Working…' : separate ? `Download ${parsed.length} PDFs` : `Extract ${count} page${count === 1 ? '' : 's'}`}
            </button>
          </div>
        </div>
      )}
      {error && <p className="err">{error}</p>}
    </>
  )
}
