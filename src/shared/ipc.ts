export type MenuCommand = 'solo' | 'host' | 'join' | 'giveUp' | 'next' | 'home'

export interface MenuState {
  canStartNew: boolean
  canGiveUp: boolean
  canNext: boolean
  canGoHome: boolean
}

export interface HostInfo {
  port: number
  token: string
  addresses: string[]
}

export interface LanRoom {
  roomName: string
  host: string
  address: string
  port: number
  players: number
  phase: string
}

export interface ConfirmOptions {
  message: string
  detail?: string
  confirmLabel: string
}

/** Was das Fenster über window.app vom Hauptprozess bekommt */
export interface AppBridge {
  platform: string
  hostRoom(roomName: string, hostName: string): Promise<HostInfo>
  stopHost(): Promise<void>
  browseRooms(onRooms: (rooms: LanRoom[]) => void): () => void
  confirm(options: ConfirmOptions): Promise<boolean>
  setMenuState(state: MenuState): void
  onMenu(handler: (cmd: MenuCommand) => void): () => void
}
