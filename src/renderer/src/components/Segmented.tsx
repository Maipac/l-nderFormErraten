import { useId } from 'react'

interface Option<T> {
  value: T
  label: string
}

interface Props<T> {
  legend: string
  hint?: string
  options: Option<T>[]
  value: T
  disabled?: boolean
  onChange: (v: T) => void
}

/** Segmentierte Auswahl aus echten Radio-Buttons: Pfeiltasten und Screenreader funktionieren automatisch. */
export function Segmented<T extends string | number | null>({ legend, hint, options, value, disabled, onChange }: Props<T>) {
  const name = useId()
  return (
    <fieldset className="setting" disabled={disabled}>
      <legend className="setting-legend">{legend}</legend>
      <div className="segmented">
        {options.map((o) => (
          <label key={String(o.value)} className="segment">
            <input type="radio" name={name} checked={o.value === value} onChange={() => onChange(o.value)} />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
      {hint && <p className="setting-hint">{hint}</p>}
    </fieldset>
  )
}
