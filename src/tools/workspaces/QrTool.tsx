import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { downloadBlob } from '../util'

type Mode = 'url' | 'wifi' | 'text'
type Ecc = 'L' | 'M' | 'Q' | 'H'

// Wi-Fi QR payload format (ZXing): special characters must be backslash-escaped.
const esc = (s: string) => s.replace(/([\;,:"])/g, '\\$1')

export function wifiPayload(ssid: string, password: string, security: 'WPA' | 'WEP' | 'nopass', hidden: boolean) {
  const parts = [`T:${security}`, `S:${esc(ssid)}`]
  if (security !== 'nopass') parts.push(`P:${esc(password)}`)
  if (hidden) parts.push('H:true')
  return `WIFI:${parts.join(';')};;`
}

export default function QrTool() {
  const [mode, setMode] = useState<Mode>('url')
  const [url, setUrl] = useState('https://')
  const [text, setText] = useState('')
  const [ssid, setSsid] = useState('')
  const [pass, setPass] = useState('')
  const [security, setSecurity] = useState<'WPA' | 'WEP' | 'nopass'>('WPA')
  const [hidden, setHidden] = useState(false)
  const [showPass, setShowPass] = useState(false)
  const [ecc, setEcc] = useState<Ecc>('M')
  const [fg, setFg] = useState('#0a0a0c')
  const [bg, setBg] = useState('#ffffff')
  const [size, setSize] = useState(1024)
  const [svg, setSvg] = useState('')
  const [error, setError] = useState('')

  const payload =
    mode === 'url' ? (url.trim() === 'https://' ? '' : url.trim()) : mode === 'text' ? text : ssid ? wifiPayload(ssid, pass, security, hidden) : ''

  useEffect(() => {
    if (!payload) {
      setSvg('')
      setError('')
      return
    }
    let live = true
    QRCode.toString(payload, { type: 'svg', errorCorrectionLevel: ecc, margin: 2, color: { dark: fg, light: bg } })
      .then((s) => live && (setSvg(s), setError('')))
      .catch(() => live && (setSvg(''), setError('Too much data for one QR code. Shorten it or lower the error correction.')))
    return () => {
      live = false
    }
  }, [payload, ecc, fg, bg])

  const fileBase = mode === 'wifi' ? `wifi-${ssid.replace(/[^\w-]+/g, '_') || 'network'}` : 'qr-code'

  const downloadPng = async () => {
    const dataUrl = await QRCode.toDataURL(payload, { errorCorrectionLevel: ecc, margin: 2, width: size, color: { dark: fg, light: bg } })
    downloadBlob(await (await fetch(dataUrl)).blob(), `${fileBase}.png`)
  }

  const lowContrast = contrast(fg, bg) < 3

  return (
    <div className="ws-body qr-layout">
      <div className="qr-form">
        <div className="seg seg-lg" role="tablist" aria-label="QR content type">
          {(['url', 'wifi', 'text'] as Mode[]).map((m) => (
            <button key={m} role="tab" aria-selected={mode === m} className={mode === m ? 'on' : ''} onClick={() => setMode(m)}>
              {m === 'url' ? 'URL' : m === 'wifi' ? 'Wi-Fi login' : 'Text'}
            </button>
          ))}
        </div>

        {mode === 'url' && (
          <label className="ctrl">
            <span className="ctrl-label">Link</span>
            <input className="input" type="url" inputMode="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://example.com" />
          </label>
        )}
        {mode === 'text' && (
          <label className="ctrl">
            <span className="ctrl-label">Text</span>
            <textarea className="input" rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder="Anything: a note, a phone number, a menu…" />
          </label>
        )}
        {mode === 'wifi' && (
          <>
            <label className="ctrl">
              <span className="ctrl-label">Network name (SSID)</span>
              <input className="input" value={ssid} onChange={(e) => setSsid(e.target.value)} placeholder="Home-5G" autoComplete="off" />
            </label>
            <div className="ctrl">
              <span className="ctrl-label">Security</span>
              <div className="seg" role="radiogroup" aria-label="Security">
                {(
                  [
                    ['WPA', 'WPA / WPA2 / WPA3'],
                    ['WEP', 'WEP'],
                    ['nopass', 'Open'],
                  ] as const
                ).map(([v, l]) => (
                  <button key={v} role="radio" aria-checked={security === v} className={security === v ? 'on' : ''} onClick={() => setSecurity(v)}>
                    {l}
                  </button>
                ))}
              </div>
            </div>
            {security !== 'nopass' && (
              <label className="ctrl">
                <span className="ctrl-label">Password</span>
                <span className="input-group">
                  <input className="input" type={showPass ? 'text' : 'password'} value={pass} onChange={(e) => setPass(e.target.value)} autoComplete="off" />
                  <button className="link-btn" onClick={() => setShowPass((s) => !s)}>{showPass ? 'Hide' : 'Show'}</button>
                </span>
              </label>
            )}
            <label className="check">
              <input type="checkbox" checked={hidden} onChange={(e) => setHidden(e.target.checked)} />
              Hidden network
            </label>
          </>
        )}

        <details className="qr-more">
          <summary>Style &amp; export options</summary>
          <div className="ws-controls">
            <div className="ctrl">
              <span className="ctrl-label">Error correction</span>
              <div className="seg" role="radiogroup" aria-label="Error correction">
                {(['L', 'M', 'Q', 'H'] as Ecc[]).map((l) => (
                  <button key={l} role="radio" aria-checked={ecc === l} className={ecc === l ? 'on' : ''} onClick={() => setEcc(l)}>
                    {l}
                  </button>
                ))}
              </div>
            </div>
            <label className="ctrl color">
              <span className="ctrl-label">Foreground</span>
              <input type="color" value={fg} onChange={(e) => setFg(e.target.value)} />
            </label>
            <label className="ctrl color">
              <span className="ctrl-label">Background</span>
              <input type="color" value={bg} onChange={(e) => setBg(e.target.value)} />
            </label>
            <label className="ctrl">
              <span className="ctrl-label">PNG size <b>{size}px</b></span>
              <input type="range" min={256} max={2048} step={64} value={size} onChange={(e) => setSize(Number(e.target.value))} />
            </label>
          </div>
          {lowContrast && <p className="err small">Low contrast: some phones may fail to scan this.</p>}
        </details>
      </div>

      <div className="qr-preview">
        <div className="qr-canvas" style={{ background: bg }}>
          {svg ? <div dangerouslySetInnerHTML={{ __html: svg }} role="img" aria-label="QR code preview" /> : <p className="dim">{error || 'Your QR code appears here.'}</p>}
        </div>
        {mode === 'wifi' && ssid && <p className="dim small center">Guests scan this to join “{ssid}” without typing the password.</p>}
        <div className="ws-actions row center">
          <button className="btn btn-primary btn-sm" disabled={!svg} onClick={downloadPng}>Download PNG</button>
          <button className="btn btn-ghost btn-sm" disabled={!svg} onClick={() => downloadBlob(new Blob([svg], { type: 'image/svg+xml' }), `${fileBase}.svg`)}>
            Download SVG
          </button>
        </div>
      </div>
    </div>
  )
}

function lum(hex: string) {
  const n = parseInt(hex.slice(1), 16)
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
}
function contrast(a: string, b: string) {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}
