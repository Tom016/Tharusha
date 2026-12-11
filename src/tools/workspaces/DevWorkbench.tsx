import { useEffect, useMemo, useState } from 'react'

type Tab = 'json' | 'encode' | 'jwt' | 'hash'
const TABS: { id: Tab; label: string }[] = [
  { id: 'json', label: 'JSON' },
  { id: 'encode', label: 'Base64 & URL' },
  { id: 'jwt', label: 'JWT Inspector' },
  { id: 'hash', label: 'SHA-256 & UUID' },
]

export default function DevWorkbench() {
  const [tab, setTab] = useState<Tab>('json')
  return (
    <div className="ws-body">
      <div className="seg seg-lg wb-tabs" role="tablist" aria-label="Workbench tools">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            id={`wb-tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls={`wb-panel-${t.id}`}
            className={tab === t.id ? 'on' : ''}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div className="panel" role="tabpanel" id={`wb-panel-${tab}`} aria-labelledby={`wb-tab-${tab}`}>
        {tab === 'json' && <JsonPanel />}
        {tab === 'encode' && <EncodePanel />}
        {tab === 'jwt' && <JwtPanel />}
        {tab === 'hash' && <HashUuidPanel />}
      </div>
      <p className="ws-note">Everything runs in this tab with built-in browser APIs. Nothing you paste is sent anywhere.</p>
    </div>
  )
}

/* ---------- shared bits ---------- */

function useCopy() {
  const [copied, setCopied] = useState<string | null>(null)
  const copy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(key)
      setTimeout(() => setCopied((c) => (c === key ? null : c)), 1400)
    } catch {
      /* clipboard blocked: the text stays selectable */
    }
  }
  return { copied, copy }
}

const utf8 = new TextEncoder()
const fromUtf8 = new TextDecoder('utf-8', { fatal: true })

export function bytesToBase64(bytes: Uint8Array, urlSafe = false) {
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  const b64 = btoa(bin)
  return urlSafe ? b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : b64
}

export function base64ToBytes(input: string) {
  let s = input.trim().replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/')
  if (/[^A-Za-z0-9+/=]/.test(s)) throw new Error('Contains characters that are not Base64.')
  s = s.replace(/=+$/, '')
  if (s.length % 4 === 1) throw new Error('Length is not valid Base64.')
  s += '='.repeat((4 - (s.length % 4)) % 4)
  const bin = atob(s)
  return Uint8Array.from(bin, (c) => c.charCodeAt(0))
}

/** Line and column for a JSON.parse error, across Chrome, Firefox and Safari message formats. */
export function jsonErrorWhere(text: string, message: string) {
  const lc = /line (\d+) column (\d+)/i.exec(message)
  if (lc) return { line: Number(lc[1]), col: Number(lc[2]) }
  const pos = /position (\d+)/i.exec(message)
  if (!pos) return null
  const before = text.slice(0, Number(pos[1]))
  const lines = before.split('\n')
  return { line: lines.length, col: lines[lines.length - 1].length + 1 }
}

/* ---------- JSON ---------- */

const SAMPLE_JSON = '{"service":"homelab","nodes":[{"name":"pve-01","vlan":20,"online":true},{"name":"nas","vlan":30,"online":false}]}'

function JsonPanel() {
  const [text, setText] = useState(SAMPLE_JSON)
  const [indent, setIndent] = useState<'2' | '4' | 'tab'>('2')
  const [sortKeys, setSortKeys] = useState(false)
  const { copied, copy } = useCopy()

  const result = useMemo(() => {
    if (!text.trim()) return { ok: null as null | boolean, msg: 'Paste JSON to validate it.' }
    try {
      const value = JSON.parse(text)
      const kind = Array.isArray(value) ? `array of ${value.length}` : value === null ? 'null' : typeof value
      return { ok: true, msg: `Valid JSON · ${kind} · ${utf8.encode(text).length.toLocaleString()} bytes`, value }
    } catch (e) {
      const m = e instanceof Error ? e.message : String(e)
      const where = jsonErrorWhere(text, m)
      return { ok: false, msg: where && !/line \d+ column/i.test(m) ? `Invalid JSON at line ${where.line}, column ${where.col}: ${m}` : `Invalid JSON: ${m}` }
    }
  }, [text])

  const sorter = (_k: string, v: unknown) =>
    sortKeys && v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)))
      : v

  const pretty = () => {
    if (result.ok) setText(JSON.stringify(result.value, sorter, indent === 'tab' ? '\t' : Number(indent)))
  }
  const minify = () => {
    if (result.ok) setText(JSON.stringify(result.value, sorter))
  }

  return (
    <>
      <div className="panel-head">
        <span className="panel-h">Pretty-print, minify & validate</span>
        <div className="seg" role="radiogroup" aria-label="Indent">
          {(['2', '4', 'tab'] as const).map((i) => (
            <button key={i} role="radio" aria-checked={indent === i} className={indent === i ? 'on' : ''} onClick={() => setIndent(i)}>
              {i === 'tab' ? 'Tab' : `${i} sp`}
            </button>
          ))}
        </div>
      </div>
      <textarea
        className="input mono wb-area"
        spellCheck={false}
        value={text}
        onChange={(e) => setText(e.target.value)}
        aria-label="JSON input"
        rows={12}
      />
      <p className={`verdict ${result.ok === false ? 'bad' : result.ok ? 'good' : ''}`} role="status">
        {result.msg}
      </p>
      <div className="ws-actions row">
        <button className="btn btn-primary btn-sm" onClick={pretty} disabled={!result.ok}>Pretty-print</button>
        <button className="btn btn-ghost btn-sm" onClick={minify} disabled={!result.ok}>Minify</button>
        <button className="btn btn-ghost btn-sm" onClick={() => copy('json', text)} disabled={!text}>{copied === 'json' ? 'Copied ✓' : 'Copy'}</button>
        <button className="btn btn-ghost btn-sm" onClick={() => setText('')} disabled={!text}>Clear</button>
        <label className="check">
          <input type="checkbox" checked={sortKeys} onChange={(e) => setSortKeys(e.target.checked)} />
          Sort keys A→Z
        </label>
      </div>
    </>
  )
}

/* ---------- Base64 & URL ---------- */

type Codec = 'b64' | 'b64url' | 'url'
const CODECS: { id: Codec; label: string }[] = [
  { id: 'b64', label: 'Base64' },
  { id: 'b64url', label: 'Base64URL' },
  { id: 'url', label: 'URL encode' },
]

export function encodeText(codec: Codec, dir: 'enc' | 'dec', input: string): string {
  if (codec === 'url') {
    if (dir === 'enc') return encodeURIComponent(input)
    return decodeURIComponent(input.replace(/\+/g, ' '))
  }
  if (dir === 'enc') return bytesToBase64(utf8.encode(input), codec === 'b64url')
  const bytes = base64ToBytes(input)
  try {
    return fromUtf8.decode(bytes)
  } catch {
    throw new Error(`Decoded ${bytes.length} bytes of binary data (not UTF-8 text).`)
  }
}

function EncodePanel() {
  const [codec, setCodec] = useState<Codec>('b64')
  const [dir, setDir] = useState<'enc' | 'dec'>('enc')
  const [input, setInput] = useState('Ciao, Roma! ☕ 100% local')
  const { copied, copy } = useCopy()

  const out = useMemo(() => {
    if (!input) return { ok: true, text: '' }
    try {
      return { ok: true, text: encodeText(codec, dir, input) }
    } catch (e) {
      return { ok: false, text: e instanceof Error ? e.message : 'Could not decode that input.' }
    }
  }, [codec, dir, input])

  const swap = () => {
    if (!out.ok) return
    setInput(out.text)
    setDir((d) => (d === 'enc' ? 'dec' : 'enc'))
  }

  return (
    <>
      <div className="panel-head wb-wrap">
        <div className="seg" role="radiogroup" aria-label="Encoding">
          {CODECS.map((c) => (
            <button key={c.id} role="radio" aria-checked={codec === c.id} className={codec === c.id ? 'on' : ''} onClick={() => setCodec(c.id)}>
              {c.label}
            </button>
          ))}
        </div>
        <div className="seg" role="radiogroup" aria-label="Direction">
          <button role="radio" aria-checked={dir === 'enc'} className={dir === 'enc' ? 'on' : ''} onClick={() => setDir('enc')}>Encode</button>
          <button role="radio" aria-checked={dir === 'dec'} className={dir === 'dec' ? 'on' : ''} onClick={() => setDir('dec')}>Decode</button>
        </div>
      </div>
      <label className="ctrl">
        <span className="ctrl-label">Input <b>{input.length.toLocaleString()} chars</b></span>
        <textarea className="input mono wb-area sm" spellCheck={false} value={input} onChange={(e) => setInput(e.target.value)} rows={5} />
      </label>
      <label className="ctrl">
        <span className="ctrl-label">Output {out.ok && <b>{out.text.length.toLocaleString()} chars</b>}</span>
        <textarea className={`input mono wb-area sm ${out.ok ? '' : 'is-bad'}`} readOnly value={out.text} rows={5} aria-invalid={!out.ok} />
      </label>
      <div className="ws-actions row">
        <button className="btn btn-primary btn-sm" onClick={() => copy('enc', out.text)} disabled={!out.ok || !out.text}>{copied === 'enc' ? 'Copied ✓' : 'Copy output'}</button>
        <button className="btn btn-ghost btn-sm" onClick={swap} disabled={!out.ok || !out.text}>⇅ Use output as input</button>
      </div>
      <p className="small dim">Text is handled as UTF-8, so accents and emoji survive the round trip. Base64URL drops padding, as JWTs do.</p>
    </>
  )
}

/* ---------- JWT ---------- */

const SAMPLE_JWT =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkRlbW8gVXNlciIsInJvbGUiOiJhZG1pbiIsImlhdCI6MTc2NzIyNTYwMCwiZXhwIjoxODkzNDU2MDAwfQ.c2lnbmF0dXJlLW5vdC12ZXJpZmllZA'

export function decodeJwt(token: string) {
  const parts = token.trim().replace(/^Bearer\s+/i, '').split('.')
  if (parts.length < 2 || parts.length > 3) throw new Error('A JWT has three parts separated by dots (header.payload.signature).')
  const part = (s: string, name: string) => {
    try {
      return JSON.parse(fromUtf8.decode(base64ToBytes(s))) as Record<string, unknown>
    } catch {
      throw new Error(`The ${name} isn’t valid Base64URL-encoded JSON.`)
    }
  }
  return { header: part(parts[0], 'header'), payload: part(parts[1], 'payload'), signature: parts[2] ?? '' }
}

const TIME_CLAIMS: Record<string, string> = { iat: 'Issued at', nbf: 'Not before', exp: 'Expires', auth_time: 'Authenticated' }

function JwtPanel() {
  const [token, setToken] = useState(SAMPLE_JWT)
  const [now, setNow] = useState(() => Date.now())
  const { copied, copy } = useCopy()
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 15000)
    return () => clearInterval(t)
  }, [])

  const res = useMemo(() => {
    if (!token.trim()) return null
    try {
      return { ok: true as const, ...decodeJwt(token) }
    } catch (e) {
      return { ok: false as const, msg: e instanceof Error ? e.message : 'Could not decode that token.' }
    }
  }, [token])

  const times = res?.ok
    ? Object.entries(TIME_CLAIMS)
        .filter(([k]) => typeof res.payload[k] === 'number')
        .map(([k, label]) => ({ k, label, date: new Date((res.payload[k] as number) * 1000) }))
    : []
  const exp = res?.ok && typeof res.payload.exp === 'number' ? (res.payload.exp as number) * 1000 : null
  const nbf = res?.ok && typeof res.payload.nbf === 'number' ? (res.payload.nbf as number) * 1000 : null
  const status = exp == null ? null : now >= exp ? 'expired' : nbf && now < nbf ? 'not yet valid' : 'valid'

  return (
    <>
      <div className="panel-head">
        <span className="panel-h">Header & payload viewer</span>
        {status && (
          <span className={`savings ${status === 'valid' ? 'good' : 'bad'}`}>
            {status === 'valid' ? `Valid for ${relTime(exp! - now)}` : status === 'expired' ? `Expired ${relTime(now - exp!)} ago` : 'Not yet valid'}
          </span>
        )}
      </div>
      <textarea
        className="input mono wb-area sm"
        spellCheck={false}
        value={token}
        onChange={(e) => setToken(e.target.value)}
        rows={4}
        aria-label="JWT"
        placeholder="Paste a token (with or without “Bearer ”)"
      />
      {res && !res.ok && <p className="verdict bad">{res.msg}</p>}
      {res?.ok && (
        <>
          <div className="wb-jwt">
            <div className="ctrl">
              <span className="ctrl-label">Header <b>{String(res.header.alg ?? '?')}</b></span>
              <pre className="wb-pre jwt-h">{JSON.stringify(res.header, null, 2)}</pre>
            </div>
            <div className="ctrl">
              <span className="ctrl-label">
                Payload
                <button className="link-btn" onClick={() => copy('jwt', JSON.stringify(res.payload, null, 2))}>{copied === 'jwt' ? 'Copied ✓' : 'Copy'}</button>
              </span>
              <pre className="wb-pre jwt-p">{JSON.stringify(res.payload, null, 2)}</pre>
            </div>
          </div>
          {times.length > 0 && (
            <dl className="kv">
              {times.map((t) => (
                <div key={t.k}>
                  <dt>{t.label} · {t.k}</dt>
                  <dd>{t.date.toLocaleString()}</dd>
                </div>
              ))}
            </dl>
          )}
          <p className="small dim">
            Signature ({res.signature.length} chars) is shown but <b>not verified</b>: checking it needs the issuer’s secret or public key.
            Decoding happens locally, but treat live production tokens like passwords anyway.
          </p>
        </>
      )}
    </>
  )
}

function relTime(ms: number) {
  const s = Math.round(ms / 1000)
  if (s < 90) return `${s} s`
  const m = Math.round(s / 60)
  if (m < 90) return `${m} min`
  const h = Math.round(m / 60)
  if (h < 48) return `${h} h`
  return `${Math.round(h / 24)} days`
}

/* ---------- SHA-256 & UUID ---------- */

type Algo = 'SHA-256' | 'SHA-384' | 'SHA-512' | 'SHA-1'

export function uuidv4() {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  const b = crypto.getRandomValues(new Uint8Array(16))
  b[6] = (b[6] & 0x0f) | 0x40
  b[8] = (b[8] & 0x3f) | 0x80
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

function HashUuidPanel() {
  const [text, setText] = useState('hello world')
  const [algo, setAlgo] = useState<Algo>('SHA-256')
  const [fmt, setFmt] = useState<'hex' | 'b64'>('hex')
  const [digest, setDigest] = useState('')
  const [count, setCount] = useState(5)
  const [upper, setUpper] = useState(false)
  const [hyphens, setHyphens] = useState(true)
  const [uuids, setUuids] = useState<string[]>(() => Array.from({ length: 5 }, uuidv4))
  const { copied, copy } = useCopy()

  useEffect(() => {
    let live = true
    crypto.subtle.digest(algo, utf8.encode(text)).then((buf) => {
      if (!live) return
      const bytes = new Uint8Array(buf)
      setDigest(fmt === 'hex' ? Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('') : bytesToBase64(bytes))
    })
    return () => {
      live = false
    }
  }, [text, algo, fmt])

  const shown = uuids.map((u) => {
    const v = hyphens ? u : u.replace(/-/g, '')
    return upper ? v.toUpperCase() : v
  })

  return (
    <div className="crypto-layout wb-split">
      <div className="panel-stack">
        <div className="panel-head wb-wrap">
          <span className="panel-h">Text hash</span>
          <div className="seg" role="radiogroup" aria-label="Algorithm">
            {(['SHA-256', 'SHA-384', 'SHA-512', 'SHA-1'] as Algo[]).map((a) => (
              <button key={a} role="radio" aria-checked={algo === a} className={algo === a ? 'on' : ''} onClick={() => setAlgo(a)}>
                {a.replace('SHA-', '')}
              </button>
            ))}
          </div>
        </div>
        <textarea className="input mono wb-area sm" spellCheck={false} value={text} onChange={(e) => setText(e.target.value)} rows={4} aria-label="Text to hash" />
        <div className="seg" role="radiogroup" aria-label="Digest format">
          <button role="radio" aria-checked={fmt === 'hex'} className={fmt === 'hex' ? 'on' : ''} onClick={() => setFmt('hex')}>Hex</button>
          <button role="radio" aria-checked={fmt === 'b64'} className={fmt === 'b64' ? 'on' : ''} onClick={() => setFmt('b64')}>Base64</button>
        </div>
        <button className="hash-out mono" onClick={() => copy('hash', digest)} aria-label={`${algo} digest, click to copy`}>
          {digest}
          <span className="hash-copy">{copied === 'hash' ? 'Copied ✓' : `${algo} · click to copy`}</span>
        </button>
        {algo === 'SHA-1' && <p className="small amber-text">SHA-1 is broken for security uses. Fine for legacy checksums only.</p>}
        <p className="small dim">Hashes the UTF-8 bytes exactly as typed, including trailing spaces and newlines. For files, use the Password & SHA-256 tool.</p>
      </div>
      <div className="panel-stack">
        <div className="panel-head">
          <span className="panel-h">UUID v4</span>
          <div className="stepper" aria-label="How many UUIDs">
            <button onClick={() => setCount((c) => Math.max(1, c - 1))} disabled={count <= 1} aria-label="Fewer">−</button>
            <output className="mono">{count}</output>
            <button onClick={() => setCount((c) => Math.min(50, c + 1))} disabled={count >= 50} aria-label="More">+</button>
          </div>
        </div>
        <pre className="wb-pre wb-uuids" aria-label="Generated UUIDs">{shown.join('\n')}</pre>
        <div className="checks">
          <label className="check">
            <input type="checkbox" checked={upper} onChange={(e) => setUpper(e.target.checked)} />
            Uppercase
          </label>
          <label className="check">
            <input type="checkbox" checked={hyphens} onChange={(e) => setHyphens(e.target.checked)} />
            Hyphens
          </label>
        </div>
        <div className="ws-actions row">
          <button className="btn btn-primary btn-sm" onClick={() => setUuids(Array.from({ length: count }, uuidv4))}>Generate {count}</button>
          <button className="btn btn-ghost btn-sm" onClick={() => copy('uuid', shown.join('\n'))}>{copied === 'uuid' ? 'Copied ✓' : 'Copy all'}</button>
        </div>
        <p className="small dim">122 random bits each from <span className="mono">crypto.randomUUID()</span>, the browser’s secure random source.</p>
      </div>
    </div>
  )
}
