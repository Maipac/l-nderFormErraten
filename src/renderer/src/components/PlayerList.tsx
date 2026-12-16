import type { PlayerInfo } from '../../../shared/types'
import { IconCheck, IconDots, IconX } from './Icons'

interface Props {
  players: PlayerInfo[]
  me: string | null
  /** Im Spiel: Versuche und Status zeigen */
  live?: boolean
}

export function PlayerList({ players, me, live }: Props) {
  return (
    <ul className="players">
      {players.map((p) => (
        <li key={p.id} className="player">
          <span className="avatar" aria-hidden>
            {p.name.slice(0, 1).toUpperCase()}
          </span>
          <span className="player-name">
            {p.name}
            {p.id === me && <span className="tag">Du</span>}
            {p.isHost && <span className="tag">Host</span>}
          </span>
          {live && <PlayerStatus p={p} />}
        </li>
      ))}
    </ul>
  )
}

function PlayerStatus({ p }: { p: PlayerInfo }) {
  const tries = `${p.attempts} ${p.attempts === 1 ? 'Versuch' : 'Versuche'}`
  if (p.status === 'solved')
    return (
      <span className="player-status is-solved">
        <IconCheck width={16} height={16} /> {tries}
      </span>
    )
  if (p.status === 'failed')
    return (
      <span className="player-status is-failed">
        <IconX width={16} height={16} /> nicht erraten
      </span>
    )
  return (
    <span className="player-status">
      <IconDots width={16} height={16} /> {tries}
    </span>
  )
}
