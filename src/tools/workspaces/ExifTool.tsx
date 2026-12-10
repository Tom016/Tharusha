import { useEffect, useState } from 'react'
import exifr from 'exifr'
import DropZone from '../DropZone'
import { stripMetadata } from './stripMetadata'
import { baseName, downloadBlob, extOf, formatBytes } from '../util'

type Tags = Record<string, unknown>

const fmtDate = (v: unknown) => (v instanceof Date && !isNaN(+v) ? v.toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : undefined)
const fmtExposure = (v: unknown) => (typeof v === 'number' ? (v >= 1 ? `${v}s` : `1/${Math.round(1 / v)}s`) : undefined)
const str = (v: unknown) => (v === undefined || v === null || v === '' ? undefined : String(v))

function summary(t: Tags) {
  const camera = [str(t.Make), str(t.Model)].filter(Boolean).join(' ').replace(/^(\w+) \1/i, '$1')
  return [
    { label: 'Camera', value: camera || undefined },
    { label: 'Lens', value: str(t.LensModel) ?? str(t.Lens) },
    { label: 'Focal length', value: typeof t.FocalLength === 'number' ? `${t.FocalLength} mm${t.FocalLengthIn35mmFormat ? ` (${t.FocalLengthIn35mmFormat} mm eq.)` : ''}` : undefined },
    { label: 'Aperture', value: typeof t.FNumber === 'number' ? `ƒ/${t.FNumber}` : undefined },
    { label: 'Shutter', value: fmtExposure(t.ExposureTime) },
    { label: 'ISO', value: str(t.ISO) },
    { label: 'Taken', value: fmtDate(t.DateTimeOriginal) ?? fmtDate(t.CreateDate) },
    { label: 'Software', value: str(t.Software) },
    { label: 'Size', value: t.ExifImageWidth ? `${t.ExifImageWidth}×${t.ExifImageHeight}` : t.ImageWidth ? `${t.ImageWidth}×${t.ImageHeight}` : undefined },
  ].filter((r) => r.value)
}

function display(v: unknown): string {
  if (v instanceof Date) return fmtDate(v) ?? ''
  if (v instanceof Uint8Array || ArrayBuffer.isView(v)) return `‹${(v as Uint8Array).byteLength} bytes›`
  if (Array.isArray(v)) return v.length > 12 ? `[${v.slice(0, 12).join(', ')}, …]` : `[${v.join(', ')}]`
  if (typeof v === 'object' && v !== null) return JSON.stringify(v).slice(0, 160)
  return String(v)
}

export default function ExifTool() {
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string>('')
  const [tags, setTags] = useState<Tags | null>(null)
  const [gps, setGps] = useState<{ latitude: number; longitude: number } | null>(null)
  const [error, setError] = useState('')
  const [stripped, setStripped] = useState<{ blob: Blob; removed: string[] } | null>(null)
  const [showAll, setShowAll] = useState(false)

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview) }, [preview])

  const load = async ([f]: File[]) => {
    setFile(f)
    setTags(null)
    setGps(null)
    setError('')
    setStripped(null)
    setShowAll(false)
    setPreview(URL.createObjectURL(f))
    try {
      const t = (await exifr.parse(f, { tiff: true, exif: true, gps: true, iptc: true, xmp: true, icc: false, interop: false, mergeOutput: true, translateValues: true, reviveValues: true })) as Tags | undefined
      setTags(t ?? {})
      const g = await exifr.gps(f).catch(() => undefined)
      if (g && Number.isFinite(g.latitude) && Number.isFinite(g.longitude)) setGps(g)
    } catch {
      setTags({})
    }
  }

  const strip = async () => {
    if (!file) return
    setError('')
    try {
      const orientation = await exifr.orientation(file).catch(() => 1)
      const { bytes, removed } = stripMetadata(await file.arrayBuffer(), file.type, orientation ?? 1)
      const blob = new Blob([bytes as BlobPart], { type: file.type || 'image/jpeg' })
      setStripped({ blob, removed })
    } catch (e) {
      setError((e as Error).message)
    }
  }

  const rows = tags ? summary(tags) : []
  const allTags = tags ? Object.entries(tags).filter(([k]) => !['latitude', 'longitude'].includes(k)) : []
  const canStrip = file && ['jpg', 'jpeg', 'png', 'webp'].includes(extOf(file.name))

  return (
    <div className="ws-body">
      <DropZone accept="image/jpeg,image/png,image/webp,image/heic,image/heif,image/tiff,.heic,.heif,.jpg,.jpeg,.png,.webp,.tif,.tiff" label="Drop a photo to inspect" hint="JPG, PNG, WebP, HEIC, TIFF" onFiles={load} />

      {file && (
        <div className="exif-grid">
          <div className="exif-preview">
            <img src={preview} alt="" onError={(e) => ((e.target as HTMLImageElement).style.visibility = 'hidden')} />
            <p className="img-name" title={file.name}>{file.name}</p>
            <p className="mono dim">{formatBytes(file.size)}</p>
          </div>
          <div className="exif-data">
            {tags === null ? (
              <p className="dim">Reading metadata…</p>
            ) : allTags.length === 0 ? (
              <p className="ok-note">No EXIF metadata found. This photo is already clean.</p>
            ) : (
              <>
                {gps ? (
                  <div className="gps-alert">
                    <b>⚠ Location embedded.</b> Anyone with this file can see where it was taken:{' '}
                    <a href={`https://www.openstreetmap.org/?mlat=${gps.latitude}&mlon=${gps.longitude}#map=15/${gps.latitude}/${gps.longitude}`} target="_blank" rel="noopener noreferrer">
                      {gps.latitude.toFixed(5)}, {gps.longitude.toFixed(5)} ↗
                    </a>
                  </div>
                ) : (
                  <p className="ok-note">No GPS location in this photo.</p>
                )}
                <dl className="kv">
                  {rows.map((r) => (
                    <div key={r.label}>
                      <dt>{r.label}</dt>
                      <dd>{r.value}</dd>
                    </div>
                  ))}
                </dl>
                <button className="link-btn" onClick={() => setShowAll((s) => !s)} aria-expanded={showAll}>
                  {showAll ? 'Hide' : 'Show'} all {allTags.length} tags
                </button>
                {showAll && (
                  <div className="tag-table" role="region" aria-label="All metadata tags" tabIndex={0}>
                    <table>
                      <tbody>
                        {allTags.map(([k, v]) => (
                          <tr key={k}>
                            <th scope="row">{k}</th>
                            <td>{display(v)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}

            <div className="ws-actions">
              {stripped ? (
                <>
                  <button className="btn btn-primary btn-sm" onClick={() => downloadBlob(stripped.blob, `${baseName(file.name)}-clean.${extOf(file.name) || 'jpg'}`)}>
                    Download clean copy · {formatBytes(stripped.blob.size)}
                  </button>
                  <p className="ok-note">
                    {stripped.removed.length ? `Removed: ${stripped.removed.join(', ')}.` : 'Nothing to remove.'} Pixels untouched, no re-compression.
                  </p>
                </>
              ) : (
                <button className="btn btn-primary btn-sm" disabled={!canStrip} onClick={strip}>
                  Strip all metadata
                </button>
              )}
              {!canStrip && <p className="dim small">Stripping works on JPG, PNG and WebP. Convert HEIC/TIFF with the Image Optimizer first.</p>}
              {error && <p className="err">{error}</p>}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
