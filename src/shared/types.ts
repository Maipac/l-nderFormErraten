export type Difficulty = 'leicht' | 'mittel' | 'schwer'

export interface Settings {
  difficulty: Difficulty
  rounds: number
  /** null = unbegrenzt viele Versuche */
  maxAttempts: number | null
}

export const DEFAULT_SETTINGS: Settings = { difficulty: 'mittel', rounds: 5, maxAttempts: 6 }
export const ROUND_OPTIONS = [3, 5, 10, 15]
export const ATTEMPT_OPTIONS: (number | null)[] = [3, 6, 10, null]

export type Phase = 'lobby' | 'playing' | 'roundEnd' | 'gameEnd'
export type GuessStatus = 'playing' | 'solved' | 'failed'

export interface GuessResult {
  countryId: string
  name: string
  distanceKm: number
  /** Richtung vom geratenen Land zum gesuchten Land, 0° = Norden */
  bearing: number
  /** Proximität 0–100 % */
  proximity: number
  correct: boolean
}

export interface PlayerInfo {
  id: string
  name: string
  isHost: boolean
  attempts: number
  status: GuessStatus
}

export interface RoundResult {
  countryId: string
  attempts: number
  solved: boolean
  /** Punkte = benötigte Versuche (+ Strafe, wenn nicht gelöst). Weniger ist besser. */
  score: number
  timeMs: number
}

export interface Standing {
  id: string
  name: string
  total: number
  solved: number
  timeMs: number
  rounds: RoundResult[]
}

export interface CountryShape {
  path: string
  graticule: string
}

export interface RevealedCountry {
  id: string
  name: string
  path: string
  graticule: string
}

// ---------- Nachrichten zwischen Spieler (Client) und Raum (Server) ----------

export type ClientMsg =
  | { t: 'join'; name: string; hostToken?: string }
  | { t: 'settings'; settings: Settings }
  | { t: 'start' }
  | { t: 'guess'; countryId: string }
  | { t: 'giveUp' }
  | { t: 'next' }
  | { t: 'backToLobby' }

export type ServerMsg =
  | { t: 'welcome'; playerId: string }
  | { t: 'lobby'; roomName: string; hostId: string | null; players: PlayerInfo[]; settings: Settings; phase: Phase }
  | { t: 'round'; round: number; totalRounds: number; shape: CountryShape; maxAttempts: number | null }
  | { t: 'guessResult'; result?: GuessResult; status: GuessStatus; answer?: RevealedCountry }
  | { t: 'progress'; players: PlayerInfo[] }
  | {
      t: 'roundEnd'
      round: number
      totalRounds: number
      answer: RevealedCountry
      results: { id: string; name: string; result: RoundResult }[]
      standings: Standing[]
      isLast: boolean
    }
  | { t: 'gameEnd'; standings: Standing[] }
  | { t: 'error'; message: string }
