/**
 * Lossless metadata removal: the image data is copied byte for byte and only
 * the metadata blocks are dropped, so there is no re-compression.
 *   JPEG: drops APP1 (EXIF/XMP), APP13 (IPTC), APP3–APP15 except APP14 (Adobe colour), and comments.
 *         Keeps the ICC colour profile. If the photo relies on an EXIF rotation,
 *         a tiny EXIF block holding only the Orientation tag is written back so it stays upright.
 *   PNG:  drops eXIf, tEXt, zTXt, iTXt and tIME chunks.
 *   WebP: drops EXIF and XMP chunks and clears their flags in the VP8X header.
 */
export type StripResult = { bytes: Uint8Array; removed: string[] }

export function stripMetadata(buf: ArrayBuffer, mime: string, orientation = 1): StripResult {
  const u8 = new Uint8Array(buf)
  if (isJpeg(u8)) return stripJpeg(u8, orientation)
  if (isPng(u8)) return stripPng(u8)
  if (isWebp(u8)) return stripWebp(u8)
  throw new Error(`Stripping isn’t supported for ${mime || 'this file type'}. Use JPG, PNG or WebP.`)
}

const isJpeg = (u: Uint8Array) => u[0] === 0xff && u[1] === 0xd8
const isPng = (u: Uint8Array) => u[0] === 0x89 && u[1] === 0x50 && u[2] === 0x4e && u[3] === 0x47
const isWebp = (u: Uint8Array) => ascii(u, 0, 4) === 'RIFF' && ascii(u, 8, 4) === 'WEBP'
const ascii = (u: Uint8Array, at: number, len: number) => String.fromCharCode(...u.subarray(at, at + len))

function concat(parts: Uint8Array[]) {
  const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0))
  let o = 0
  for (const p of parts) {
    out.set(p, o)
    o += p.length
  }
  return out
}

function orientationApp1(orientation: number) {
  // "Exif\0\0" + big-endian TIFF header + IFD0 with one SHORT entry (0x0112 Orientation).
  return new Uint8Array([
    0xff, 0xe1, 0x00, 0x22,
    0x45, 0x78, 0x69, 0x66, 0x00, 0x00,
    0x4d, 0x4d, 0x00, 0x2a, 0x00, 0x00, 0x00, 0x08,
    0x00, 0x01,
    0x01, 0x12, 0x00, 0x03, 0x00, 0x00, 0x00, 0x01, 0x00, orientation & 0xff, 0x00, 0x00,
    0x00, 0x00, 0x00, 0x00,
  ])
}

function stripJpeg(u: Uint8Array, orientation: number): StripResult {
  const parts: Uint8Array[] = [u.subarray(0, 2)]
  const removed = new Set<string>()
  let i = 2
  let wroteOrientation = false
  while (i < u.length) {
    if (u[i] !== 0xff) throw new Error('This JPEG looks damaged.')
    const marker = u[i + 1]
    if (marker === 0xff) {
      i++ // fill byte
      continue
    }
    // Start of scan: everything after is compressed image data, copy as-is.
    if (marker === 0xda || marker === 0xd9) {
      parts.push(u.subarray(i))
      break
    }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      parts.push(u.subarray(i, i + 2))
      i += 2
      continue
    }
    const len = (u[i + 2] << 8) | u[i + 3]
    const seg = u.subarray(i, i + 2 + len)
    const id = ascii(u, i + 4, 12)
    let drop = false
    if (marker === 0xe1) {
      drop = true
      removed.add(id.startsWith('Exif') ? 'EXIF (camera, lens, GPS, dates)' : 'XMP (editing history, ratings)')
    } else if (marker === 0xed) {
      drop = true
      removed.add('IPTC / Photoshop (captions, author, copyright)')
    } else if (marker === 0xe2 && !id.startsWith('ICC_PROFILE')) {
      drop = true
      removed.add('APP2 extras (FlashPix / multi-picture)')
    } else if (marker >= 0xe3 && marker <= 0xef && marker !== 0xee) {
      drop = true
      removed.add('Vendor blocks (maker data)')
    } else if (marker === 0xfe) {
      drop = true
      removed.add('Comments')
    }
    if (!drop) parts.push(seg)
    // Put the orientation back right after JFIF/APP0 (or first thing) so the photo isn't sideways.
    if (!wroteOrientation && orientation > 1 && orientation <= 8 && marker !== 0xe0) {
      parts.splice(parts.length - (drop ? 0 : 1), 0, orientationApp1(orientation))
      wroteOrientation = true
    }
    i += 2 + len
  }
  return { bytes: concat(parts), removed: [...removed] }
}

function stripPng(u: Uint8Array): StripResult {
  const drop = new Set(['eXIf', 'tEXt', 'zTXt', 'iTXt', 'tIME'])
  const parts: Uint8Array[] = [u.subarray(0, 8)]
  const removed = new Set<string>()
  const dv = new DataView(u.buffer, u.byteOffset, u.byteLength)
  let i = 8
  while (i + 8 <= u.length) {
    const len = dv.getUint32(i)
    const type = ascii(u, i + 4, 4)
    const end = i + 12 + len
    if (drop.has(type)) removed.add(type === 'eXIf' ? 'EXIF' : type === 'tIME' ? 'Timestamp' : 'Text chunks (author, software, comments)')
    else parts.push(u.subarray(i, end))
    i = end
    if (type === 'IEND') break
  }
  return { bytes: concat(parts), removed: [...removed] }
}

function stripWebp(u: Uint8Array): StripResult {
  const parts: Uint8Array[] = []
  const removed = new Set<string>()
  const dv = new DataView(u.buffer, u.byteOffset, u.byteLength)
  let i = 12
  while (i + 8 <= u.length) {
    const type = ascii(u, i, 4)
    const len = dv.getUint32(i + 4, true)
    const end = i + 8 + len + (len & 1)
    if (type === 'EXIF') removed.add('EXIF')
    else if (type === 'XMP ') removed.add('XMP')
    else {
      const chunk = u.slice(i, end)
      if (type === 'VP8X') chunk[8] &= ~(0x08 | 0x04) // clear EXIF + XMP flags
      parts.push(chunk)
    }
    i = end
  }
  const body = concat(parts)
  const header = new Uint8Array(12)
  header.set(u.subarray(0, 12))
  new DataView(header.buffer).setUint32(4, body.length + 4, true)
  return { bytes: concat([header, body]), removed: [...removed] }
}
