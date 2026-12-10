import { useMemo, useState } from 'react'

// Rough, honest numbers: sustained package power under gaming/all-core load, and a relative
// performance index used only to compare CPU vs GPU balance.
const CPUS = [
  { id: 'entry', label: 'Entry 6-core · Ryzen 5 7600 / i5-14400', watts: 90, score: 60 },
  { id: 'mid', label: 'Mid 6–8-core · Ryzen 5 9600X / i5-14600K', watts: 150, score: 78 },
  { id: 'x3d', label: 'Gaming X3D · Ryzen 7 7800X3D / 9800X3D', watts: 120, score: 100 },
  { id: 'high', label: 'High 8–12-core · Ryzen 9 9900X / Core Ultra 7 265K', watts: 200, score: 88 },
  { id: 'flag', label: 'Flagship 16+ core · Ryzen 9 9950X / i9-14900K', watts: 250, score: 92 },
] as const

const GPUS = [
  { id: 'igpu', label: 'Integrated graphics only', watts: 0, score: 8 },
  { id: 'b580', label: 'Intel Arc B580', watts: 190, score: 42 },
  { id: '4060', label: 'RTX 4060 / RTX 5060', watts: 145, score: 40 },
  { id: '7700xt', label: 'RX 7700 XT / RTX 4060 Ti', watts: 245, score: 52 },
  { id: '5070', label: 'RTX 5070 / RTX 4070 Super', watts: 250, score: 64 },
  { id: '9070xt', label: 'RX 9070 XT / RTX 5070 Ti', watts: 304, score: 78 },
  { id: '4080', label: 'RTX 5080 / RTX 4080 Super', watts: 360, score: 90 },
  { id: '4090', label: 'RTX 4090', watts: 450, score: 100 },
  { id: '5090', label: 'RTX 5090', watts: 575, score: 124 },
] as const

const COOLING = [
  { id: 'air', label: 'Air cooler', watts: 4 },
  { id: 'aio240', label: '240 mm AIO', watts: 10 },
  { id: 'aio360', label: '360 mm AIO', watts: 14 },
  { id: 'custom', label: 'Custom loop', watts: 25 },
] as const

const PSU_SIZES = [450, 550, 650, 750, 850, 1000, 1200, 1300, 1600]

type Res = '1080p' | '1440p' | '4K'
// How much of the GPU's work a CPU must keep up with at each resolution (lower res = more CPU-bound).
const RES_LOAD: Record<Res, number> = { '1080p': 1.15, '1440p': 0.85, '4K': 0.55 }

export function estimate(cpu: string, gpu: string, ram: number, ddr5: boolean, nvme: number, sata: number, hdd: number, cooling: string, fans: number, rgb: boolean) {
  const c = CPUS.find((x) => x.id === cpu)!
  const g = GPUS.find((x) => x.id === gpu)!
  const cool = COOLING.find((x) => x.id === cooling)!
  const parts = [
    { label: 'CPU (load)', w: c.watts },
    { label: 'Graphics card', w: g.watts },
    { label: 'Motherboard & chipset', w: 50 },
    { label: `RAM · ${ram} stick${ram === 1 ? '' : 's'}`, w: ram * (ddr5 ? 6 : 4) },
    { label: 'Storage', w: nvme * 7 + sata * 4 + hdd * 9 },
    { label: `Cooling & ${fans} fans`, w: cool.watts + fans * 3 },
    { label: 'USB, RGB & peripherals', w: rgb ? 25 : 12 },
  ]
  const total = parts.reduce((s, p) => s + p.w, 0)
  // 25–30% headroom for GPU/CPU transient spikes; flagship GPUs spike harder, so use the top of the range.
  const headroom = g.watts >= 350 ? 1.3 : 1.25
  const need = total * headroom
  const psu = PSU_SIZES.find((s) => s >= need) ?? 1600
  const balance = (['1080p', '1440p', '4K'] as Res[]).map((res) => {
    const ratio = (g.score * RES_LOAD[res]) / c.score
    const verdict = g.id === 'igpu' ? 'gpu' : ratio > 1.15 ? 'cpu' : ratio < 0.55 ? 'gpu' : 'ok'
    return { res, ratio, verdict }
  })
  return { parts, total, need, psu, headroom, balance, atx31: g.watts >= 250 }
}

export default function PcPower() {
  const [cpu, setCpu] = useState('x3d')
  const [gpu, setGpu] = useState('5070')
  const [ram, setRam] = useState(2)
  const [ddr5, setDdr5] = useState(true)
  const [nvme, setNvme] = useState(1)
  const [sata, setSata] = useState(0)
  const [hdd, setHdd] = useState(0)
  const [cooling, setCooling] = useState('aio240')
  const [fans, setFans] = useState(4)
  const [rgb, setRgb] = useState(true)

  const r = useMemo(() => estimate(cpu, gpu, ram, ddr5, nvme, sata, hdd, cooling, fans, rgb), [cpu, gpu, ram, ddr5, nvme, sata, hdd, cooling, fans, rgb])
  const max = Math.max(...r.parts.map((p) => p.w), 1)


  return (
    <div className="ws-body drinks-layout">
      <div className="drinks-form">
        <label className="ctrl">
          <span className="ctrl-label">CPU</span>
          <select className="input" value={cpu} onChange={(e) => setCpu(e.target.value)}>
            {CPUS.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
        </label>
        <label className="ctrl">
          <span className="ctrl-label">Graphics card</span>
          <select className="input" value={gpu} onChange={(e) => setGpu(e.target.value)}>
            {GPUS.map((g) => <option key={g.id} value={g.id}>{g.label} {g.watts ? `· ${g.watts} W` : ''}</option>)}
          </select>
        </label>
        <div className="ws-controls">
          <Count label="RAM sticks" v={ram} set={setRam} maxV={8} />
          <Count label="NVMe SSDs" v={nvme} set={setNvme} maxV={6} />
          <Count label="SATA SSDs" v={sata} set={setSata} maxV={8} />
          <Count label="Hard drives" v={hdd} set={setHdd} maxV={10} />
          <Count label="Case fans" v={fans} set={setFans} maxV={12} />
        </div>
        <label className="ctrl">
          <span className="ctrl-label">CPU cooling</span>
          <select className="input" value={cooling} onChange={(e) => setCooling(e.target.value)}>
            {COOLING.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
        </label>
        <div className="checks">
          <label className="check"><input type="checkbox" checked={ddr5} onChange={(e) => setDdr5(e.target.checked)} /> DDR5 memory</label>
          <label className="check"><input type="checkbox" checked={rgb} onChange={(e) => setRgb(e.target.checked)} /> RGB / extra USB devices</label>
        </div>
      </div>

      <div className="drinks-out">
        <div className="drinks-stats">
          <div><span className="stat">{Math.round(r.total)}<small> W</small></span><span className="stat-label">estimated load</span></div>
          <div><span className="stat">{Math.round(r.need)}<small> W</small></span><span className="stat-label">with {Math.round((r.headroom - 1) * 100)}% headroom</span></div>
          <div><span className="stat cyan-text">{r.psu}<small> W</small></span><span className="stat-label">recommended PSU</span></div>
        </div>
        <ul className="power-bars">
          {r.parts.map((p) => (
            <li key={p.label}>
              <span>{p.label}</span>
              <span className="bar"><span style={{ width: `${(p.w / max) * 100}%` }} /></span>
              <span className="mono">{p.w} W</span>
            </li>
          ))}
        </ul>
        <section className="panel">
          <h3 className="panel-h">CPU / GPU balance</h3>
          <ul className="balance">
            {r.balance.map((b) => (
              <li key={b.res} className={b.verdict}>
                <b>{b.res}</b>
                <span>
                  {b.verdict === 'ok' ? 'Balanced pairing' : b.verdict === 'cpu' ? 'CPU may hold the GPU back (lower FPS ceiling in fast games)' : 'GPU is the limit, which is normal here; lower settings to gain FPS'}
                </span>
              </li>
            ))}
          </ul>
        </section>
        <p className="small dim">
          {r.atx31 ? 'Pick an ATX 3.1 PSU with a native 12V-2x6 cable for this card. ' : ''}Aim for 80 PLUS Gold or better. Estimates
          use typical gaming/all-core loads, not lab measurements.
        </p>
      </div>

      <a className="drinks-cta cyan" href="./index.html#services">
        <span className="eyebrow">Custom PC builds · Rome</span>
        <span className="drinks-cta-text">Want it built, cable-managed and stress-tested for you? I spec, build and tune it end to end.</span>
        <span className="drinks-cta-link">See PC building →</span>
      </a>
    </div>
  )
}

function Count({ label, v, set, maxV }: { label: string; v: number; set: (n: number) => void; maxV: number }) {
  return (
    <div className="ctrl">
      <span className="ctrl-label">{label}</span>
      <div className="stepper">
        <button onClick={() => set(Math.max(0, v - 1))} aria-label={`Fewer ${label}`} disabled={v <= 0}>−</button>
        <output className="mono">{v}</output>
        <button onClick={() => set(Math.min(maxV, v + 1))} aria-label={`More ${label}`} disabled={v >= maxV}>+</button>
      </div>
    </div>
  )
}
