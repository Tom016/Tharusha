// Line-art visuals for each service, animated with CSS only.
export default function Glyph({ kind }: { kind: string }) {
  switch (kind) {
    case 'mesh':
      return (
        <svg viewBox="0 0 200 200" className="glyph" aria-hidden="true">
          <g className="g-lines">
            <path d="M100 40 L46 120 L100 160 L154 120 Z M100 40 L100 160 M46 120 L154 120" />
          </g>
          {[[100, 40], [46, 120], [154, 120], [100, 160], [100, 100]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={i === 4 ? 9 : 6} className="g-node" style={{ animationDelay: `${i * 0.3}s` }} />
          ))}
          <circle cx="100" cy="100" r="62" className="g-ring" />
          <circle cx="100" cy="100" r="84" className="g-ring g-ring-2" />
        </svg>
      )
    case 'chip':
      return (
        <svg viewBox="0 0 200 200" className="glyph" aria-hidden="true">
          <rect x="60" y="60" width="80" height="80" rx="10" className="g-lines" />
          <rect x="80" y="80" width="40" height="40" rx="4" className="g-core" />
          {Array.from({ length: 5 }).map((_, i) => (
            <g key={i} className="g-lines">
              <path d={`M${70 + i * 15} 60 V36 M${70 + i * 15} 140 V164 M60 ${70 + i * 15} H36 M140 ${70 + i * 15} H164`} />
            </g>
          ))}
          <circle cx="100" cy="100" r="6" className="g-node" />
        </svg>
      )
    case 'code':
      return (
        <svg viewBox="0 0 200 200" className="glyph" aria-hidden="true">
          <rect x="30" y="46" width="140" height="108" rx="12" className="g-lines" />
          <path d="M30 68 H170" className="g-lines" />
          <circle cx="44" cy="57" r="3" className="g-node" />
          <circle cx="56" cy="57" r="3" className="g-node" style={{ animationDelay: '.3s' }} />
          <path d="M80 92 L64 110 L80 128 M120 92 L136 110 L120 128 M106 88 L94 132" className="g-core-line" />
        </svg>
      )
    case 'aperture':
      return (
        <svg viewBox="0 0 200 200" className="glyph glyph-spin" aria-hidden="true">
          <circle cx="100" cy="100" r="70" className="g-ring" />
          {Array.from({ length: 6 }).map((_, k) => {
            const a0 = (k / 6) * Math.PI * 2
            const a1 = ((k + 1) / 6) * Math.PI * 2 + 0.35
            const x0 = 100 + Math.cos(a0) * 70
            const y0 = 100 + Math.sin(a0) * 70
            const x1 = 100 + Math.cos(a1) * 27
            const y1 = 100 + Math.sin(a1) * 27
            return <path key={k} d={`M${x0.toFixed(1)} ${y0.toFixed(1)} L${x1.toFixed(1)} ${y1.toFixed(1)}`} className="g-lines" />
          })}
          <circle cx="100" cy="100" r="22" className="g-core" />
          <circle cx="100" cy="100" r="88" className="g-ring g-ring-2" />
        </svg>
      )
    case 'glass':
      return (
        <svg viewBox="0 0 200 200" className="glyph" aria-hidden="true">
          <path d="M56 54 H144 L100 108 Z" className="g-lines" />
          <path d="M70 70 H130 L100 106 Z" className="g-core" />
          <path d="M100 108 V156 M76 158 H124" className="g-lines" />
          <circle cx="128" cy="62" r="10" className="g-node" />
          <path d="M116 40 L132 64" className="g-lines" />
        </svg>
      )
    default:
      return null
  }
}
