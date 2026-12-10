// IPv4 helpers. Addresses are unsigned 32-bit numbers.
export const ipToInt = (ip: string): number | null => {
  const m = ip.trim().match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/)
  if (!m) return null
  const o = m.slice(1).map(Number)
  if (o.some((x) => x > 255)) return null
  return ((o[0] << 24) | (o[1] << 16) | (o[2] << 8) | o[3]) >>> 0
}
export const intToIp = (n: number) => [24, 16, 8, 0].map((s) => (n >>> s) & 255).join('.')
export const prefixToMask = (p: number) => (p === 0 ? 0 : (0xffffffff << (32 - p)) >>> 0)
export const maskToPrefix = (mask: number): number | null => {
  const inv = ~mask >>> 0
  if ((inv & (inv + 1)) !== 0) return null // not contiguous
  return 32 - Math.log2(inv + 1)
}
export const toBinary = (n: number) => [24, 16, 8, 0].map((s) => ((n >>> s) & 255).toString(2).padStart(8, '0')).join('.')

/** Parse "192.168.1.10/24", "192.168.1.10 255.255.255.0" or "10.0.0.1" (defaults to /24). */
export function parseCidr(input: string): { ip: number; prefix: number } | { error: string } {
  const s = input.trim()
  const [ipPart, rest] = s.split(/\s*[/\s]\s*/)
  const ip = ipToInt(ipPart ?? '')
  if (ip === null) return { error: 'Enter an IPv4 address like 192.168.1.10/24.' }
  if (rest === undefined || rest === '') return { ip, prefix: 24 }
  if (/^\d{1,2}$/.test(rest)) {
    const p = Number(rest)
    return p <= 32 ? { ip, prefix: p } : { error: 'Prefix must be between /0 and /32.' }
  }
  const mask = ipToInt(rest)
  const p = mask === null ? null : maskToPrefix(mask)
  return p === null ? { error: 'That subnet mask isn’t valid (bits must be contiguous).' } : { ip, prefix: p }
}

export function describe(ip: number, prefix: number) {
  const mask = prefixToMask(prefix)
  const network = (ip & mask) >>> 0
  const broadcast = (network | (~mask >>> 0)) >>> 0
  const size = 2 ** (32 - prefix)
  const usable = prefix >= 31 ? size : Math.max(0, size - 2) // RFC 3021: /31 point-to-point, /32 host
  const first = prefix >= 31 ? network : network + 1
  const last = prefix >= 31 ? broadcast : broadcast - 1
  return { mask, wildcard: ~mask >>> 0, network, broadcast, size, usable, first, last, kind: kindOf(network, prefix) }
}

function inRange(ip: number, cidr: string) {
  const [a, p] = cidr.split('/')
  const m = prefixToMask(Number(p))
  return ((ip & m) >>> 0) === ((ipToInt(a)! & m) >>> 0)
}

export function kindOf(ip: number, prefix = 32) {
  if (inRange(ip, '10.0.0.0/8') || inRange(ip, '172.16.0.0/12') || inRange(ip, '192.168.0.0/16')) return 'Private (RFC 1918)'
  if (inRange(ip, '100.64.0.0/10')) return 'Carrier-grade NAT (RFC 6598)'
  if (inRange(ip, '127.0.0.0/8')) return 'Loopback'
  if (inRange(ip, '169.254.0.0/16')) return 'Link-local (APIPA)'
  if (inRange(ip, '224.0.0.0/4')) return 'Multicast'
  if (prefix < 8 || inRange(ip, '0.0.0.0/8') || inRange(ip, '240.0.0.0/4')) return 'Reserved'
  return 'Public'
}

export function split(network: number, prefix: number, newPrefix: number, limit = 256) {
  const count = 2 ** (newPrefix - prefix)
  const step = 2 ** (32 - newPrefix)
  const out = []
  for (let i = 0; i < Math.min(count, limit); i++) out.push(describe(network + i * step, newPrefix))
  return { count, list: out }
}
