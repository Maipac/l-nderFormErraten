import type { HostInfo } from '../../../shared/ipc'
import type { Settings } from '../../../shared/types'
import { PlayerList } from '../components/PlayerList'
import { SettingsForm } from '../components/SettingsForm'
import { Toolbar } from '../components/Toolbar'
import type { GameState } from '../gameState'
import type { Mode } from '../App'

interface Props {
  mode: Mode
  game: GameState
  host?: HostInfo
  onSettings: (s: Settings) => void
  onStart: () => void
  onLeave: () => void
}

export function Lobby({ mode, game, host, onSettings, onStart, onLeave }: Props) {
  const isHost = game.me !== null && game.me === game.hostId
  const hostName = game.players.find((p) => p.isHost)?.name ?? 'der Host'
  const solo = mode === 'solo'

  return (
    <>
      <Toolbar title={solo ? 'Alleine spielen' : game.roomName} subtitle={solo ? undefined : 'Warteraum'} onBack={onLeave} />
      <main className="page">
        <div className={`page-column ${solo ? '' : 'lobby-grid'}`}>
          <section className="card">
            <h2 className="section-title">Spielregeln</h2>
            <SettingsForm settings={game.settings} editable={isHost} onChange={onSettings} />
            {!isHost && <p className="setting-hint">Nur {hostName} kann die Regeln ändern.</p>}
          </section>

          {!solo && (
            <section className="card">
              <h2 className="section-title">
                Spieler <span className="count">{game.players.length}</span>
              </h2>
              <PlayerList players={game.players} me={game.me} />
              {mode === 'host' && host && (
                <div className="address-box">
                  <p className="label">Andere treten über „Raum beitreten“ bei. Falls der Raum nicht auftaucht, diese Adresse eingeben:</p>
                  {host.addresses.length > 0 ? (
                    host.addresses.map((a) => (
                      <p key={a} className="address" aria-label={`Adresse ${a}`}>
                        {a}
                        {host.port !== 47123 && `:${host.port}`}
                      </p>
                    ))
                  ) : (
                    <p className="setting-hint">Kein Netzwerk gefunden. Verbinde dich mit einem WLAN.</p>
                  )}
                </div>
              )}
            </section>
          )}

          <div className="start-bar">
            {isHost ? (
              <button type="button" className="btn btn-primary btn-large" onClick={onStart}>
                {solo ? 'Los geht’s' : game.players.length > 1 ? 'Spiel starten' : 'Alleine starten'}
              </button>
            ) : (
              <p className="waiting" role="status">
                Warte, bis {hostName} das Spiel startet …
              </p>
            )}
          </div>
        </div>
      </main>
    </>
  )
}
