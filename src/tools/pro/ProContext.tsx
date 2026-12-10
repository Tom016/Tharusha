import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { canExport, getLicense, recordExport, revalidateIfDue, subscribe, type License } from '../../utils/licenseManager'
import UnlockModal from './UnlockModal'

type Ctx = {
  license: License | null
  unlocked: boolean
  /** Run a Pro export. Opens the unlock modal first when needed; spends a One-Time Pass after success. */
  runProExport: (label: string, fn: () => Promise<void> | void) => Promise<void>
  openUnlock: () => void
}

const ProCtx = createContext<Ctx | null>(null)

export function ProProvider({ children }: { children: ReactNode }) {
  const [license, setLicense] = useState<License | null>(getLicense)
  const [modal, setModal] = useState<{ label?: string } | null>(null)
  const pending = useRef<(() => Promise<void> | void) | null>(null)

  useEffect(() => {
    const off = subscribe(setLicense)
    revalidateIfDue()
    return off
  }, [])

  const execute = useCallback(async (fn: () => Promise<void> | void) => {
    await fn()
    await recordExport()
  }, [])

  const runProExport = useCallback(
    async (label: string, fn: () => Promise<void> | void) => {
      if (canExport(getLicense())) return execute(fn)
      pending.current = fn
      setModal({ label })
    },
    [execute],
  )

  const onUnlocked = useCallback(async () => {
    setModal(null)
    const fn = pending.current
    pending.current = null
    if (fn && canExport(getLicense())) await execute(fn)
  }, [execute])

  const value = useMemo<Ctx>(
    () => ({ license, unlocked: canExport(license), runProExport, openUnlock: () => setModal({}) }),
    [license, runProExport],
  )

  return (
    <ProCtx.Provider value={value}>
      {children}
      {modal && (
        <UnlockModal
          exportLabel={modal.label}
          onClose={() => {
            pending.current = null
            setModal(null)
          }}
          onUnlocked={onUnlocked}
        />
      )}
    </ProCtx.Provider>
  )
}

export function usePro() {
  const c = useContext(ProCtx)
  if (!c) throw new Error('usePro must be used inside ProProvider')
  return c
}
