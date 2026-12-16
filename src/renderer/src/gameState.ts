import { DEFAULT_SETTINGS } from '../../shared/types'
import type {
  CountryShape,
  GuessResult,
  GuessStatus,
  Phase,
  PlayerInfo,
  RevealedCountry,
  ServerMsg,
  Settings,
  Standing,
} from '../../shared/types'

export type RoundEnd = Extract<ServerMsg, { t: 'roundEnd' }>

export interface GameState {
  me: string | null
  roomName: string
  hostId: string | null
  players: PlayerInfo[]
  settings: Settings
  phase: Phase
  round: number
  totalRounds: number
  shape: CountryShape | null
  maxAttempts: number | null
  guesses: GuessResult[]
  status: GuessStatus
  answer: RevealedCountry | null
  roundEnd: RoundEnd | null
  standings: Standing[]
  notice: string | null
}

export const initialGameState: GameState = {
  me: null,
  roomName: '',
  hostId: null,
  players: [],
  settings: DEFAULT_SETTINGS,
  phase: 'lobby',
  round: 0,
  totalRounds: 0,
  shape: null,
  maxAttempts: null,
  guesses: [],
  status: 'playing',
  answer: null,
  roundEnd: null,
  standings: [],
  notice: null,
}

export type GameAction = ServerMsg | { t: 'reset' } | { t: 'clearNotice' }

export function gameReducer(s: GameState, m: GameAction): GameState {
  switch (m.t) {
    case 'reset':
      return initialGameState
    case 'clearNotice':
      return { ...s, notice: null }
    case 'welcome':
      return { ...s, me: m.playerId }
    case 'lobby':
      return {
        ...s,
        roomName: m.roomName,
        hostId: m.hostId,
        players: m.players,
        settings: m.settings,
        phase: m.phase,
      }
    case 'round':
      return {
        ...s,
        phase: 'playing',
        round: m.round,
        totalRounds: m.totalRounds,
        shape: m.shape,
        maxAttempts: m.maxAttempts,
        guesses: [],
        status: 'playing',
        answer: null,
        roundEnd: null,
        notice: null,
      }
    case 'guessResult':
      return {
        ...s,
        guesses: m.result ? [...s.guesses, m.result] : s.guesses,
        status: m.status,
        answer: m.answer ?? s.answer,
        notice: null,
      }
    case 'progress':
      return { ...s, players: m.players }
    case 'roundEnd':
      return { ...s, phase: 'roundEnd', roundEnd: m, answer: m.answer, standings: m.standings }
    case 'gameEnd':
      return { ...s, phase: 'gameEnd', standings: m.standings }
    case 'error':
      return { ...s, notice: m.message }
  }
}
