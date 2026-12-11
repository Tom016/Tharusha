import { useEffect, useRef, useState } from 'react'
import { proConfig } from '../../data/proConfig'
import { activate, LicenseError, type License } from '../../utils/licenseManager'

type Props = { exportLabel?: string; onClose: () => void; onUnlocked: () => void }

export default function UnlockModal({ exportLabel, onClose, onUnlocked }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [key, setKey] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState<License | null>(null)

  useEffect(() => {
    const d = dialog.current
    if (d && !d.open) d.showModal()
    return () => d?.close()
  }, [])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const l = await activate(key)
      setDone(l)
      setTimeout(onUnlocked, 900)
    } catch (err) {
      setError(err instanceof LicenseError ? err.message : 'Couldn’t reach the license server. Check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }

  const plans = [
    { ...proConfig.oneTime, id: 'onetime', best: false },
    { ...proConfig.lifetime, id: 'lifetime', best: true },
  ]

  return (
    <dialog
      ref={dialog}
      className="pro-modal"
      aria-labelledby="pro-modal-title"
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => e.target === dialog.current && onClose()}
    >
      <div className="pro-modal-inner glass">
        <button className="ws-close pro-modal-close" onClick={onClose} aria-label="Close">
          ✕
        </button>
        <span className="pro-badge">PRO</span>
        <h2 id="pro-modal-title" className="display">Unlock Pro Export</h2>
        <p className="dim">
          {exportLabel ? `Your ${exportLabel} is ready. ` : ''}Everything stays in your browser. Pick a pass to download it.
        </p>

        {done ? (
          <p className="verdict good pro-done" role="status">
            {done.tier === 'lifetime' ? '✓ Lifetime Pro activated. Unlimited exports, forever.' : '✓ One-Time Pass activated. 1 Pro export ready.'}
            {exportLabel ? ' Starting your download…' : ''}
          </p>
        ) : (
          <>
            <div className="pro-plans">
              {plans.map((p) => (
                <div key={p.id} className={`pro-plan ${p.best ? 'best' : ''}`}>
                  {p.best && <span className="pro-best">Best Value</span>}
                  <p className="pro-plan-title">{p.title}</p>
                  <p className="pro-price display">{p.price}</p>
                  <p className="pro-plan-blurb">{p.blurb}</p>
                  {p.checkoutUrl ? (
                    <a className={`btn btn-sm ${p.best ? 'btn-amber' : 'btn-ghost'}`} href={p.checkoutUrl} target="_blank" rel="noopener noreferrer">
                      {p.best ? 'Get Lifetime Pro' : 'Buy One-Time Pass'}
                    </a>
                  ) : (
                    <button className={`btn btn-sm ${p.best ? 'btn-amber' : 'btn-ghost'}`} disabled title="Checkout link not configured yet">
                      Checkout opening soon
                    </button>
                  )}
                </div>
              ))}
            </div>
            <p className="dim small pro-legal">
              Secure checkout by Creem. By buying you agree to the <a href="./legal.html#terms" target="_blank" rel="noopener">terms</a> and{' '}
              <a href="./legal.html#refunds" target="_blank" rel="noopener">refund policy</a>.
            </p>

            <form className="pro-key" onSubmit={submit}>
              <label htmlFor="pro-key-input" className="ctrl-label">Already have a key? Enter License Key</label>
              <div className="pro-key-row">
                <input
                  id="pro-key-input"
                  className="input mono"
                  value={key}
                  onChange={(e) => setKey(e.target.value)}
                  placeholder="XXXX-XXXX-XXXX-XXXX"
                  autoComplete="off"
                  spellCheck={false}
                  aria-invalid={!!error}
                  aria-describedby="pro-key-help"
                />
                <button className="btn btn-amber btn-sm" disabled={busy || !key.trim()}>
                  {busy ? 'Checking…' : 'Activate'}
                </button>
              </div>
              <p id="pro-key-help" className={error ? 'err small' : 'dim small'}>
                {error || 'We detect automatically whether it’s a One-Time Pass or Lifetime Pro key. Keys are emailed by Creem after checkout.'}
              </p>
              {proConfig.testMode && (
                <p className="pro-test small">
                  Test mode: try <code>{proConfig.testKeys.oneTime}</code> (one export) or <code>{proConfig.testKeys.lifetime}</code> (lifetime).
                </p>
              )}
            </form>
          </>
        )}
      </div>
    </dialog>
  )
}
