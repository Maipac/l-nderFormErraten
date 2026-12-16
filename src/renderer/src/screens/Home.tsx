import { useEffect, useId, useState, type RefObject } from 'react'
import { COUNTRIES, poolFor } from '../../../shared/countries'
import { IconBroadcast, IconChevron, IconJoin, IconPerson } from '../components/Icons'
import { Silhouette } from '../components/Silhouette'

interface Props {
  name: string
  nameRef: RefObject<HTMLInputElement | null>
  nameError: boolean
  notice: string | null
  busy: boolean
  onName: (n: string) => void
  onSolo: () => void
  onHost: () => void
  onJoin: () => void
}

const teaser = poolFor('leicht')
const pick = () => teaser[Math.floor(Math.random() * teaser.length)]

export function Home({ name, nameRef, nameError, notice, busy, onName, onSolo, onHost, onJoin }: Props) {
  const [country, setCountry] = useState(pick)
  const nameId = useId()
  const errId = useId()

  // Wechselnde Länderform als Vorgeschmack (bei „Bewegung reduzieren“ bleibt sie stehen)
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const t = setInterval(() => setCountry(pick()), 4500)
    return () => clearInterval(t)
  }, [])

  return (
    <main className="home">
      <section className="home-hero" aria-hidden>
        <Silhouette path={country.path} graticule={country.graticule} className="home-silhouette" />
      </section>

      <section className="home-panel">
        <header>
          <h1 className="wordmark">Länderform</h1>
          <p className="tagline">
            Erkennst du ein Land an seinen Umrissen? {COUNTRIES.length} Länder warten – alleine oder gegen deine Freunde
            im selben Netzwerk.
          </p>
        </header>

        {notice && (
          <p className="banner" role="alert">
            {notice}
          </p>
        )}

        <div className="name-field">
          <label htmlFor={nameId} className="label">
            Dein Name
          </label>
          <input
            id={nameId}
            ref={nameRef}
            className={`field ${nameError ? 'is-invalid' : ''}`}
            value={name}
            maxLength={24}
            placeholder="z. B. Alex"
            autoComplete="nickname"
            aria-invalid={nameError}
            aria-describedby={nameError ? errId : undefined}
            onChange={(e) => onName(e.target.value)}
          />
          {nameError && (
            <p id={errId} className="field-hint is-error">
              Gib einen Namen ein, damit die anderen wissen, wer du bist.
            </p>
          )}
        </div>

        <nav className="actions" aria-label="Spielmodus">
          <ActionRow icon={<IconPerson />} title="Alleine spielen" detail="Üben in deinem Tempo" onClick={onSolo} disabled={busy} />
          <ActionRow
            icon={<IconBroadcast />}
            title="Raum erstellen"
            detail="Andere im WLAN können beitreten"
            onClick={onHost}
            disabled={busy}
          />
          <ActionRow icon={<IconJoin />} title="Raum beitreten" detail="Offene Räume im Netzwerk finden" onClick={onJoin} disabled={busy} />
        </nav>
      </section>
    </main>
  )
}

function ActionRow(props: { icon: React.ReactNode; title: string; detail: string; disabled?: boolean; onClick: () => void }) {
  return (
    <button type="button" className="action" onClick={props.onClick} disabled={props.disabled}>
      <span className="action-icon">{props.icon}</span>
      <span className="action-text">
        <span className="action-title">{props.title}</span>
        <span className="action-detail">{props.detail}</span>
      </span>
      <IconChevron className="action-chevron" />
    </button>
  )
}
