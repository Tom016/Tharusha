import { useEffect, useRef, useState } from 'react'
import { deactivate, maskKey } from '../../utils/licenseManager'
import { usePro } from './ProContext'

/** Navbar pill: "Pro Lifetime Active" / "1 Pro Export Ready" with a small manage menu. */
export default function ProStatus() {
  const { license, unlocked, openUnlock } = usePro()
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDoc = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDoc)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  if (!license || !unlocked) {
    return (
      <button className="pro-pill ghost" onClick={openUnlock}>
        <span className="pro-pill-dot" aria-hidden="true" />
        Get Pro
      </button>
    )
  }

  const label = license.tier === 'lifetime' ? 'Pro Lifetime Active' : '1 Pro Export Ready'
  return (
    <div className="pro-status" ref={box}>
      <button className="pro-pill" aria-expanded={open} aria-haspopup="true" onClick={() => setOpen((o) => !o)}>
        <span className="pro-pill-dot" aria-hidden="true" />
        <span className="pro-pill-long">{label}</span>
        <span className="pro-pill-short">{license.tier === 'lifetime' ? 'Pro' : '1 Pro'}</span>
      </button>
      {open && (
        <div className="pro-menu glass" role="menu">
          <p className="pro-menu-title">{license.tier === 'lifetime' ? 'Lifetime Pro' : 'One-Time Pass'}{license.test ? ' · test' : ''}</p>
          <p className="mono dim small">{maskKey(license.licenseKey)}</p>
          <p className="small dim">
            {license.tier === 'lifetime' ? 'Unlimited Pro exports on this browser.' : 'Your next Pro export uses this pass.'}
          </p>
          <button
            role="menuitem"
            className="btn btn-ghost btn-sm"
            onClick={async () => {
              setOpen(false)
              await deactivate()
            }}
          >
            Deactivate on this device
          </button>
        </div>
      )}
    </div>
  )
}

/** Amber export button used by every Pro tool. */
export function ProExportButton({ label, onExport, disabled, children }: { label: string; onExport: () => Promise<void> | void; disabled?: boolean; children: React.ReactNode }) {
  const { unlocked, license, runProExport } = usePro()
  const [busy, setBusy] = useState(false)
  return (
    <button
      className="btn btn-amber btn-sm"
      disabled={disabled || busy}
      onClick={async () => {
        setBusy(true)
        try {
          await runProExport(label, onExport)
        } finally {
          setBusy(false)
        }
      }}
    >
      {children}
      {!unlocked && (
        <svg className="lock" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-label="Pro, locked">
          <path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3" />
        </svg>
      )}
      {unlocked && license?.tier === 'onetime' && <span className="pro-uses">uses pass</span>}
    </button>
  )
}
