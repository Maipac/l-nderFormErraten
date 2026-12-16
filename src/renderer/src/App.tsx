import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import type { HostInfo, MenuCommand } from '../../shared/ipc'
import type { ClientMsg, ServerMsg } from '../../shared/types'
import { bridge } from './bridge'
import { connectLocal, connectWs, type Connection } from './connection'
import { gameReducer, initialGameState } from './gameState'
import { Game } from './screens/Game'
import { Home } from './screens/Home'
import { JoinRoom } from './screens/JoinRoom'
import { Lobby } from './screens/Lobby'
import { Results } from './screens/Results'

export type Mode = 'solo' | 'host' | 'guest'
type Screen = { kind: 'home' } | { kind: 'join' } | { kind: 'session'; mode: Mode; host?: HostInfo }

function possessive(name: string): string {
  return /[sßxz]$/i.test(name) ? `${name}’ Raum` : `${name}s Raum`
}

export function App() {
  const [screen, setScreen] = useState<Screen>({ kind: 'home' })
  const [game, dispatch] = useReducer(gameReducer, initialGameState)
  const [name, setName] = useState(() => localStorage.getItem('name') ?? '')
  const [nameError, setNameError] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [joinError, setJoinError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const conn = useRef<Connection | null>(null)
  const nameRef = useRef<HTMLInputElement>(null)

  const send = useCallback((msg: ClientMsg) => conn.current?.send(msg), [])

  const teardown = useCallback(async (mode?: Mode) => {
    conn.current?.close()
    conn.current = null
    if (mode === 'host') await bridge.stopHost()
    dispatch({ t: 'reset' })
  }, [])

  function requireName(): string | null {
    const n = name.trim()
    if (n) return n
    setNameError(true)
    nameRef.current?.focus()
    return null
  }

  const startSolo = useCallback(() => {
    setNotice(null)
    dispatch({ t: 'reset' })
    conn.current = connectLocal(dispatch)
    setScreen({ kind: 'session', mode: 'solo' })
  }, [])

  async function startHost() {
    const n = requireName()
    if (!n) return
    setBusy(true)
    setNotice(null)
    try {
      const host = await bridge.hostRoom(possessive(n), n)
      dispatch({ t: 'reset' })
      conn.current = await connectWs(
        `ws://127.0.0.1:${host.port}`,
        { t: 'join', name: n, hostToken: host.token },
        dispatch,
        () => leaveTo('Der Raum wurde unerwartet geschlossen.'),
      )
      setScreen({ kind: 'session', mode: 'host', host })
    } catch (e) {
      await bridge.stopHost()
      setNotice(`Der Raum konnte nicht erstellt werden. ${(e as Error).message}`)
    } finally {
      setBusy(false)
    }
  }

  function openJoin() {
    if (!requireName()) return
    setJoinError(null)
    setScreen({ kind: 'join' })
  }

  async function join(address: string, port: number) {
    const n = requireName()
    if (!n) return setScreen({ kind: 'home' })
    setBusy(true)
    setJoinError(null)
    dispatch({ t: 'reset' })
    let welcomed = false
    let rejection = ''
    const onMessage = (m: ServerMsg) => {
      if (m.t === 'welcome') welcomed = true
      if (m.t === 'error' && !welcomed) rejection = m.message
      else dispatch(m)
    }
    try {
      conn.current = await connectWs(`ws://${address}:${port}`, { t: 'join', name: n }, onMessage, (reason) => {
        conn.current = null
        dispatch({ t: 'reset' })
        if (!welcomed) {
          setJoinError(rejection || reason)
          setScreen({ kind: 'join' })
        } else {
          setNotice(reason)
          setScreen({ kind: 'home' })
        }
      })
      setScreen({ kind: 'session', mode: 'guest' })
    } catch (e) {
      setJoinError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  function leaveTo(message: string | null) {
    const mode = screen.kind === 'session' ? screen.mode : undefined
    void teardown(mode)
    setNotice(message)
    setScreen({ kind: 'home' })
  }

  async function leave() {
    if (screen.kind !== 'session') return setScreen({ kind: 'home' })
    const others = game.players.length > 1
    const running = game.phase === 'playing' || game.phase === 'roundEnd'
    let ask: { message: string; detail: string } | null = null
    if (screen.mode === 'host' && others)
      ask = { message: 'Raum schließen?', detail: 'Alle anderen Spieler werden aus dem Raum geworfen.' }
    else if (screen.mode === 'guest' && running)
      ask = { message: 'Spiel verlassen?', detail: 'Du kannst dieser Partie danach nicht mehr beitreten.' }
    else if (screen.mode === 'solo' && running)
      ask = { message: 'Spiel abbrechen?', detail: 'Dein bisheriger Spielstand geht verloren.' }
    if (ask && !(await bridge.confirm({ ...ask, confirmLabel: screen.mode === 'host' ? 'Raum schließen' : 'Verlassen' }))) return
    leaveTo(null)
  }

  // Menüleiste: Befehle ausführen und Menüpunkte passend (de)aktivieren
  const inSession = screen.kind === 'session'
  const isHost = game.me !== null && game.me === game.hostId
  const menuState = {
    canStartNew: screen.kind === 'home' && !busy,
    canGiveUp: inSession && game.phase === 'playing' && game.status === 'playing',
    canNext: inSession && isHost && game.phase === 'roundEnd',
    canGoHome: screen.kind !== 'home',
  }
  const menuKey = JSON.stringify(menuState)
  useEffect(() => bridge.setMenuState(JSON.parse(menuKey)), [menuKey])

  const handlers = useRef<(cmd: MenuCommand) => void>(() => {})
  handlers.current = (cmd) => {
    if (cmd === 'solo' && menuState.canStartNew) startSolo()
    if (cmd === 'host' && menuState.canStartNew) void startHost()
    if (cmd === 'join' && menuState.canStartNew) openJoin()
    if (cmd === 'giveUp' && menuState.canGiveUp) send({ t: 'giveUp' })
    if (cmd === 'next' && menuState.canNext) send({ t: 'next' })
    if (cmd === 'home') void leave()
  }
  useEffect(() => bridge.onMenu((cmd) => handlers.current(cmd)), [])

  useEffect(() => {
    document.documentElement.dataset.platform = bridge.platform
  }, [])

  if (screen.kind === 'home')
    return (
      <Home
        name={name}
        nameRef={nameRef}
        nameError={nameError}
        notice={notice}
        busy={busy}
        onName={(n) => {
          setName(n)
          setNameError(false)
          localStorage.setItem('name', n)
        }}
        onSolo={startSolo}
        onHost={() => void startHost()}
        onJoin={openJoin}
      />
    )

  if (screen.kind === 'join')
    return <JoinRoom error={joinError} busy={busy} onJoin={(a, p) => void join(a, p)} onBack={() => setScreen({ kind: 'home' })} />

  const { mode } = screen
  if (game.phase === 'lobby' || !game.shape && game.phase !== 'gameEnd')
    return (
      <Lobby
        mode={mode}
        game={game}
        host={screen.host}
        onSettings={(settings) => send({ t: 'settings', settings })}
        onStart={() => send({ t: 'start' })}
        onLeave={() => void leave()}
      />
    )
  if (game.phase === 'gameEnd')
    return <Results mode={mode} game={game} onAgain={() => send({ t: 'backToLobby' })} onHome={() => void leave()} />
  return (
    <Game
      mode={mode}
      game={game}
      onGuess={(countryId) => send({ t: 'guess', countryId })}
      onGiveUp={() => send({ t: 'giveUp' })}
      onNext={() => send({ t: 'next' })}
      onLeave={() => void leave()}
    />
  )
}
