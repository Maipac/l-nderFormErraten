import { COUNTRY_BY_ID, poolFor, type Country } from './countries'
import { bearingDeg, distanceKm, proximity } from './geo'
import {
  ATTEMPT_OPTIONS,
  DEFAULT_SETTINGS,
  ROUND_OPTIONS,
  type ClientMsg,
  type GuessResult,
  type GuessStatus,
  type Phase,
  type PlayerInfo,
  type RevealedCountry,
  type RoundResult,
  type ServerMsg,
  type Settings,
  type Standing,
} from './types'

/** Empfänger einer Nachricht: eine Spieler-ID oder null für alle */
export type Send = (to: string | null, msg: ServerMsg) => void

interface Player {
  id: string
  name: string
  isHost: boolean
  guesses: GuessResult[]
  status: GuessStatus
  finishedAt: number
  results: RoundResult[]
}

/** Strafpunkte, wenn ein Land nicht erraten wurde (bei „unbegrenzt“ zählt das wie 10 Versuche). */
export function scoreFor(attempts: number, solved: boolean, maxAttempts: number | null): number {
  if (solved) return attempts
  return Math.max(attempts, maxAttempts ?? 10) + 2
}

export function evaluateGuess(guess: Country, target: Country): GuessResult {
  const correct = guess.id === target.id
  const km = correct ? 0 : Math.round(distanceKm(guess, target))
  return {
    countryId: guess.id,
    name: guess.name,
    distanceKm: km,
    bearing: correct ? 0 : Math.round(bearingDeg(guess, target)),
    proximity: correct ? 100 : Math.min(99, proximity(km)),
    correct,
  }
}

function validSettings(s: Settings): boolean {
  return (
    ['leicht', 'mittel', 'schwer'].includes(s.difficulty) &&
    ROUND_OPTIONS.includes(s.rounds) &&
    ATTEMPT_OPTIONS.includes(s.maxAttempts)
  )
}

/**
 * Ein Spielraum. Läuft beim LAN-Spiel im Hauptprozess des Hosts, beim Solo-Spiel direkt im Fenster.
 * Der Raum ist die einzige Stelle, die das gesuchte Land kennt.
 */
export class GameRoom {
  phase: Phase = 'lobby'
  settings: Settings = { ...DEFAULT_SETTINGS }
  hostId: string | null = null
  private players = new Map<string, Player>()
  private countries: Country[] = []
  private round = -1
  private roundStartedAt = 0

  constructor(
    public roomName: string,
    private send: Send,
    private random: () => number = Math.random,
    private now: () => number = Date.now,
  ) {}

  get playerCount(): number {
    return this.players.size
  }

  /** Gibt eine Fehlermeldung zurück, wenn der Beitritt nicht möglich ist. */
  addPlayer(id: string, rawName: string, isHost: boolean): string | null {
    if (this.phase === 'playing' || this.phase === 'roundEnd') {
      return 'Das Spiel läuft schon. Tritt bei, wenn die aktuelle Partie vorbei ist.'
    }
    if (this.players.size >= 16) return 'Der Raum ist voll (maximal 16 Spieler).'
    const base = rawName.trim().slice(0, 24) || 'Spieler'
    let name = base
    for (let n = 2; [...this.players.values()].some((p) => p.name === name); n++) name = `${base} (${n})`
    this.players.set(id, { id, name, isHost, guesses: [], status: 'playing', finishedAt: 0, results: [] })
    if (isHost) this.hostId = id
    this.send(id, { t: 'welcome', playerId: id })
    this.broadcastLobby()
    return null
  }

  removePlayer(id: string): void {
    if (!this.players.delete(id)) return
    if (this.hostId === id) this.hostId = null
    if (this.phase === 'lobby' || this.phase === 'gameEnd') this.broadcastLobby()
    else {
      this.broadcastProgress()
      if (this.phase === 'playing') this.checkRoundEnd()
    }
  }

  handle(id: string, msg: ClientMsg): void {
    const player = this.players.get(id)
    if (!player) return
    const isHost = id === this.hostId
    switch (msg.t) {
      case 'settings':
        if (isHost && this.phase !== 'playing' && this.phase !== 'roundEnd' && validSettings(msg.settings)) {
          this.settings = { ...msg.settings }
          this.broadcastLobby()
        }
        break
      case 'start':
        if (isHost && (this.phase === 'lobby' || this.phase === 'gameEnd')) this.startGame()
        break
      case 'guess':
        this.guess(player, msg.countryId)
        break
      case 'giveUp':
        if (this.phase === 'playing' && player.status === 'playing') this.finish(player, 'failed')
        break
      case 'next':
        if (isHost && this.phase === 'roundEnd') {
          if (this.round + 1 >= this.countries.length) this.endGame()
          else this.startRound(this.round + 1)
        }
        break
      case 'backToLobby':
        if (isHost && this.phase === 'gameEnd') {
          this.phase = 'lobby'
          this.broadcastLobby()
        }
        break
    }
  }

  private startGame(): void {
    const pool = [...poolFor(this.settings.difficulty)]
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(this.random() * (i + 1))
      ;[pool[i], pool[j]] = [pool[j], pool[i]]
    }
    this.countries = pool.slice(0, this.settings.rounds)
    for (const p of this.players.values()) p.results = []
    this.startRound(0)
  }

  private startRound(index: number): void {
    this.round = index
    this.phase = 'playing'
    this.roundStartedAt = this.now()
    for (const p of this.players.values()) {
      p.guesses = []
      p.status = 'playing'
      p.finishedAt = 0
    }
    const c = this.countries[index]
    this.send(null, {
      t: 'round',
      round: index + 1,
      totalRounds: this.countries.length,
      shape: { path: c.path, graticule: c.graticule },
      maxAttempts: this.settings.maxAttempts,
    })
    this.broadcastProgress()
  }

  private guess(player: Player, countryId: string): void {
    if (this.phase !== 'playing' || player.status !== 'playing') return
    const guess = COUNTRY_BY_ID.get(countryId)
    if (!guess) return
    if (player.guesses.some((g) => g.countryId === countryId)) {
      this.send(player.id, { t: 'error', message: `${guess.name} hast du schon geraten.` })
      return
    }
    const result = evaluateGuess(guess, this.countries[this.round])
    player.guesses.push(result)
    const max = this.settings.maxAttempts
    let status: GuessStatus = 'playing'
    if (result.correct) status = 'solved'
    else if (max !== null && player.guesses.length >= max) status = 'failed'
    if (status === 'playing') {
      this.send(player.id, { t: 'guessResult', result, status })
      this.broadcastProgress()
    } else {
      this.finish(player, status, result)
    }
  }

  private finish(player: Player, status: GuessStatus, last?: GuessResult): void {
    player.status = status
    player.finishedAt = this.now()
    this.send(player.id, { t: 'guessResult', result: last, status, answer: this.answer() })
    this.broadcastProgress()
    this.checkRoundEnd()
  }

  private answer(): RevealedCountry {
    const c = this.countries[this.round]
    return { id: c.id, name: c.name, path: c.path, graticule: c.graticule }
  }

  private checkRoundEnd(): void {
    if (this.phase !== 'playing' || this.players.size === 0) return
    if ([...this.players.values()].some((p) => p.status === 'playing')) return
    const country = this.countries[this.round]
    const results = [...this.players.values()].map((p) => {
      const solved = p.status === 'solved'
      const result: RoundResult = {
        countryId: country.id,
        attempts: p.guesses.length,
        solved,
        score: scoreFor(p.guesses.length, solved, this.settings.maxAttempts),
        timeMs: p.finishedAt - this.roundStartedAt,
      }
      p.results.push(result)
      return { id: p.id, name: p.name, result }
    })
    this.phase = 'roundEnd'
    this.send(null, {
      t: 'roundEnd',
      round: this.round + 1,
      totalRounds: this.countries.length,
      answer: this.answer(),
      results,
      standings: this.standings(),
      isLast: this.round + 1 >= this.countries.length,
    })
  }

  private endGame(): void {
    this.phase = 'gameEnd'
    this.send(null, { t: 'gameEnd', standings: this.standings() })
  }

  standings(): Standing[] {
    return [...this.players.values()]
      .map((p) => ({
        id: p.id,
        name: p.name,
        total: p.results.reduce((s, r) => s + r.score, 0),
        solved: p.results.filter((r) => r.solved).length,
        timeMs: p.results.reduce((s, r) => s + r.timeMs, 0),
        rounds: p.results,
      }))
      .sort((a, b) => a.total - b.total || b.solved - a.solved || a.timeMs - b.timeMs)
  }

  private playerInfos(): PlayerInfo[] {
    return [...this.players.values()].map((p) => ({
      id: p.id,
      name: p.name,
      isHost: p.isHost,
      attempts: p.guesses.length,
      status: p.status,
    }))
  }

  private broadcastLobby(): void {
    this.send(null, {
      t: 'lobby',
      roomName: this.roomName,
      hostId: this.hostId,
      players: this.playerInfos(),
      settings: this.settings,
      phase: this.phase,
    })
  }

  private broadcastProgress(): void {
    this.send(null, { t: 'progress', players: this.playerInfos() })
  }
}
