import { compass } from '../../../shared/geo'
import type { GuessResult } from '../../../shared/types'
import { IconCheck, Needle } from './Icons'

const km = new Intl.NumberFormat('de-DE')

interface Props {
  guesses: GuessResult[]
  maxAttempts: number | null
}

export function GuessList({ guesses, maxAttempts }: Props) {
  const empty = maxAttempts === null ? (guesses.length === 0 ? 1 : 0) : Math.max(0, maxAttempts - guesses.length)
  return (
    <ol className="guesses" aria-label="Deine Versuche">
      {guesses.map((g, i) => {
        const dir = compass(g.bearing)
        return (
          <li key={g.countryId} className={`guess ${g.correct ? 'is-correct' : ''}`}>
            <span className="guess-num" aria-hidden>
              {i + 1}
            </span>
            <span className="guess-name" title={g.name}>
              {g.name}
            </span>
            {g.correct ? (
              <span className="guess-correct">
                <IconCheck width={18} height={18} /> Richtig
              </span>
            ) : (
              <>
                <span className="guess-km">{km.format(g.distanceKm)} km</span>
                <span className="guess-dir" title={`Das gesuchte Land liegt im ${dir.long}`}>
                  <Needle bearing={g.bearing} />
                  <span className="visually-hidden">Richtung {dir.long}</span>
                  <span aria-hidden>{dir.short}</span>
                </span>
                <span className="guess-prox" aria-label={`Nähe ${g.proximity} Prozent`}>
                  <span className="prox-bar" aria-hidden>
                    <span style={{ width: `${g.proximity}%` }} />
                  </span>
                  {g.proximity} %
                </span>
              </>
            )}
          </li>
        )
      })}
      {Array.from({ length: empty }, (_, i) => (
        <li key={`empty-${i}`} className="guess is-empty" aria-hidden>
          <span className="guess-num">{guesses.length + i + 1}</span>
        </li>
      ))}
    </ol>
  )
}
