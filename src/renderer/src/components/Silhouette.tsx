interface Props {
  path: string
  graticule: string
  /** Nach dem Raten: Name anzeigen und Form einfärben */
  reveal?: { name: string; tone: 'solved' | 'failed' } | null
  label?: string
  className?: string
}

/** Die Länderform auf Kartenpapier: das Herzstück des Spiels. */
export function Silhouette({ path, graticule, reveal, label, className = '' }: Props) {
  return (
    <figure className={`silhouette ${reveal ? `is-${reveal.tone}` : ''} ${className}`}>
      <svg viewBox="0 0 400 400" role="img" aria-label={label ?? (reveal ? `Umriss von ${reveal.name}` : 'Umriss des gesuchten Landes')}>
        <path className="silhouette-grid" d={graticule} />
        <path key={path} className="silhouette-land" d={path} />
      </svg>
      {reveal && (
        <figcaption className="silhouette-caption" aria-live="polite">
          {reveal.name}
        </figcaption>
      )}
    </figure>
  )
}
