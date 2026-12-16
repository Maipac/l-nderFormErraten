import { GameRoom } from '../../shared/room'
import type { ClientMsg, ServerMsg } from '../../shared/types'

export interface Connection {
  send(msg: ClientMsg): void
  close(): void
}

type OnMessage = (msg: ServerMsg) => void

/** Solo: Der Spielraum läuft direkt im Fenster, ganz ohne Netzwerk. */
export function connectLocal(onMessage: OnMessage): Connection {
  const ME = 'local'
  let open = true
  // Nachrichten asynchron zustellen, damit React-Updates nicht ineinander laufen
  const room = new GameRoom('Alleine spielen', (_to, msg) => queueMicrotask(() => open && onMessage(msg)))
  room.addPlayer(ME, 'Du', true)
  return {
    send: (msg) => open && room.handle(ME, msg),
    close: () => {
      open = false
    },
  }
}

/** LAN: Verbindung zum Raum-Server eines Hosts. */
export function connectWs(
  url: string,
  join: ClientMsg,
  onMessage: OnMessage,
  onClose: (reason: string) => void,
): Promise<Connection> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url)
    let opened = false
    let closedByUs = false
    const timeout = setTimeout(() => {
      ws.close()
      reject(new Error('Keine Antwort vom Raum. Stimmt die Adresse und seid ihr im selben Netzwerk?'))
    }, 6000)

    ws.onopen = () => {
      opened = true
      clearTimeout(timeout)
      ws.send(JSON.stringify(join))
      resolve({
        send: (msg) => ws.readyState === WebSocket.OPEN && ws.send(JSON.stringify(msg)),
        close: () => {
          closedByUs = true
          ws.close()
        },
      })
    }
    ws.onmessage = (e) => {
      try {
        onMessage(JSON.parse(String(e.data)))
      } catch {
        /* ungültige Nachricht ignorieren */
      }
    }
    ws.onerror = () => {
      if (!opened) {
        clearTimeout(timeout)
        reject(new Error('Verbindung fehlgeschlagen. Stimmt die Adresse und seid ihr im selben Netzwerk?'))
      }
    }
    ws.onclose = (e) => {
      if (!opened || closedByUs) return
      onClose(e.code === 4001 ? 'Der Host hat den Raum geschlossen.' : e.code === 4000 ? '' : 'Die Verbindung zum Raum wurde getrennt.')
    }
  })
}
