import { useEffect, useMemo, useState } from 'react'
import { createReport, toCsv } from '../pro/pdfReport'
import { ProExportButton } from '../pro/ProStatus'
import { downloadBlob } from '../util'

type Drink = { id: number; name: string; bottle: string; price: number; ml: number; pour: number; extras: number; servings: number }

let nextId = 100
const DEFAULTS: Drink[] = [
  { id: 1, name: 'Aperol Spritz', bottle: 'Aperol', price: 14, ml: 700, pour: 60, extras: 1.2, servings: 60 },
  { id: 2, name: 'Gin Tonic', bottle: 'London Dry Gin', price: 22, ml: 700, pour: 50, extras: 0.9, servings: 50 },
  { id: 3, name: 'Negroni', bottle: 'London Dry Gin', price: 22, ml: 700, pour: 30, extras: 1.1, servings: 25 },
  { id: 4, name: 'Mojito', bottle: 'White Rum', price: 18, ml: 700, pour: 50, extras: 0.8, servings: 40 },
  { id: 5, name: 'Prosecco (glass)', bottle: 'Prosecco DOC', price: 8, ml: 750, pour: 125, extras: 0, servings: 40 },
]

const eur = (n: number) => `€${n.toFixed(2)}`
const roundUp = (n: number, step: number) => Math.ceil(n / step - 1e-9) * step

export function costing(drinks: Drink[], ice: number, garnish: number, target: number, step: number) {
  const totalServings = drinks.reduce((s, d) => s + Math.max(0, d.servings), 0)
  const shared = totalServings ? (ice + garnish) / totalServings : 0
  const rows = drinks.map((d) => {
    const liquor = d.ml > 0 ? (d.price / d.ml) * d.pour : 0
    const cost = liquor + d.extras + shared
    const menuPrice = roundUp(cost / (target / 100), step)
    const margin = menuPrice - cost
    return { ...d, liquor, cost, menuPrice, margin, marginPct: menuPrice ? (margin / menuPrice) * 100 : 0, revenue: menuPrice * d.servings, profit: margin * d.servings }
  })
  // Shopping list: merge drinks that share the same bottle.
  const byBottle = new Map<string, { bottle: string; ml: number; price: number; needMl: number }>()
  for (const d of drinks) {
    const k = `${d.bottle.trim().toLowerCase()}|${d.ml}`
    const cur = byBottle.get(k) ?? { bottle: d.bottle.trim() || d.name, ml: d.ml, price: d.price, needMl: 0 }
    cur.needMl += d.pour * Math.max(0, d.servings)
    byBottle.set(k, cur)
  }
  const shopping = [...byBottle.values()].map((b) => {
    const bottles = b.ml > 0 ? Math.ceil(b.needMl / b.ml) : 0
    return { ...b, bottles, cost: bottles * b.price }
  })
  const extrasTotal = drinks.reduce((s, d) => s + d.extras * Math.max(0, d.servings), 0)
  const spend = shopping.reduce((s, b) => s + b.cost, 0) + extrasTotal + ice + garnish
  const revenue = rows.reduce((s, r) => s + r.revenue, 0)
  return { rows, shopping, totalServings, shared, extrasTotal, spend, revenue, profit: revenue - spend }
}

export default function BarCosting() {
  const [drinks, setDrinks] = useState<Drink[]>(DEFAULTS)
  const [ice, setIce] = useState(45)
  const [garnish, setGarnish] = useState(30)
  const [target, setTarget] = useState(22)
  const [step, setStep] = useState(0.5)
  const [event, setEvent] = useState('Private party')

  const r = useMemo(() => costing(drinks, ice, garnish, target, step), [drinks, ice, garnish, target, step])
  const upd = (id: number, p: Partial<Drink>) => setDrinks((ds) => ds.map((d) => (d.id === id ? { ...d, ...p } : d)))

  const exportPdf = async () => {
    const rep = await createReport(`Bar costing · ${event || 'Event'}`, `${r.totalServings} drinks planned · target pour cost ${target}% · ${new Date().toLocaleDateString('en-GB')}`)
    rep.keyValues([
      ['Total spend', eur(r.spend)],
      ['Projected revenue', eur(r.revenue)],
      ['Projected profit', eur(r.profit)],
      ['Shared ice + garnish per drink', eur(r.shared)],
    ])
    rep.heading('Menu pricing')
    rep.table(
      [
        { label: 'Drink', width: 3 },
        { label: 'Pour', width: 1.2, align: 'right' },
        { label: 'Cost', width: 1.3, align: 'right' },
        { label: 'Menu price', width: 1.5, align: 'right' },
        { label: 'Margin', width: 1.6, align: 'right' },
        { label: 'Planned', width: 1.2, align: 'right' },
      ],
      r.rows.map((d) => [d.name, `${d.pour} ml`, eur(d.cost), eur(d.menuPrice), `${eur(d.margin)} (${d.marginPct.toFixed(0)}%)`, String(d.servings)]),
    )
    rep.heading('Shopping list')
    rep.table(
      [
        { label: 'Item', width: 3.5 },
        { label: 'Size', width: 1.2, align: 'right' },
        { label: 'Qty', width: 1, align: 'right' },
        { label: 'Unit', width: 1.2, align: 'right' },
        { label: 'Total', width: 1.4, align: 'right' },
      ],
      [
        ...r.shopping.map((b) => [b.bottle, `${b.ml} ml`, String(b.bottles), eur(b.price), eur(b.cost)]),
        ['Mixers, juices & modifiers', '', '', '', eur(r.extrasTotal)],
        ['Ice', '', '', '', eur(ice)],
        ['Garnish', '', '', '', eur(garnish)],
      ],
      { totals: ['Total', '', '', '', eur(r.spend)] },
    )
    rep.paragraph('Suggested prices = cost per drink ÷ target pour cost, rounded up. Bottle counts are rounded up to whole bottles.', 8.5)
    downloadBlob(await rep.save(), `bar-costing-${slug(event)}.pdf`)
  }

  const exportCsv = () => {
    const rows: (string | number)[][] = [
      ['Drink', 'Bottle', 'Bottle price (EUR)', 'Bottle ml', 'Pour ml', 'Other per drink (EUR)', 'Cost per drink (EUR)', 'Menu price (EUR)', 'Margin (EUR)', 'Margin %', 'Planned servings'],
      ...r.rows.map((d) => [d.name, d.bottle, d.price.toFixed(2), d.ml, d.pour, d.extras.toFixed(2), d.cost.toFixed(2), d.menuPrice.toFixed(2), d.margin.toFixed(2), d.marginPct.toFixed(1), d.servings]),
      [],
      ['Shopping list', 'Size ml', 'Bottles', 'Unit (EUR)', 'Total (EUR)'],
      ...r.shopping.map((b) => [b.bottle, b.ml, b.bottles, b.price.toFixed(2), b.cost.toFixed(2)]),
      ['Mixers & modifiers', '', '', '', r.extrasTotal.toFixed(2)],
      ['Ice', '', '', '', ice.toFixed(2)],
      ['Garnish', '', '', '', garnish.toFixed(2)],
      ['Total spend', '', '', '', r.spend.toFixed(2)],
    ]
    downloadBlob(new Blob([toCsv(rows)], { type: 'text/csv;charset=utf-8' }), `bar-costing-${slug(event)}.csv`)
  }

  return (
    <div className="ws-body">
      <div className="ws-controls">
        <label className="ctrl">
          <span className="ctrl-label">Event name</span>
          <input className="input" value={event} onChange={(e) => setEvent(e.target.value)} maxLength={60} />
        </label>
        <label className="ctrl">
          <span className="ctrl-label">Ice budget (€)</span>
          <NumInput className="input mono" value={ice} onValue={setIce} />
        </label>
        <label className="ctrl">
          <span className="ctrl-label">Garnish budget (€)</span>
          <NumInput className="input mono" value={garnish} onValue={setGarnish} />
        </label>
        <label className="ctrl">
          <span className="ctrl-label">Target pour cost <b>{target}%</b></span>
          <input type="range" min={12} max={40} value={target} onChange={(e) => setTarget(Number(e.target.value))} />
        </label>
        <label className="ctrl">
          <span className="ctrl-label">Round prices to</span>
          <select className="input mono" value={step} onChange={(e) => setStep(Number(e.target.value))}>
            <option value={0.1}>€0.10</option>
            <option value={0.5}>€0.50</option>
            <option value={1}>€1.00</option>
          </select>
        </label>
      </div>

      <div className="edit-table" role="region" aria-label="Drinks" tabIndex={0}>
        <table>
          <thead>
            <tr>
              <th>Drink</th><th>Main bottle</th><th>Bottle €</th><th>Bottle ml</th><th>Pour ml</th><th>Other € / drink</th><th>Planned</th>
              <th className="out">Cost</th><th className="out">Menu price</th><th className="out">Margin</th><th aria-label="Remove" />
            </tr>
          </thead>
          <tbody>
            {r.rows.map((d) => (
              <tr key={d.id}>
                <td><input className="input input-cell" value={d.name} onChange={(e) => upd(d.id, { name: e.target.value })} aria-label="Drink name" /></td>
                <td><input className="input input-cell" value={d.bottle} onChange={(e) => upd(d.id, { bottle: e.target.value })} aria-label="Bottle" /></td>
                <td><NumInput className="input input-cell mono" value={d.price} onValue={(v) => upd(d.id, { price: v })} label="Bottle price" /></td>
                <td><NumInput className="input input-cell mono" value={d.ml} onValue={(v) => upd(d.id, { ml: v })} label="Bottle ml" /></td>
                <td><NumInput className="input input-cell mono" value={d.pour} onValue={(v) => upd(d.id, { pour: v })} label="Pour ml" /></td>
                <td><NumInput className="input input-cell mono" value={d.extras} onValue={(v) => upd(d.id, { extras: v })} label="Other cost per drink" /></td>
                <td><NumInput className="input input-cell mono" value={d.servings} onValue={(v) => upd(d.id, { servings: Math.round(v) })} label="Planned servings" /></td>
                <td className="out mono">{eur(d.cost)}</td>
                <td className="out mono amber-text">{eur(d.menuPrice)}</td>
                <td className="out mono">{d.marginPct.toFixed(0)}%</td>
                <td><button className="row-x" onClick={() => setDrinks((ds) => ds.filter((x) => x.id !== d.id))} aria-label={`Remove ${d.name}`}>✕</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button className="link-btn" onClick={() => setDrinks((ds) => [...ds, { id: nextId++, name: 'New drink', bottle: 'Vodka', price: 18, ml: 700, pour: 50, extras: 0.8, servings: 20 }])}>
        + Add drink
      </button>

      <div className="drinks-stats">
        <div><span className="stat">{eur(r.spend)}</span><span className="stat-label">total spend</span></div>
        <div><span className="stat">{eur(r.revenue)}</span><span className="stat-label">at menu prices</span></div>
        <div><span className="stat amber-text">{eur(r.profit)}</span><span className="stat-label">projected profit</span></div>
      </div>

      <section className="panel">
        <h3 className="panel-h">Shopping list</h3>
        <ul className="shop-list">
          {r.shopping.map((b) => (
            <li key={`${b.bottle}-${b.ml}`}><b>{b.bottles} × {b.bottle}</b><span>{b.ml} ml · {eur(b.cost)}</span></li>
          ))}
          <li><b>Mixers & modifiers</b><span>{eur(r.extrasTotal)}</span></li>
          <li><b>Ice + garnish</b><span>{eur(ice + garnish)} · {eur(r.shared)} per drink</span></li>
        </ul>
      </section>

      <div className="ws-actions row">
        <ProExportButton label="bar costing PDF" onExport={exportPdf} disabled={!drinks.length}>Export PDF</ProExportButton>
        <ProExportButton label="bar costing CSV" onExport={exportCsv} disabled={!drinks.length}>Export CSV</ProExportButton>
      </div>
    </div>
  )
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'event'

const num = (v: string) => Math.max(0, Number(v.replace(',', '.')) || 0)

/** Number field that keeps what you type ("12." or "0,5") while feeding a clean number upstream. */
function NumInput({ value, onValue, className, label }: { value: number; onValue: (n: number) => void; className: string; label?: string }) {
  const [text, setText] = useState(String(value))
  useEffect(() => {
    if (num(text) !== value) setText(String(value))
  }, [value])
  return (
    <input
      className={className}
      inputMode="decimal"
      value={text}
      aria-label={label}
      onChange={(e) => {
        setText(e.target.value)
        onValue(num(e.target.value))
      }}
    />
  )
}
