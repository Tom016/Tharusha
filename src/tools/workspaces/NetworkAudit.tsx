import { useState } from 'react'
import { createReport } from '../pro/pdfReport'
import { ProExportButton } from '../pro/ProStatus'
import { downloadBlob } from '../util'

type Vlan = { id: number; vid: string; name: string; subnet: string; purpose: string }
type Device = { id: number; name: string; type: string; ip: string; location: string; notes: string }

const CHECKS = [
  { id: 'creds', label: 'Default admin passwords changed on router, switches and APs' },
  { id: 'fw', label: 'Router / firewall firmware is current' },
  { id: 'wpa', label: 'Wi-Fi uses WPA3 or WPA2-AES (no WEP, no TKIP)' },
  { id: 'wps', label: 'WPS is disabled' },
  { id: 'upnp', label: 'UPnP disabled, or limited to specific devices' },
  { id: 'remote', label: 'Remote admin from the internet is off (VPN only)' },
  { id: 'guest', label: 'Guest Wi-Fi is isolated from the main LAN' },
  { id: 'iot', label: 'IoT / cameras on their own VLAN or network' },
  { id: 'ports', label: 'No unnecessary port forwards' },
  { id: 'dns', label: 'DNS filtering (e.g. Pi-hole, NextDNS) or secure DNS in place' },
  { id: 'backup', label: 'Router / firewall config backed up offline' },
  { id: 'mfa', label: 'MFA on admin accounts (ISP portal, cloud controllers, NAS)' },
  { id: 'nas', label: 'NAS / server backups follow 3-2-1 and are tested' },
  { id: 'ups', label: 'Core gear on a UPS' },
] as const

let uid = 100
const today = () => new Date().toISOString().slice(0, 10)

export default function NetworkAudit() {
  const [meta, setMeta] = useState({ client: '', site: '', date: today(), auditor: 'Tharusha Fernando' })
  const [core, setCore] = useState({ isp: '', wan: '', router: '', firmware: '', firewall: '', switches: '', aps: '', ssids: '' })
  const [vlans, setVlans] = useState<Vlan[]>([
    { id: 1, vid: '1', name: 'LAN', subnet: '192.168.1.0/24', purpose: 'Trusted devices' },
    { id: 2, vid: '20', name: 'IoT', subnet: '192.168.20.0/24', purpose: 'Smart home, TVs, cameras' },
    { id: 3, vid: '30', name: 'Guest', subnet: '192.168.30.0/24', purpose: 'Visitors, internet only' },
  ])
  const [devices, setDevices] = useState<Device[]>([{ id: 1, name: 'Main router', type: 'Router', ip: '192.168.1.1', location: 'Hallway', notes: '' }])
  const [checks, setChecks] = useState<Record<string, boolean>>({})
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [summary, setSummary] = useState('')

  const passed = CHECKS.filter((c) => checks[c.id]).length
  const score = Math.round((passed / CHECKS.length) * 100)
  const grade = score >= 85 ? ['Strong', 'good'] : score >= 60 ? ['Fair', 'warn'] : ['Needs work', 'bad']

  const exportPdf = async () => {
    const rep = await createReport(
      `Network audit · ${meta.client || 'Client'}`,
      `${meta.site ? meta.site + ' · ' : ''}${new Date(meta.date + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })} · prepared by ${meta.auditor || '-'}`,
    )
    rep.keyValues([
      ['Security score', `${score}% · ${grade[0]} (${passed}/${CHECKS.length} checks pass)`],
      ['Open actions', String(CHECKS.length - passed)],
    ])
    if (summary.trim()) {
      rep.heading('Summary')
      rep.paragraph(summary)
    }
    rep.heading('Internet & core equipment')
    rep.keyValues([
      ['ISP / plan', core.isp],
      ['WAN / public IP type', core.wan],
      ['Router model', core.router],
      ['Firmware', core.firmware],
      ['Firewall', core.firewall],
      ['Switches', core.switches],
      ['Access points', core.aps],
      ['Wi-Fi networks (SSID · security)', core.ssids],
    ])
    rep.heading('VLANs & subnets')
    rep.table(
      [{ label: 'VLAN', width: 0.8 }, { label: 'Name', width: 1.6 }, { label: 'Subnet', width: 2 }, { label: 'Purpose', width: 3.2 }],
      vlans.map((v) => [v.vid, v.name, v.subnet, v.purpose]),
    )
    rep.heading('Devices')
    rep.table(
      [{ label: 'Device', width: 2.2 }, { label: 'Type', width: 1.4 }, { label: 'IP', width: 1.6 }, { label: 'Location', width: 1.4 }, { label: 'Notes', width: 2.4 }],
      devices.map((d) => [d.name, d.type, d.ip, d.location, d.notes]),
    )
    rep.heading('Security checklist')
    rep.checklist(CHECKS.map((c) => ({ label: c.label, ok: !!checks[c.id], note: notes[c.id]?.trim() || undefined })))
    rep.paragraph('This report reflects the configuration observed on the audit date. Re-run the checklist after firmware updates or network changes.', 8.5)
    downloadBlob(await rep.save(), `network-audit-${(meta.client || 'client').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${meta.date}.pdf`)
  }

  const coreFields: [keyof typeof core, string, string][] = [
    ['isp', 'ISP / plan', 'TIM FTTH 1 Gbps'],
    ['wan', 'WAN / public IP', 'Dynamic IPv4, CGNAT?'],
    ['router', 'Router / gateway', 'UniFi Cloud Gateway Ultra'],
    ['firmware', 'Firmware version', '4.0.6'],
    ['firewall', 'Firewall', 'OPNsense on Proxmox'],
    ['switches', 'Switches', 'USW Lite 8 PoE'],
    ['aps', 'Access points', '2 × U6 Lite'],
    ['ssids', 'Wi-Fi networks', 'Casa (WPA3), Casa-IoT (WPA2), Ospiti (guest)'],
  ]

  return (
    <div className="ws-body">
      <div className="ws-controls">
        {(
          [
            ['client', 'Client'],
            ['site', 'Site / address'],
            ['auditor', 'Prepared by'],
          ] as const
        ).map(([k, l]) => (
          <label key={k} className="ctrl">
            <span className="ctrl-label">{l}</span>
            <input className="input" value={meta[k]} onChange={(e) => setMeta({ ...meta, [k]: e.target.value })} maxLength={80} />
          </label>
        ))}
        <label className="ctrl">
          <span className="ctrl-label">Audit date</span>
          <input className="input" type="date" value={meta.date} onChange={(e) => setMeta({ ...meta, date: e.target.value || today() })} />
        </label>
      </div>

      <section className="panel">
        <h3 className="panel-h">Internet & core equipment</h3>
        <div className="ws-controls">
          {coreFields.map(([k, l, ph]) => (
            <label key={k} className="ctrl">
              <span className="ctrl-label">{l}</span>
              <input className="input" value={core[k]} placeholder={ph} onChange={(e) => setCore({ ...core, [k]: e.target.value })} maxLength={140} />
            </label>
          ))}
        </div>
      </section>

      <RowEditor
        title="VLANs & subnets"
        cols={[['vid', 'VLAN', 'mono narrow'], ['name', 'Name', ''], ['subnet', 'Subnet', 'mono'], ['purpose', 'Purpose', '']]}
        rows={vlans}
        setRows={setVlans}
        blank={() => ({ id: uid++, vid: '', name: '', subnet: '', purpose: '' })}
        addLabel="+ Add VLAN"
      />
      <RowEditor
        title="Devices"
        cols={[['name', 'Device', ''], ['type', 'Type', ''], ['ip', 'IP', 'mono'], ['location', 'Location', ''], ['notes', 'Notes', '']]}
        rows={devices}
        setRows={setDevices}
        blank={() => ({ id: uid++, name: '', type: '', ip: '', location: '', notes: '' })}
        addLabel="+ Add device"
      />

      <section className="panel">
        <div className="panel-head">
          <h3 className="panel-h">Security checklist</h3>
          <span className={`savings ${grade[1] === 'good' ? 'good' : 'bad'}`}>{score}% · {grade[0]}</span>
        </div>
        <div className="meter" aria-hidden="true"><span className={grade[1]} style={{ width: `${score}%` }} /></div>
        <ul className="audit-checks">
          {CHECKS.map((c) => (
            <li key={c.id}>
              <label className="check">
                <input type="checkbox" checked={!!checks[c.id]} onChange={(e) => setChecks({ ...checks, [c.id]: e.target.checked })} />
                {c.label}
              </label>
              <input className="input input-sm" placeholder="Note (optional)" value={notes[c.id] ?? ''} onChange={(e) => setNotes({ ...notes, [c.id]: e.target.value })} maxLength={160} aria-label={`Note for: ${c.label}`} />
            </li>
          ))}
        </ul>
      </section>

      <label className="ctrl">
        <span className="ctrl-label">Summary for the client (optional)</span>
        <textarea className="input" rows={3} value={summary} onChange={(e) => setSummary(e.target.value)} maxLength={1200} placeholder="Overall the network is in good shape. Priority actions: …" />
      </label>

      <div className="ws-actions row">
        <ProExportButton label="network audit PDF" onExport={exportPdf}>Export PDF report</ProExportButton>
        <span className="small dim">{devices.length} devices · {vlans.length} VLANs · {CHECKS.length - passed} open actions</span>
      </div>
    </div>
  )
}

function RowEditor<T extends { id: number }>({
  title,
  cols,
  rows,
  setRows,
  blank,
  addLabel,
}: {
  title: string
  cols: [keyof T & string, string, string][]
  rows: T[]
  setRows: (fn: (r: T[]) => T[]) => void
  blank: () => T
  addLabel: string
}) {
  return (
    <section className="panel">
      <h3 className="panel-h">{title}</h3>
      <div className="edit-table" role="region" aria-label={title} tabIndex={0}>
        <table>
          <thead>
            <tr>{cols.map(([, l]) => <th key={l}>{l}</th>)}<th aria-label="Remove" /></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                {cols.map(([k, l, cls]) => (
                  <td key={k} className={cls.includes('narrow') ? 'narrow' : ''}>
                    <input
                      className={`input input-cell ${cls}`}
                      value={String(r[k] ?? '')}
                      aria-label={l}
                      maxLength={120}
                      onChange={(e) => setRows((all) => all.map((x) => (x.id === r.id ? { ...x, [k]: e.target.value } : x)))}
                    />
                  </td>
                ))}
                <td><button className="row-x" onClick={() => setRows((all) => all.filter((x) => x.id !== r.id))} aria-label="Remove row">✕</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button className="link-btn" onClick={() => setRows((all) => [...all, blank()])}>{addLabel}</button>
    </section>
  )
}
