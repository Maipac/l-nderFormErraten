import { COUNTRY_BY_ID } from '../../../shared/countries'
import type { Standing } from '../../../shared/types'
import { IconTrophy } from '../components/Icons'
import { Toolbar } from '../components/Toolbar'
import type { GameState } from '../gameState'
import type { Mode } from '../App'

interface Props {
  mode: Mode
  game: GameState
  onAgain: () => void
  onHome: () => void
}

const time = (ms: number) => {
  const s = Math.round(ms / 1000)
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`
}

export function Results({ mode, game, onAgain, onHome }: Props) {
  const isHost = game.me === game.hostId
  const solo = mode === 'solo'
  const me = game.standings.find((s) => s.id === game.me)
  const winner = game.standings[0]
  const tie = game.standings.length > 1 && placeOf(game.standings, 1) === 1

  return (
    <>
      <Toolbar title="Ergebnis" onBack={onHome} backLabel="Hauptmenü" />
      <main className="page">
        <div className="page-column">
          <section className="results-hero">
            <IconTrophy width={40} height={40} className="trophy" />
            {solo ? (
              <>
                <h2 className="results-title">{me?.total ?? 0} Punkte</h2>
                <p className="tagline">
                  {me?.solved} von {me?.rounds.length} Ländern erraten · {time(me?.timeMs ?? 0)}
                </p>
              </>
            ) : (
              <>
                <h2 className="results-title">
                  {tie ? 'Unentschieden!' : winner?.id === game.me ? 'Du hast gewonnen!' : `${winner?.name} gewinnt!`}
                </h2>
                <p className="tagline">Weniger Punkte = weniger Versuche gebraucht.</p>
              </>
            )}
          </section>

          {solo && me ? (
            <section className="card">
              <h2 className="section-title">Deine Runden</h2>
              <RoundTable standing={me} />
            </section>
          ) : (
            <section className="card">
              <h2 className="section-title">Rangliste</h2>
              <ol className="ranking">
                {game.standings.map((s, i) => (
                  <li key={s.id} className={`rank ${s.id === game.me ? 'is-me' : ''}`}>
                    <span className="rank-place" aria-label={`Platz ${placeOf(game.standings, i)}`}>
                      {placeOf(game.standings, i)}.
                    </span>
                    <span className="rank-name">
                      {s.name}
                      <span className="rank-meta">
                        {s.solved}/{s.rounds.length} erraten · {time(s.timeMs)}
                      </span>
                    </span>
                    <span className="rank-rounds" aria-label="Versuche pro Runde">
                      {s.rounds.map((r, k) => (
                        <span
                          key={k}
                          className={`chip ${r.solved ? 'is-solved' : 'is-failed'}`}
                          title={`${COUNTRY_BY_ID.get(r.countryId)?.name}: ${r.solved ? `${r.attempts} Versuche` : 'nicht erraten'}`}
                        >
                          {r.solved ? r.attempts : '✕'}
                        </span>
                      ))}
                    </span>
                    <span className="rank-total">{s.total} P.</span>
                  </li>
                ))}
              </ol>
            </section>
          )}

          <div className="start-bar">
            <button type="button" className="btn btn-large" onClick={onHome}>
              Hauptmenü
            </button>
            {isHost ? (
              <button type="button" className="btn btn-primary btn-large" onClick={onAgain} autoFocus>
                Nochmal spielen
              </button>
            ) : (
              <p className="waiting">Der Host kann eine neue Partie starten.</p>
            )}
          </div>
        </div>
      </main>
    </>
  )
}

/** Gleiche Punkte = gleicher Platz */
function placeOf(list: Standing[], i: number): number {
  let place = i
  while (place > 0 && list[place - 1].total === list[i].total && list[place - 1].solved === list[i].solved) place--
  return place + 1
}

function RoundTable({ standing }: { standing: Standing }) {
  return (
    <ol className="round-table">
      {standing.rounds.map((r, i) => (
        <li key={i}>
          <span className="guess-num">{i + 1}</span>
          <span className="guess-name">{COUNTRY_BY_ID.get(r.countryId)?.name}</span>
          <span className={r.solved ? 'is-solved' : 'is-failed'}>
            {r.solved ? `${r.attempts} ${r.attempts === 1 ? 'Versuch' : 'Versuche'}` : 'nicht erraten'}
          </span>
          <span className="points">{r.score} P.</span>
        </li>
      ))}
    </ol>
  )
}
