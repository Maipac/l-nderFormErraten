import { useMemo } from 'react'
import { DIFFICULTY_LABEL } from '../../../shared/countries'
import { GuessInput } from '../components/GuessInput'
import { GuessList } from '../components/GuessList'
import { IconCheck, IconFlag, IconX } from '../components/Icons'
import { PlayerList } from '../components/PlayerList'
import { Silhouette } from '../components/Silhouette'
import { Toolbar } from '../components/Toolbar'
import type { GameState } from '../gameState'
import type { Mode } from '../App'

interface Props {
  mode: Mode
  game: GameState
  onGuess: (id: string) => void
  onGiveUp: () => void
  onNext: () => void
  onLeave: () => void
}

export function Game({ mode, game, onGuess, onGiveUp, onNext, onLeave }: Props) {
  const guessed = useMemo(() => new Set(game.guesses.map((g) => g.countryId)), [game.guesses])
  const isHost = game.me === game.hostId
  const finished = game.status !== 'playing'
  const roundOver = game.phase === 'roundEnd' && game.roundEnd
  const waitingFor = game.players.filter((p) => p.status === 'playing')
  const tries = game.guesses.length
  const maxText = game.maxAttempts === null ? '' : ` von ${game.maxAttempts}`
  const solo = mode === 'solo'

  if (!game.shape) return null
  const shape = game.answer ?? game.shape

  return (
    <>
      <Toolbar
        title={`Runde ${game.round} von ${game.totalRounds}`}
        subtitle={`${DIFFICULTY_LABEL[game.settings.difficulty]} · ${
          finished ? (game.status === 'solved' ? 'Erraten' : 'Nicht erraten') : `Versuch ${tries + 1}${maxText}`
        }`}
        onBack={onLeave}
      >
        {!finished && (
          <button type="button" className="btn btn-plain" onClick={onGiveUp}>
            <IconFlag width={18} height={18} />
            Aufgeben
          </button>
        )}
      </Toolbar>

      <main className="game">
        <section className="game-stage">
          <Silhouette
            path={shape.path}
            graticule={shape.graticule}
            reveal={game.answer ? { name: game.answer.name, tone: game.status === 'solved' ? 'solved' : 'failed' } : null}
          />
        </section>

        <section className="game-side">
          {!finished ? (
            <GuessInput guessed={guessed} onGuess={(c) => onGuess(c.id)} />
          ) : (
            <div className={`outcome ${game.status === 'solved' ? 'is-solved' : 'is-failed'}`} role="status">
              <span className="outcome-icon">{game.status === 'solved' ? <IconCheck /> : <IconX />}</span>
              <div>
                <p className="outcome-title">
                  {game.status === 'solved'
                    ? tries === 1
                      ? 'Wow, beim ersten Versuch!'
                      : `Richtig – in ${tries} Versuchen!`
                    : `Das war ${game.answer?.name ?? 'leider nichts'}.`}
                </p>
                {!roundOver && waitingFor.length > 0 && (
                  <p className="outcome-detail">
                    Warte auf {waitingFor.map((p) => p.name).join(', ')} …
                  </p>
                )}
              </div>
            </div>
          )}

          {game.notice && (
            <p className="field-hint" role="status">
              {game.notice}
            </p>
          )}

          {roundOver && game.roundEnd && (
            <section className="card round-summary" aria-label="Ergebnis der Runde">
              {!solo && (
                <ol className="round-results">
                  {[...game.roundEnd.results]
                    .sort((a, b) => a.result.score - b.result.score)
                    .map((r) => (
                      <li key={r.id}>
                        <span>{r.name}</span>
                        <span className={r.result.solved ? 'is-solved' : 'is-failed'}>
                          {r.result.solved ? `${r.result.attempts} ${r.result.attempts === 1 ? 'Versuch' : 'Versuche'}` : 'nicht erraten'}
                          <span className="points"> · {r.result.score} P.</span>
                        </span>
                      </li>
                    ))}
                </ol>
              )}
              {isHost ? (
                <button type="button" className="btn btn-primary btn-large" onClick={onNext} autoFocus>
                  {game.roundEnd.isLast ? 'Ergebnis anzeigen' : 'Nächste Runde'}
                </button>
              ) : (
                <p className="waiting">Warte auf den Host …</p>
              )}
            </section>
          )}

          <GuessList guesses={game.guesses} maxAttempts={finished ? game.guesses.length : game.maxAttempts} />

          {!solo && (
            <section className="card">
              <h2 className="section-title">Mitspieler</h2>
              <PlayerList players={game.players} me={game.me} live />
            </section>
          )}
        </section>
      </main>
    </>
  )
}
