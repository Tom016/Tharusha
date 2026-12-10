import { useState } from 'react'
import { describe, intToIp, parseCidr, split, toBinary } from './subnet'

const PRESETS = ['192.168.1.0/24', '10.0.10.0/24', '172.16.0.0/22', '192.168.50.0/26', '10.0.0.0/8']

export default function SubnetPlanner() {
  const [input, setInput] = useState('192.168.1.10/24')
  const parsed = parseCidr(input)
  const ok = !('error' in parsed)
  const info = ok ? describe(parsed.ip, parsed.prefix) : null
  const [newPrefix, setNewPrefix] = useState(26)
  const np = ok ? Math.min(Math.max(newPrefix, parsed.prefix), 30) : newPrefix
  const subnets = ok && info && np > parsed.prefix ? split(info.network, parsed.prefix, np, 64) : null

  const plan = ok && info && parsed.prefix >= 20 && parsed.prefix <= 26 ? lanPlan(info.first, info.last, info.usable) : null

  return (
    <div className="ws-body">
      <label className="ctrl">
        <span className="ctrl-label">IP address with CIDR or mask</span>
        <input className="input mono" value={input} onChange={(e) => setInput(e.target.value)} spellCheck={false} placeholder="192.168.1.10/24 or 192.168.1.10 255.255.255.0" aria-invalid={!ok} />
        <span className="quick-row">
          {PRESETS.map((p) => (
            <button key={p} className="link-btn" onClick={() => setInput(p)}>{p}</button>
          ))}
        </span>
      </label>

      {!ok && <p className="err">{(parsed as { error: string }).error}</p>}

      {ok && info && (
        <>
          <dl className="kv">
            <Item k="Network" v={`${intToIp(info.network)}/${parsed.prefix}`} />
            <Item k="Subnet mask" v={intToIp(info.mask)} />
            <Item k="Wildcard" v={intToIp(info.wildcard)} />
            <Item k="Broadcast" v={parsed.prefix >= 31 ? 'n/a' : intToIp(info.broadcast)} />
            <Item k="Usable hosts" v={info.usable.toLocaleString('en-GB')} />
            <Item k="Host range" v={`${intToIp(info.first)} – ${intToIp(info.last)}`} wide />
            <Item k="Type" v={info.kind} />
            <Item k="Total addresses" v={info.size.toLocaleString('en-GB')} />
          </dl>
          <div className="bin mono small" aria-label="Binary view">
            <div><span>IP</span>{toBinary(parsed.ip)}</div>
            <div><span>Mask</span>{toBinary(info.mask)}</div>
          </div>

          {plan && (
            <section className="panel">
              <h3 className="panel-h">Suggested LAN plan</h3>
              <p className="small dim">A tidy layout for a home or small office on this network. Reserve these in your router before you start.</p>
              <ul className="shop-list">
                {plan.map(([name, range, note]) => (
                  <li key={name}>
                    <b>{name}</b>
                    <span className="mono">{range}{note ? ` · ${note}` : ''}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {parsed.prefix < 30 && (
            <section className="panel">
              <div className="panel-head">
                <h3 className="panel-h">Split into subnets (VLANs)</h3>
                <label className="ctrl-inline">
                  <span className="small dim">New prefix</span>
                  <select className="input input-sm mono" value={np} onChange={(e) => setNewPrefix(Number(e.target.value))}>
                    {Array.from({ length: 30 - parsed.prefix }, (_, i) => parsed.prefix + i + 1).map((p) => (
                      <option key={p} value={p}>/{p} · {2 ** (p - parsed.prefix)} × {Math.max(0, 2 ** (32 - p) - 2)} hosts</option>
                    ))}
                  </select>
                </label>
              </div>
              {subnets && (
                <div className="tag-table" tabIndex={0} role="region" aria-label="Subnets">
                  <table>
                    <thead>
                      <tr><th>#</th><th>Network</th><th>Usable range</th><th>Broadcast</th></tr>
                    </thead>
                    <tbody>
                      {subnets.list.map((s, i) => (
                        <tr key={s.network}>
                          <td>{i + 1}</td>
                          <td className="mono">{intToIp(s.network)}/{np}</td>
                          <td className="mono">{intToIp(s.first)} – {intToIp(s.last)}</td>
                          <td className="mono">{intToIp(s.broadcast)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {subnets.count > subnets.list.length && <p className="small dim pad">…and {subnets.count - subnets.list.length} more.</p>}
                </div>
              )}
            </section>
          )}
        </>
      )}
    </div>
  )
}

function Item({ k, v, wide }: { k: string; v: string; wide?: boolean }) {
  return (
    <div className={wide ? 'wide' : ''}>
      <dt>{k}</dt>
      <dd className="mono">{v}</dd>
    </div>
  )
}

function lanPlan(first: number, last: number, usable: number): [string, string, string][] {
  const at = (n: number) => intToIp(first + n)
  const r = (a: number, b: number) => `${at(a)} – ${at(Math.min(b, usable - 1))}`
  // Scales the familiar /24 layout (1, 2–19, 20–49, 50–199, 200–254) to the network size.
  const f = (x: number) => Math.max(1, Math.round((usable * x) / 254))
  return [
    ['Gateway / router', at(0), 'first usable'],
    ['Network gear', r(1, f(19) - 1), 'switches, APs, NAS, Proxmox'],
    ['Static servers & printers', r(f(19), f(49) - 1), 'reserve by MAC'],
    ['DHCP pool', r(f(49), f(199) - 1), 'phones, laptops, guests'],
    ['IoT / cameras', r(f(199), usable - 2), 'or move to its own VLAN'],
    ['Spare', intToIp(last), 'keep one free'],
  ]
}
