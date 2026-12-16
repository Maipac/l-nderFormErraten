import { describe, expect, it } from 'vitest'
import { COUNTRIES } from '../src/shared/countries'
import { GameRoom, scoreFor } from '../src/shared/room'
import type { ServerMsg } from '../src/shared/types'

function setup() {
  const inbox: { to: string | null; msg: ServerMsg }[] = []
  let t = 0
  const room = new GameRoom('Test', (to, msg) => inbox.push({ to, msg }), () => 0.42, () => (t += 1000))
  const last = <T extends ServerMsg['t']>(type: T, to?: string) =>
    [...inbox].reverse().find((m) => m.msg.t === type && (to === undefined || m.to === to || m.to === null))?.msg as
      | Extract<ServerMsg, { t: T }>
      | undefined
  return { room, inbox, last }
}

/** Ermittelt das gesuchte Land über die gesendete Form */
function target(path: string) {
  return COUNTRIES.find((c) => c.path === path)!
}

describe('Punkte', () => {
  it('zählt Versuche, Nichterraten gibt Strafe', () => {
    expect(scoreFor(3, true, 6)).toBe(3)
    expect(scoreFor(6, false, 6)).toBe(8)
    expect(scoreFor(1, false, 6)).toBe(8) // früh aufgeben lohnt sich nicht
    expect(scoreFor(2, false, null)).toBe(12)
    expect(scoreFor(15, false, null)).toBe(17)
  })
})

describe('GameRoom', () => {
  it('spielt eine Partie mit zwei Spielern bis zum Ende', () => {
    const { room, last } = setup()
    room.addPlayer('a', 'Paul', true)
    room.addPlayer('b', 'Lea', false)
    room.handle('b', { t: 'start' }) // nur der Host darf starten
    expect(room.phase).toBe('lobby')

    room.handle('a', { t: 'settings', settings: { difficulty: 'leicht', rounds: 3, maxAttempts: 3 } })
    room.handle('a', { t: 'start' })
    expect(room.phase).toBe('playing')

    for (let r = 0; r < 3; r++) {
      const round = last('round')!
      expect(round.round).toBe(r + 1)
      const answer = target(round.shape.path)
      const wrong = COUNTRIES.filter((c) => c.id !== answer.id)

      // Paul: 1 falsch, dann richtig → 2 Punkte
      room.handle('a', { t: 'guess', countryId: wrong[0].id })
      room.handle('a', { t: 'guess', countryId: answer.id })
      expect(last('guessResult', 'a')!.status).toBe('solved')
      expect(room.phase).toBe('playing') // Lea ist noch dran

      // Lea: 3× falsch → nicht erraten (3 + 2 = 5 Punkte)
      for (let i = 0; i < 3; i++) room.handle('b', { t: 'guess', countryId: wrong[i].id })
      expect(room.phase).toBe('roundEnd')
      const end = last('roundEnd')!
      expect(end.answer.id).toBe(answer.id)
      expect(end.isLast).toBe(r === 2)
      room.handle('a', { t: 'next' })
    }

    expect(room.phase).toBe('gameEnd')
    const result = last('gameEnd')!.standings
    expect(result.map((s) => [s.name, s.total, s.solved])).toEqual([
      ['Paul', 6, 3],
      ['Lea', 15, 0],
    ])

    room.handle('a', { t: 'backToLobby' })
    expect(room.phase).toBe('lobby')
  })

  it('verhindert doppelte Tipps und Beitritt während des Spiels', () => {
    const { room, last } = setup()
    room.addPlayer('a', 'Paul', true)
    room.handle('a', { t: 'start' })
    const answer = target(last('round')!.shape.path)
    const wrong = COUNTRIES.find((c) => c.id !== answer.id)!
    room.handle('a', { t: 'guess', countryId: wrong.id })
    room.handle('a', { t: 'guess', countryId: wrong.id })
    expect(last('error', 'a')!.message).toContain('schon geraten')
    expect(room.addPlayer('c', 'Zu spät', false)).toMatch(/läuft schon/)
  })

  it('beendet die Runde, wenn ein noch ratender Spieler geht', () => {
    const { room } = setup()
    room.addPlayer('a', 'Paul', true)
    room.addPlayer('b', 'Lea', false)
    room.handle('a', { t: 'start' })
    room.handle('a', { t: 'giveUp' })
    expect(room.phase).toBe('playing')
    room.removePlayer('b')
    expect(room.phase).toBe('roundEnd')
  })

  it('macht doppelte Namen eindeutig', () => {
    const { room, last } = setup()
    room.addPlayer('a', 'Alex', true)
    room.addPlayer('b', 'Alex', false)
    expect(last('lobby')!.players.map((p) => p.name)).toEqual(['Alex', 'Alex (2)'])
  })
})
