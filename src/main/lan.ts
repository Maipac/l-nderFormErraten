import { randomUUID } from 'node:crypto'
import dgram from 'node:dgram'
import { networkInterfaces } from 'node:os'
import { WebSocketServer, type WebSocket } from 'ws'
import { GameRoom } from '../shared/room'
import type { ClientMsg, ServerMsg } from '../shared/types'

export const GAME_PORT = 47123
export const DISCOVERY_PORT = 47124
const BEACON_MAGIC = 'laenderform/1'

export interface RoomBeacon {
  roomName: string
  host: string
  address: string
  port: number
  players: number
  phase: string
}

/** IPv4-Adressen dieses Rechners im lokalen Netz */
export function localAddresses(): { address: string; broadcast: string }[] {
  const out: { address: string; broadcast: string }[] = []
  for (const list of Object.values(networkInterfaces())) {
    for (const i of list ?? []) {
      if (i.family !== 'IPv4' || i.internal) continue
      const a = i.address.split('.').map(Number)
      const m = i.netmask.split('.').map(Number)
      out.push({ address: i.address, broadcast: a.map((x, k) => (x & m[k]) | (~m[k] & 255)).join('.') })
    }
  }
  return out
}

/** Der Raum-Server des Hosts: WebSocket für das Spiel + UDP-Signal, damit andere den Raum finden. */
export class HostServer {
  readonly hostToken = randomUUID()
  private wss?: WebSocketServer
  private room: GameRoom
  private sockets = new Map<string, WebSocket>()
  private beaconSocket?: dgram.Socket
  private beaconTimer?: NodeJS.Timeout
  private heartbeat?: NodeJS.Timeout
  port = 0

  constructor(
    roomName: string,
    private hostName: string,
  ) {
    this.room = new GameRoom(roomName, (to, msg) => this.deliver(to, msg))
  }

  async start(): Promise<void> {
    this.wss = await listen(GAME_PORT).catch(() => listen(0))
    this.port = (this.wss.address() as { port: number }).port
    const alive = new WeakSet<WebSocket>()

    this.wss.on('connection', (ws) => {
      const id = randomUUID()
      let joined = false
      alive.add(ws)
      ws.on('pong', () => alive.add(ws))
      ws.on('message', (raw) => {
        let msg: ClientMsg
        try {
          msg = JSON.parse(String(raw))
        } catch {
          return
        }
        if (!joined) {
          if (msg.t !== 'join' || typeof msg.name !== 'string') return
          const isHost = msg.hostToken === this.hostToken
          this.sockets.set(id, ws)
          const err = this.room.addPlayer(id, msg.name, isHost)
          if (err) {
            this.sockets.delete(id)
            ws.send(JSON.stringify({ t: 'error', message: err } satisfies ServerMsg))
            ws.close(4000, 'rejected')
            return
          }
          joined = true
          return
        }
        this.room.handle(id, msg)
      })
      ws.on('close', () => {
        if (this.sockets.get(id) === ws) {
          this.sockets.delete(id)
          this.room.removePlayer(id)
        }
      })
    })

    // Abgebrochene Verbindungen (WLAN weg, Laptop zugeklappt) erkennen
    this.heartbeat = setInterval(() => {
      for (const ws of this.wss?.clients ?? []) {
        if (!alive.has(ws)) {
          ws.terminate()
          continue
        }
        alive.delete(ws)
        ws.ping()
      }
    }, 5000)

    this.beaconSocket = dgram.createSocket({ type: 'udp4', reuseAddr: true })
    this.beaconSocket.on('error', () => {})
    this.beaconSocket.bind(() => {
      this.beaconSocket?.setBroadcast(true)
      this.sendBeacon()
      this.beaconTimer = setInterval(() => this.sendBeacon(), 1500)
    })
  }

  private sendBeacon(): void {
    const payload = Buffer.from(
      JSON.stringify({
        magic: BEACON_MAGIC,
        roomName: this.room.roomName,
        host: this.hostName,
        port: this.port,
        players: this.room.playerCount,
        phase: this.room.phase,
      }),
    )
    const targets = new Set(['255.255.255.255', ...localAddresses().map((a) => a.broadcast)])
    for (const t of targets) this.beaconSocket?.send(payload, DISCOVERY_PORT, t, () => {})
  }

  private deliver(to: string | null, msg: ServerMsg): void {
    const data = JSON.stringify(msg)
    if (to === null) for (const ws of this.sockets.values()) ws.send(data)
    else this.sockets.get(to)?.send(data)
  }

  stop(): void {
    clearInterval(this.beaconTimer)
    clearInterval(this.heartbeat)
    this.beaconSocket?.close()
    for (const ws of this.wss?.clients ?? []) ws.close(4001, 'host-closed')
    this.wss?.close()
  }
}

function listen(port: number): Promise<WebSocketServer> {
  return new Promise((resolve, reject) => {
    const wss = new WebSocketServer({ port, host: '0.0.0.0', maxPayload: 64 * 1024 })
    wss.once('listening', () => resolve(wss))
    wss.once('error', reject)
  })
}

/** Lauscht auf Raum-Signale im LAN und meldet die aktuelle Liste. */
export class RoomBrowser {
  private socket?: dgram.Socket
  private rooms = new Map<string, RoomBeacon & { seen: number }>()
  private timer?: NodeJS.Timeout

  constructor(private onChange: (rooms: RoomBeacon[]) => void) {}

  start(): void {
    this.socket = dgram.createSocket({ type: 'udp4', reuseAddr: true })
    this.socket.on('error', () => {})
    this.socket.on('message', (buf, rinfo) => {
      try {
        const b = JSON.parse(String(buf))
        if (b.magic !== BEACON_MAGIC || typeof b.port !== 'number') return
        const key = `${rinfo.address}:${b.port}`
        this.rooms.set(key, {
          roomName: String(b.roomName).slice(0, 40),
          host: String(b.host).slice(0, 24),
          address: rinfo.address,
          port: b.port,
          players: Number(b.players) || 0,
          phase: String(b.phase),
          seen: Date.now(),
        })
        this.emit()
      } catch {
        /* kein Spiel-Signal */
      }
    })
    this.socket.bind(DISCOVERY_PORT)
    this.timer = setInterval(() => {
      const before = this.rooms.size
      for (const [k, r] of this.rooms) if (Date.now() - r.seen > 5000) this.rooms.delete(k)
      if (this.rooms.size !== before) this.emit()
    }, 1000)
  }

  private emit(): void {
    this.onChange([...this.rooms.values()].map(({ seen: _seen, ...r }) => r))
  }

  stop(): void {
    clearInterval(this.timer)
    this.socket?.close()
    this.rooms.clear()
  }
}
