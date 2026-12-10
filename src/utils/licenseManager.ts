import { proConfig } from '../data/proConfig'

/**
 * Two-tier Creem license manager for the static tools page.
 * State lives in localStorage so a Lifetime key unlocks instantly on every visit.
 *
 * Honest limit: on a static site this is a client-side gate. Anyone determined can edit localStorage or the
 * bundle. It keeps honest users honest; it is not DRM.
 */

export type License =
  | { tier: 'onetime'; licenseKey: string; instanceId: string; status: 'ready' | 'consumed'; activatedAt: number; test?: boolean }
  | { tier: 'lifetime'; licenseKey: string; instanceId: string; status: 'active'; verifiedAt: number; activatedAt: number; test?: boolean }

const STORAGE_KEY = 'th-tools-pro-license'
const SPENT_KEY = 'th-tools-pro-spent'

type Listener = (l: License | null) => void
const listeners = new Set<Listener>()

export function getLicense(): License | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const l = JSON.parse(raw) as License
    if (l && (l.tier === 'onetime' || l.tier === 'lifetime') && typeof l.licenseKey === 'string') return l
  } catch {
    /* corrupted storage: treat as none */
  }
  return null
}

function setLicense(l: License | null) {
  if (l) localStorage.setItem(STORAGE_KEY, JSON.stringify(l))
  else localStorage.removeItem(STORAGE_KEY)
  listeners.forEach((fn) => fn(l))
}

export function subscribe(fn: Listener) {
  listeners.add(fn)
  const onStorage = (e: StorageEvent) => e.key === STORAGE_KEY && fn(getLicense())
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(fn)
    window.removeEventListener('storage', onStorage)
  }
}

/** True when the visitor may run a Pro export right now. */
export const canExport = (l: License | null = getLicense()) =>
  !!l && ((l.tier === 'lifetime' && l.status === 'active') || (l.tier === 'onetime' && l.status === 'ready'))

export const normalizeKey = (k: string) => k.trim().toUpperCase()
export const maskKey = (k: string) => (k.length <= 8 ? k : `${k.slice(0, 5)}…${k.slice(-4)}`)

// ---- Creem API (through the proxy in live mode) ----------------------------------------

type CreemLicense = {
  product_id?: string
  status?: 'inactive' | 'active' | 'expired' | 'disabled'
  instance?: { id: string; status?: string } | { id: string; status?: string }[] | null
}

export class LicenseError extends Error {
  constructor(message: string, readonly status = 0) {
    super(message)
  }
}

async function creem(path: 'activate' | 'validate' | 'deactivate', body: Record<string, string>): Promise<CreemLicense> {
  if (!proConfig.licenseApiBase) throw new LicenseError('License checks aren’t connected yet. Please try again later.')
  const res = await fetch(`${proConfig.licenseApiBase.replace(/\/$/, '')}/v1/licenses/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (res.ok) return (await res.json()) as CreemLicense
  const msg: Record<number, string> = {
    403: 'This key has reached its activation limit.',
    404: 'That license key wasn’t found. Check for typos.',
    409: 'This key was already deactivated.',
    410: 'This key has expired or was revoked.',
  }
  throw new LicenseError(msg[res.status] ?? `License server error (${res.status}). Please try again.`, res.status)
}

const instanceIdOf = (l: CreemLicense) => {
  const inst = Array.isArray(l.instance) ? l.instance[l.instance.length - 1] : l.instance
  return inst?.id ?? ''
}

const randomId = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, '0')).join('')

function spentKeys(): string[] {
  try {
    return JSON.parse(localStorage.getItem(SPENT_KEY) || '[]')
  } catch {
    return []
  }
}
function markSpent(key: string) {
  localStorage.setItem(SPENT_KEY, JSON.stringify([...new Set([...spentKeys(), key])].slice(-20)))
}

/** Activate a key and detect its tier from the Creem product id (or the built-in test keys). */
export async function activate(rawKey: string): Promise<License> {
  const key = normalizeKey(rawKey)
  if (!key) throw new LicenseError('Enter your license key.')
  if (spentKeys().includes(key)) throw new LicenseError('This One-Time Pass was already used in this browser.')
  const now = Date.now()

  if (proConfig.testMode && (key === proConfig.testKeys.oneTime || key === proConfig.testKeys.lifetime)) {
    await new Promise((r) => setTimeout(r, 450)) // feel like a network round trip
    const l: License =
      key === proConfig.testKeys.oneTime
        ? { tier: 'onetime', licenseKey: key, instanceId: `test-${randomId()}`, status: 'ready', activatedAt: now, test: true }
        : { tier: 'lifetime', licenseKey: key, instanceId: `test-${randomId()}`, status: 'active', verifiedAt: now, activatedAt: now, test: true }
    setLicense(l)
    return l
  }

  if (proConfig.testMode && !proConfig.licenseApiBase) {
    throw new LicenseError(`Test mode: use ${proConfig.testKeys.oneTime} or ${proConfig.testKeys.lifetime}.`)
  }

  const res = await creem('activate', { key, instance_name: `tools-${location.hostname || 'local'}-${randomId().slice(0, 6)}` })
  const instanceId = instanceIdOf(res)
  if (res.status && res.status !== 'active') throw new LicenseError(`This key is ${res.status}.`)
  let l: License
  if (res.product_id === proConfig.oneTime.productId) {
    l = { tier: 'onetime', licenseKey: key, instanceId, status: 'ready', activatedAt: now }
  } else if (res.product_id === proConfig.lifetime.productId) {
    l = { tier: 'lifetime', licenseKey: key, instanceId, status: 'active', verifiedAt: now, activatedAt: now }
  } else {
    // Valid Creem key, but for another product: give the slot back.
    if (instanceId) creem('deactivate', { key, instance_id: instanceId }).catch(() => {})
    throw new LicenseError('This key belongs to a different product.')
  }
  setLicense(l)
  return l
}

/** Call after a successful Pro export. Spends a One-Time Pass; no-op for Lifetime. */
export async function recordExport() {
  const l = getLicense()
  if (!l || l.tier !== 'onetime' || l.status !== 'ready') return
  setLicense({ ...l, status: 'consumed' })
  markSpent(l.licenseKey)
  if (l.test || proConfig.oneTimeSpendMode !== 'deactivate') return
  await creem('deactivate', { key: l.licenseKey, instance_id: l.instanceId }).catch(() => {
    /* already stored as consumed locally; the server call is best effort */
  })
}

/** Remove the key from this browser (and free its Creem activation slot for Lifetime keys). */
export async function deactivate() {
  const l = getLicense()
  setLicense(null)
  if (!l || l.test || !proConfig.licenseApiBase) return
  if (l.tier === 'lifetime' || l.status === 'ready') {
    await creem('deactivate', { key: l.licenseKey, instance_id: l.instanceId }).catch(() => {})
  }
}

/** Silent background re-check of a Lifetime key, at most once per `revalidateHours`. */
export async function revalidateIfDue() {
  const l = getLicense()
  if (!l || l.tier !== 'lifetime' || l.test) return
  if (Date.now() - l.verifiedAt < proConfig.revalidateHours * 3_600_000) return
  if (!proConfig.licenseApiBase) return
  try {
    const res = await creem('validate', { key: l.licenseKey, instance_id: l.instanceId })
    if (res.status === 'active') setLicense({ ...l, verifiedAt: Date.now() })
    else setLicense(null)
  } catch (e) {
    // A definite "no" from Creem removes the key; network trouble keeps it (offline grace).
    if (e instanceof LicenseError && (e.status === 404 || e.status === 410)) setLicense(null)
  }
}
