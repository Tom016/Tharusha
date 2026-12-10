import { useEffect, useMemo, useState } from 'react'
import { downloadBlob } from '../util'

type Line = { id: number; desc: string; qty: string; rate: string }
type Party = { name: string; address: string; email: string; taxId: string }
const CURRENCIES = { EUR: '€', USD: '$', GBP: '£' } as const
type Cur = keyof typeof CURRENCIES

const SAVE_KEY = 'th-tools-invoice-from'
let uid = 10
const iso = (d: Date) => d.toISOString().slice(0, 10)
const addDays = (n: number) => iso(new Date(Date.now() + n * 864e5))
const num = (s: string) => Number(String(s).replace(',', '.')) || 0

export function totals(lines: Line[], taxPct: number, discountPct: number) {
  const subtotal = lines.reduce((s, l) => s + num(l.qty) * num(l.rate), 0)
  const discount = (subtotal * discountPct) / 100
  const taxable = subtotal - discount
  const tax = (taxable * taxPct) / 100
  return { subtotal, discount, tax, total: taxable + tax }
}

export default function InvoiceGenerator() {
  const [kind, setKind] = useState<'Invoice' | 'Quote'>('Invoice')
  const [number, setNumber] = useState(`${new Date().getFullYear()}-001`)
  const [issued, setIssued] = useState(iso(new Date()))
  const [due, setDue] = useState(addDays(14))
  const [cur, setCur] = useState<Cur>('EUR')
  const [from, setFrom] = useState<Party>(() => {
    try {
      return { name: '', address: '', email: '', taxId: '', ...JSON.parse(localStorage.getItem(SAVE_KEY) || '{}') }
    } catch {
      return { name: '', address: '', email: '', taxId: '' }
    }
  })
  const [remember, setRemember] = useState(() => !!localStorage.getItem(SAVE_KEY))
  const [to, setTo] = useState<Party>({ name: '', address: '', email: '', taxId: '' })
  const [lines, setLines] = useState<Line[]>([
    { id: 1, desc: 'Website design & build', qty: '1', rate: '850' },
    { id: 2, desc: 'Hosting setup & domain connection', qty: '1', rate: '120' },
  ])
  const [taxPct, setTaxPct] = useState('22')
  const [discountPct, setDiscountPct] = useState('0')
  const [notes, setNotes] = useState('')
  const [payment, setPayment] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (remember) localStorage.setItem(SAVE_KEY, JSON.stringify(from))
    else localStorage.removeItem(SAVE_KEY)
  }, [remember, from])

  const sym = CURRENCIES[cur]
  const money = (n: number) => `${sym}${n.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  const t = useMemo(() => totals(lines, num(taxPct), num(discountPct)), [lines, taxPct, discountPct])
  const updLine = (id: number, p: Partial<Line>) => setLines((ls) => ls.map((l) => (l.id === id ? { ...l, ...p } : l)))

  const download = async () => {
    setBusy(true)
    try {
      const blob = await buildPdf({ kind, number, issued, due, from, to, lines, taxPct: num(taxPct), discountPct: num(discountPct), notes, payment, money, t })
      downloadBlob(blob, `${kind.toLowerCase()}-${number.replace(/[^\w-]+/g, '_') || 'draft'}.pdf`)
    } finally {
      setBusy(false)
    }
  }

  const PartyForm = (label: string, p: Party, set: (p: Party) => void) => (
    <section className="panel">
      <h3 className="panel-h">{label}</h3>
      <input className="input" placeholder="Name or business" value={p.name} onChange={(e) => set({ ...p, name: e.target.value })} maxLength={80} aria-label={`${label} name`} />
      <textarea className="input" rows={2} placeholder="Address" value={p.address} onChange={(e) => set({ ...p, address: e.target.value })} maxLength={200} aria-label={`${label} address`} />
      <div className="ws-controls">
        <input className="input" placeholder="Email" value={p.email} onChange={(e) => set({ ...p, email: e.target.value })} maxLength={80} aria-label={`${label} email`} />
        <input className="input" placeholder="VAT / P.IVA / Tax ID" value={p.taxId} onChange={(e) => set({ ...p, taxId: e.target.value })} maxLength={40} aria-label={`${label} tax id`} />
      </div>
    </section>
  )

  return (
    <div className="ws-body">
      <div className="ws-controls">
        <div className="ctrl">
          <span className="ctrl-label">Document</span>
          <div className="seg" role="radiogroup" aria-label="Document type">
            {(['Invoice', 'Quote'] as const).map((k) => (
              <button key={k} role="radio" aria-checked={kind === k} className={kind === k ? 'on' : ''} onClick={() => { setKind(k); setDue(addDays(k === 'Quote' ? 30 : 14)) }}>{k}</button>
            ))}
          </div>
        </div>
        <label className="ctrl"><span className="ctrl-label">Number</span><input className="input mono" value={number} onChange={(e) => setNumber(e.target.value)} maxLength={30} /></label>
        <label className="ctrl"><span className="ctrl-label">Issue date</span><input className="input" type="date" value={issued} onChange={(e) => setIssued(e.target.value)} /></label>
        <label className="ctrl"><span className="ctrl-label">{kind === 'Invoice' ? 'Due date' : 'Valid until'}</span><input className="input" type="date" value={due} onChange={(e) => setDue(e.target.value)} /></label>
        <div className="ctrl">
          <span className="ctrl-label">Currency</span>
          <div className="seg" role="radiogroup" aria-label="Currency">
            {(Object.keys(CURRENCIES) as Cur[]).map((c) => (
              <button key={c} role="radio" aria-checked={cur === c} className={cur === c ? 'on' : ''} onClick={() => setCur(c)}>{CURRENCIES[c]} {c}</button>
            ))}
          </div>
        </div>
      </div>

      <div className="crypto-layout">
        <div className="panel-stack">
          {PartyForm('From (you)', from, setFrom)}
          <label className="check small"><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} /> Remember my details on this device</label>
        </div>
        {PartyForm('Bill to', to, setTo)}
      </div>

      <div className="edit-table" role="region" aria-label="Line items" tabIndex={0}>
        <table className="lines-table">
          <thead><tr><th>Description</th><th>Qty</th><th>Rate ({sym})</th><th className="out">Amount</th><th aria-label="Remove" /></tr></thead>
          <tbody>
            {lines.map((l) => (
              <tr key={l.id}>
                <td><input className="input input-cell" value={l.desc} onChange={(e) => updLine(l.id, { desc: e.target.value })} maxLength={160} aria-label="Description" /></td>
                <td className="narrow"><input className="input input-cell mono" inputMode="decimal" value={l.qty} onChange={(e) => updLine(l.id, { qty: e.target.value })} aria-label="Quantity" /></td>
                <td className="narrow-2"><input className="input input-cell mono" inputMode="decimal" value={l.rate} onChange={(e) => updLine(l.id, { rate: e.target.value })} aria-label="Rate" /></td>
                <td className="out mono">{money(num(l.qty) * num(l.rate))}</td>
                <td><button className="row-x" onClick={() => setLines((ls) => ls.filter((x) => x.id !== l.id))} aria-label="Remove line">✕</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button className="link-btn" onClick={() => setLines((ls) => [...ls, { id: uid++, desc: '', qty: '1', rate: '0' }])}>+ Add line</button>

      <div className="crypto-layout">
        <div className="panel-stack">
          <div className="ws-controls">
            <label className="ctrl"><span className="ctrl-label">Tax / VAT %</span><input className="input mono" inputMode="decimal" value={taxPct} onChange={(e) => setTaxPct(e.target.value)} /></label>
            <label className="ctrl"><span className="ctrl-label">Discount %</span><input className="input mono" inputMode="decimal" value={discountPct} onChange={(e) => setDiscountPct(e.target.value)} /></label>
          </div>
          <label className="ctrl"><span className="ctrl-label">Payment details</span><textarea className="input" rows={2} value={payment} onChange={(e) => setPayment(e.target.value)} maxLength={300} placeholder="IBAN IT00 X000 0000 0000 0000 0000 000 · Bank transfer within 14 days" /></label>
          <label className="ctrl"><span className="ctrl-label">Notes</span><textarea className="input" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={600} placeholder="Thank you for your business." /></label>
        </div>
        <div className="panel invoice-totals">
          <p><span>Subtotal</span><span className="mono">{money(t.subtotal)}</span></p>
          {t.discount > 0 && <p><span>Discount {num(discountPct)}%</span><span className="mono">−{money(t.discount)}</span></p>}
          <p><span>Tax {num(taxPct)}%</span><span className="mono">{money(t.tax)}</span></p>
          <p className="grand"><span>Total</span><span className="mono">{money(t.total)}</span></p>
          <button className="btn btn-primary btn-sm" onClick={download} disabled={busy || !lines.length}>{busy ? 'Building PDF…' : `Download ${kind} PDF`}</button>
        </div>
      </div>
    </div>
  )
}

type PdfInput = {
  kind: string; number: string; issued: string; due: string; from: Party; to: Party; lines: Line[]
  taxPct: number; discountPct: number; notes: string; payment: string; money: (n: number) => string
  t: ReturnType<typeof totals>
}

async function buildPdf(d: PdfInput) {
  const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib')
  const doc = await PDFDocument.create()
  doc.setTitle(`${d.kind} ${d.number}`)
  const font = await doc.embedFont(StandardFonts.Helvetica)
  const bold = await doc.embedFont(StandardFonts.HelveticaBold)
  const ink = rgb(0.08, 0.09, 0.11)
  const muted = rgb(0.45, 0.47, 0.5)
  const line = rgb(0.88, 0.89, 0.91)
  const W = 595.28, H = 841.89, M = 56
  let page = doc.addPage([W, H])
  let y = H - M
  const safe = (s: string) => s.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/−/g, '-').replace(/[^\x20-\x7e -ÿ€£\n]/g, '?')
  const text = (s: string, x: number, yy: number, size = 10, f = font, color = ink) => page.drawText(safe(s), { x, y: yy, size, font: f, color })
  const right = (s: string, xr: number, yy: number, size = 10, f = font, color = ink) => text(s, xr - f.widthOfTextAtSize(safe(s), size), yy, size, f, color)
  const wrap = (s: string, width: number, size = 10, f = font) => {
    const out: string[] = []
    for (const para of safe(s).split('\n')) {
      let cur = ''
      for (const w of para.split(/\s+/)) {
        const next = cur ? `${cur} ${w}` : w
        if (f.widthOfTextAtSize(next, size) > width && cur) { out.push(cur); cur = w } else cur = next
      }
      out.push(cur)
    }
    return out
  }
  const fmtDate = (s: string) => (s ? new Date(s + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '-')

  // Header
  text(d.kind.toUpperCase(), M, y - 6, 26, bold)
  right(d.from.name || '', W - M, y, 12, bold)
  let fy = y - 16
  for (const l of [...wrap(d.from.address, 200, 9), d.from.email, d.from.taxId && `VAT ${d.from.taxId}`].filter(Boolean) as string[]) {
    right(l, W - M, fy, 9, font, muted)
    fy -= 12
  }
  y = Math.min(y - 60, fy - 14)
  const meta: [string, string][] = [['Number', d.number], ['Issued', fmtDate(d.issued)], [d.kind === 'Invoice' ? 'Due' : 'Valid until', fmtDate(d.due)]]
  meta.forEach(([k, v], i) => {
    text(k.toUpperCase(), M + i * 130, y, 7.5, bold, muted)
    text(v, M + i * 130, y - 14, 10.5)
  })
  y -= 44
  text('BILL TO', M, y, 7.5, bold, muted)
  y -= 15
  text(d.to.name || '-', M, y, 11, bold)
  y -= 14
  for (const l of [...wrap(d.to.address, 260, 9.5), d.to.email, d.to.taxId && `VAT ${d.to.taxId}`].filter(Boolean) as string[]) {
    text(l, M, y, 9.5, font, muted)
    y -= 12.5
  }
  y -= 18

  // Table
  const cols = [M, W - M - 230, W - M - 140, W - M]
  const head = () => {
    text('DESCRIPTION', cols[0], y, 7.5, bold, muted)
    right('QTY', cols[1] + 40, y, 7.5, bold, muted)
    right('RATE', cols[2] + 50, y, 7.5, bold, muted)
    right('AMOUNT', cols[3], y, 7.5, bold, muted)
    y -= 8
    page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.8, color: ink })
    y -= 16
  }
  head()
  for (const l of d.lines) {
    const desc = wrap(l.desc || '-', cols[1] - M - 20, 10)
    const h = desc.length * 13 + 10
    if (y - h < M + 140) { page = doc.addPage([W, H]); y = H - M; head() }
    desc.forEach((s, i) => text(s, cols[0], y - i * 13, 10))
    right(String(num(l.qty)), cols[1] + 40, y, 10)
    right(d.money(num(l.rate)), cols[2] + 50, y, 10)
    right(d.money(num(l.qty) * num(l.rate)), cols[3], y, 10)
    y -= h
    page.drawLine({ start: { x: M, y: y + 15 }, end: { x: W - M, y: y + 15 }, thickness: 0.4, color: line })
  }

  // Totals
  y -= 10
  const tl = W - M - 200
  const row = (k: string, v: string, b = false) => {
    text(k, tl, y, b ? 12 : 10, b ? bold : font, b ? ink : muted)
    right(v, W - M, y, b ? 12 : 10, b ? bold : font)
    y -= b ? 20 : 16
  }
  row('Subtotal', d.money(d.t.subtotal))
  if (d.t.discount > 0) row(`Discount ${d.discountPct}%`, `-${d.money(d.t.discount)}`)
  row(`Tax ${d.taxPct}%`, d.money(d.t.tax))
  page.drawLine({ start: { x: tl, y: y + 10 }, end: { x: W - M, y: y + 10 }, thickness: 0.8, color: ink })
  y -= 4
  row(d.kind === 'Invoice' ? 'Total due' : 'Total', d.money(d.t.total), true)

  // Payment + notes
  y -= 10
  for (const [k, v] of [['PAYMENT', d.payment], ['NOTES', d.notes]] as const) {
    if (!v.trim()) continue
    if (y < M + 60) { page = doc.addPage([W, H]); y = H - M }
    text(k, M, y, 7.5, bold, muted)
    y -= 14
    for (const l of wrap(v, W - 2 * M, 9.5)) { text(l, M, y, 9.5); y -= 13 }
    y -= 10
  }
  return new Blob([(await doc.save()) as BlobPart], { type: 'application/pdf' })
}
