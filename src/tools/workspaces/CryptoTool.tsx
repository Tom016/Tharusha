import { useCallback, useEffect, useState } from 'react'
import DropZone from '../DropZone'
import { formatBytes } from '../util'

const SETS = {
  lower: 'abcdefghijklmnopqrstuvwxyz',
  upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  digits: '0123456789',
  symbols: '!@#$%^&*()-_=+[]{};:,.?/~',
}
const AMBIGUOUS = /[Il1O0o|`'"]/g
type SetKey = keyof typeof SETS

/** Unbiased random integer in [0, max) using rejection sampling. */
function randInt(max: number) {
  const limit = Math.floor(0x1_0000_0000 / max) * max
  const buf = new Uint32Array(1)
  do crypto.getRandomValues(buf)
  while (buf[0] >= limit)
  return buf[0] % max
}

export function generatePassword(length: number, use: Record<SetKey, boolean>, noAmbiguous: boolean) {
  const pools = (Object.keys(SETS) as SetKey[]).filter((k) => use[k]).map((k) => (noAmbiguous ? SETS[k].replace(AMBIGUOUS, '') : SETS[k]))
  if (!pools.length) return ''
  const all = pools.join('')
  // One character from every chosen set, then fill, then shuffle (Fisher–Yates).
  const chars = pools.map((p) => p[randInt(p.length)])
  while (chars.length < length) chars.push(all[randInt(all.length)])
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randInt(i + 1)
    ;[chars[i], chars[j]] = [chars[j], chars[i]]
  }
  return chars.slice(0, length).join('')
}

const toHex = (buf: ArrayBuffer) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('')
type Algo = 'SHA-256' | 'SHA-384' | 'SHA-512' | 'SHA-1'

export default function CryptoTool() {
  return (
    <div className="ws-body crypto-layout">
      <PasswordPanel />
      <HashPanel />
    </div>
  )
}

function PasswordPanel() {
  const [length, setLength] = useState(20)
  const [use, setUse] = useState<Record<SetKey, boolean>>({ lower: true, upper: true, digits: true, symbols: true })
  const [noAmb, setNoAmb] = useState(true)
  const [pw, setPw] = useState('')
  const [copied, setCopied] = useState(false)

  const regen = useCallback(() => {
    setPw(generatePassword(length, use, noAmb))
    setCopied(false)
  }, [length, use, noAmb])
  useEffect(regen, [regen])

  const poolSize = (Object.keys(SETS) as SetKey[]).filter((k) => use[k]).reduce((s, k) => s + (noAmb ? SETS[k].replace(AMBIGUOUS, '') : SETS[k]).length, 0)
  const bits = poolSize ? Math.round(length * Math.log2(poolSize)) : 0
  const strength = bits >= 100 ? ['Excellent', 'good'] : bits >= 72 ? ['Strong', 'good'] : bits >= 50 ? ['Fair', 'warn'] : ['Weak', 'bad']

  const copy = async () => {
    await navigator.clipboard.writeText(pw)
    setCopied(true)
    setTimeout(() => setCopied(false), 1600)
  }

  return (
    <section className="panel" aria-labelledby="pw-h">
      <h3 id="pw-h" className="panel-h">Password generator</h3>
      <div className="pw-out">
        <output className="mono" aria-live="polite">{pw || '—'}</output>
        <div className="pw-btns">
          <button className="btn btn-ghost btn-sm" onClick={regen} aria-label="Generate new password">↻</button>
          <button className="btn btn-primary btn-sm" onClick={copy} disabled={!pw}>{copied ? 'Copied ✓' : 'Copy'}</button>
        </div>
      </div>
      <div className="meter" aria-hidden="true">
        <span className={strength[1]} style={{ width: `${Math.min(100, (bits / 128) * 100)}%` }} />
      </div>
      <p className="small dim">
        <b className={`strength ${strength[1]}`}>{strength[0]}</b> · about {bits} bits of entropy
      </p>
      <label className="ctrl">
        <span className="ctrl-label">Length <b>{length}</b></span>
        <input type="range" min={8} max={64} value={length} onChange={(e) => setLength(Number(e.target.value))} />
      </label>
      <div className="checks">
        {(
          [
            ['upper', 'A–Z'],
            ['lower', 'a–z'],
            ['digits', '0–9'],
            ['symbols', '!@#$'],
          ] as [SetKey, string][]
        ).map(([k, l]) => (
          <label key={k} className="check">
            <input
              type="checkbox"
              checked={use[k]}
              onChange={(e) => {
                const next = { ...use, [k]: e.target.checked }
                if (Object.values(next).some(Boolean)) setUse(next)
              }}
            />
            {l}
          </label>
        ))}
        <label className="check">
          <input type="checkbox" checked={noAmb} onChange={(e) => setNoAmb(e.target.checked)} />
          Avoid look-alikes (l, 1, O, 0)
        </label>
      </div>
    </section>
  )
}

function HashPanel() {
  const [algo, setAlgo] = useState<Algo>('SHA-256')
  const [text, setText] = useState('')
  const [textHash, setTextHash] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [fileHash, setFileHash] = useState('')
  const [busy, setBusy] = useState(false)
  const [expected, setExpected] = useState('')
  const [error, setError] = useState('')
  const [copied, setCopied] = useState('')

  useEffect(() => {
    let live = true
    if (!text) return setTextHash('')
    crypto.subtle.digest(algo, new TextEncoder().encode(text)).then((b) => live && setTextHash(toHex(b)))
    return () => {
      live = false
    }
  }, [text, algo])

  useEffect(() => {
    if (!file) return
    let live = true
    setBusy(true)
    setFileHash('')
    setError('')
    file
      .arrayBuffer()
      .then((buf) => crypto.subtle.digest(algo, buf))
      .then((b) => live && setFileHash(toHex(b)))
      .catch(() => live && setError('This file is too large for your browser to hash in memory.'))
      .finally(() => live && setBusy(false))
    return () => {
      live = false
    }
  }, [file, algo])

  const want = expected.trim().toLowerCase().replace(/^.*?([0-9a-f]{40,128}).*$/s, '$1')
  const match = fileHash && want ? want === fileHash : null

  const copy = async (v: string, id: string) => {
    await navigator.clipboard.writeText(v)
    setCopied(id)
    setTimeout(() => setCopied(''), 1400)
  }

  return (
    <section className="panel" aria-labelledby="hash-h">
      <div className="panel-head">
        <h3 id="hash-h" className="panel-h">Hash &amp; checksum</h3>
        <select className="input input-sm" value={algo} onChange={(e) => setAlgo(e.target.value as Algo)} aria-label="Hash algorithm">
          <option>SHA-256</option>
          <option>SHA-384</option>
          <option>SHA-512</option>
          <option value="SHA-1">SHA-1 (legacy)</option>
        </select>
      </div>

      <label className="ctrl">
        <span className="ctrl-label">Text</span>
        <textarea className="input mono" rows={2} value={text} onChange={(e) => setText(e.target.value)} placeholder="Type or paste text to hash" />
      </label>
      {textHash && (
        <button className="hash-out mono" onClick={() => copy(textHash, 't')} title="Click to copy">
          {textHash}
          <span className="hash-copy">{copied === 't' ? 'Copied ✓' : 'Copy'}</span>
        </button>
      )}

      <DropZone accept="*" label="Verify a download" hint="any file, any size your RAM allows" onFiles={([f]) => setFile(f)} />
      {file && (
        <div className="hash-file">
          <p className="small">
            <b className="file-name">{file.name}</b> <span className="mono dim">· {formatBytes(file.size)}</span>
          </p>
          {busy ? (
            <p className="dim small">Hashing…</p>
          ) : (
            fileHash && (
              <button className="hash-out mono" onClick={() => copy(fileHash, 'f')} title="Click to copy">
                {fileHash}
                <span className="hash-copy">{copied === 'f' ? 'Copied ✓' : 'Copy'}</span>
              </button>
            )
          )}
          <label className="ctrl">
            <span className="ctrl-label">Expected checksum (from the download page)</span>
            <input className="input mono" value={expected} onChange={(e) => setExpected(e.target.value)} placeholder="Paste to compare" spellCheck={false} />
          </label>
          {match !== null && (
            <p className={`verdict ${match ? 'good' : 'bad'}`} role="status">
              {match ? '✓ Match. The file is exactly what the publisher released.' : '✕ No match. Re-download the file, or check you picked the right algorithm.'}
            </p>
          )}
        </div>
      )}
      {error && <p className="err">{error}</p>}
    </section>
  )
}
