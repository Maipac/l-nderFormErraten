import { useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { findExact, searchCountries, type Country } from '../../../shared/countries'

interface Props {
  disabled?: boolean
  guessed: Set<string>
  onGuess: (country: Country) => void
}

/** Eingabefeld mit Vorschlagsliste (ARIA-Combobox, komplett per Tastatur bedienbar). */
export function GuessInput({ disabled, guessed, onGuess }: Props) {
  const [text, setText] = useState('')
  const [active, setActive] = useState(0)
  const [open, setOpen] = useState(false)
  const [hint, setHint] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const listId = useId()
  const hintId = useId()

  const suggestions = useMemo(() => searchCountries(text, 7), [text])
  const showList = open && suggestions.length > 0 && !disabled

  function submit(country?: Country) {
    const c = country ?? (showList ? suggestions[active] : undefined) ?? findExact(text)
    if (!c) {
      setHint(text.trim() ? `„${text.trim()}“ kennen wir nicht. Wähle ein Land aus der Liste.` : 'Tippe zuerst einen Ländernamen ein.')
      return
    }
    if (guessed.has(c.id)) {
      setHint(`${c.name} hast du schon geraten.`)
      return
    }
    onGuess(c)
    setText('')
    setHint(null)
    setOpen(false)
    setActive(0)
    inputRef.current?.focus()
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown' && suggestions.length) {
      e.preventDefault()
      setOpen(true)
      setActive((a) => (a + 1) % suggestions.length)
    } else if (e.key === 'ArrowUp' && suggestions.length) {
      e.preventDefault()
      setActive((a) => (a - 1 + suggestions.length) % suggestions.length)
    } else if (e.key === 'Enter') {
      e.preventDefault()
      submit()
    } else if (e.key === 'Escape') {
      setOpen(false)
    }
  }

  return (
    <div className="guess-input">
      <div className="guess-row">
        <div className="combo">
          <input
            ref={inputRef}
            className="field"
            type="text"
            role="combobox"
            aria-label="Land"
            aria-expanded={showList}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={showList ? `${listId}-${active}` : undefined}
            aria-describedby={hint ? hintId : undefined}
            placeholder="Land eingeben …"
            autoComplete="off"
            spellCheck={false}
            autoFocus
            disabled={disabled}
            value={text}
            onChange={(e) => {
              setText(e.target.value)
              setActive(0)
              setOpen(true)
              setHint(null)
            }}
            onFocus={() => setOpen(true)}
            onBlur={() => setOpen(false)}
            onKeyDown={onKeyDown}
          />
          <ul id={listId} role="listbox" className="suggestions" hidden={!showList} aria-label="Vorschläge">
            {suggestions.map((c, i) => {
              const used = guessed.has(c.id)
              return (
                <li
                  key={c.id}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={i === active}
                  aria-disabled={used}
                  className={`suggestion ${i === active ? 'is-active' : ''} ${used ? 'is-used' : ''}`}
                  onMouseDown={(e) => e.preventDefault()}
                  // nur echte Mausbewegung markiert – sonst würde die stillstehende Maus beim Aufklappen einen Eintrag wählen
                  onMouseMove={() => i !== active && setActive(i)}
                  onClick={() => submit(c)}
                >
                  <span>{c.name}</span>
                  {used && <span className="suggestion-note">schon geraten</span>}
                </li>
              )
            })}
          </ul>
        </div>
        <button type="button" className="btn btn-primary" disabled={disabled} onClick={() => submit()}>
          Raten
        </button>
      </div>
      <p id={hintId} className="field-hint" role="status">
        {hint}
      </p>
    </div>
  )
}
