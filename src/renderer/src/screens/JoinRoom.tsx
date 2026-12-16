import { useEffect, useId, useState, type FormEvent } from 'react'
import type { LanRoom } from '../../../shared/ipc'
import { bridge } from '../bridge'
import { IconBroadcast } from '../components/Icons'
import { Toolbar } from '../components/Toolbar'

interface Props {
  error: string | null
  busy: boolean
  onJoin: (address: string, port: number) => void
  onBack: () => void
}

const PHASE: Record<string, string> = {
  lobby: 'wartet auf Spieler',
  gameEnd: 'wartet auf Spieler',
  playing: 'Spiel läuft',
  roundEnd: 'Spiel läuft',
}

export function JoinRoom({ error, busy, onJoin, onBack }: Props) {
  const [rooms, setRooms] = useState<LanRoom[]>([])
  const [manual, setManual] = useState('')
  const manualId = useId()

  useEffect(() => bridge.browseRooms(setRooms), [])

  function submitManual(e: FormEvent) {
    e.preventDefault()
    const [address, port] = manual.trim().split(':')
    if (address) onJoin(address, Number(port) || 47123)
  }

  return (
    <>
      <Toolbar title="Raum beitreten" onBack={onBack} backLabel="Zurück" />
      <main className="page">
        <div className="page-column">
          {error && (
            <p className="banner" role="alert">
              {error}
            </p>
          )}

          <section className="card">
            <h2 className="section-title">Räume in deinem Netzwerk</h2>
            {rooms.length === 0 ? (
              <div className="empty" role="status">
                <span className="pulse" aria-hidden>
                  <IconBroadcast width={28} height={28} />
                </span>
                <p className="empty-title">Suche nach Räumen …</p>
                <p className="empty-detail">
                  Bittet jemanden, auf „Raum erstellen“ zu klicken. Ihr müsst im selben WLAN oder Netzwerk sein.
                </p>
              </div>
            ) : (
              <ul className="rooms">
                {rooms.map((r) => {
                  const open = r.phase === 'lobby' || r.phase === 'gameEnd'
                  return (
                    <li key={`${r.address}:${r.port}`} className="room">
                      <span className="room-text">
                        <span className="room-name">{r.roomName}</span>
                        <span className="room-meta">
                          {r.players} Spieler · {PHASE[r.phase] ?? r.phase} · {r.address}
                        </span>
                      </span>
                      <button
                        type="button"
                        className="btn btn-primary"
                        disabled={!open || busy}
                        onClick={() => onJoin(r.address, r.port)}
                      >
                        Beitreten
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>

          <section className="card">
            <h2 className="section-title">Raum nicht dabei?</h2>
            <form className="manual" onSubmit={submitManual}>
              <label htmlFor={manualId} className="label">
                IP-Adresse des Hosts
              </label>
              <div className="guess-row">
                <input
                  id={manualId}
                  className="field"
                  placeholder="z. B. 192.168.178.23"
                  value={manual}
                  inputMode="decimal"
                  spellCheck={false}
                  onChange={(e) => setManual(e.target.value)}
                />
                <button type="submit" className="btn" disabled={!manual.trim() || busy}>
                  Verbinden
                </button>
              </div>
              <p className="setting-hint">Der Host sieht seine Adresse im Warteraum.</p>
            </form>
          </section>
        </div>
      </main>
    </>
  )
}
