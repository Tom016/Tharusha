import { useId, useRef, useState } from 'react'

type Props = {
  accept: string
  multiple?: boolean
  label: string
  hint?: string
  onFiles: (files: File[]) => void
}

/** Accessible drag-and-drop zone that doubles as a file picker button. */
export default function DropZone({ accept, multiple, label, hint, onFiles }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)
  const id = useId()

  const take = (list: FileList | null) => {
    if (!list || list.length === 0) return
    const files = Array.from(list).filter((f) => matches(f, accept))
    if (files.length) onFiles(multiple ? files : files.slice(0, 1))
  }

  return (
    <div
      className={`dropzone ${over ? 'is-over' : ''}`}
      onDragOver={(e) => {
        e.preventDefault()
        setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setOver(false)
        take(e.dataTransfer.files)
      }}
    >
      <input
        ref={input}
        id={id}
        type="file"
        accept={accept}
        multiple={multiple}
        className="sr-only"
        onChange={(e) => {
          take(e.target.files)
          e.target.value = ''
        }}
      />
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 16V4M7 9l5-5 5 5" />
        <path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
      </svg>
      <p className="dz-label">{label}</p>
      <p className="dz-hint">
        Drop {multiple ? 'files' : 'a file'} here or{' '}
        <label htmlFor={id} className="dz-browse">
          browse
        </label>
        {hint ? ` · ${hint}` : ''}
      </p>
    </div>
  )
}

function matches(file: File, accept: string) {
  const rules = accept.split(',').map((s) => s.trim().toLowerCase())
  const name = file.name.toLowerCase()
  const type = file.type.toLowerCase()
  return rules.some((r) => {
    if (r.startsWith('.')) return name.endsWith(r)
    if (r.endsWith('/*')) return type.startsWith(r.slice(0, -1))
    if (r === '*/*' || r === '*') return true
    return type === r
  })
}
