import type { AppBridge } from '../../shared/ipc'

declare global {
  interface Window {
    app?: AppBridge
  }
}

/** Ersatz, falls die Oberfläche ohne Electron im Browser läuft (z. B. für Tests): Solo geht, LAN nicht. */
const browserFallback: AppBridge = {
  platform: 'browser',
  hostRoom: () => Promise.reject(new Error('LAN-Räume gibt es nur in der Desktop-App.')),
  stopHost: () => Promise.resolve(),
  browseRooms: () => () => {},
  confirm: (o) => Promise.resolve(window.confirm(`${o.message}\n\n${o.detail ?? ''}`)),
  setMenuState: () => {},
  onMenu: () => () => {},
}

export const bridge: AppBridge = window.app ?? browserFallback
