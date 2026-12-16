import type { ReactNode } from 'react'
import { IconBack } from './Icons'

interface Props {
  title: string
  subtitle?: string
  onBack?: () => void
  backLabel?: string
  children?: ReactNode
}

/** Fensterleiste oben: Titel, Zurück und Aktionen der aktuellen Ansicht. */
export function Toolbar({ title, subtitle, onBack, backLabel = 'Verlassen', children }: Props) {
  return (
    <header className="toolbar">
      <div className="toolbar-leading">
        {onBack && (
          <button type="button" className="btn btn-plain" onClick={onBack}>
            <IconBack width={18} height={18} />
            {backLabel}
          </button>
        )}
      </div>
      <div className="toolbar-title">
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      <div className="toolbar-trailing">{children}</div>
    </header>
  )
}
