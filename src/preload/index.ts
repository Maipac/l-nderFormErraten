import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import type { AppBridge, LanRoom, MenuCommand } from '../shared/ipc'

const bridge: AppBridge = {
  platform: process.platform,
  hostRoom: (roomName, hostName) => ipcRenderer.invoke('lan:host', roomName, hostName),
  stopHost: () => ipcRenderer.invoke('lan:stopHost'),
  browseRooms(onRooms) {
    const listener = (_e: IpcRendererEvent, rooms: LanRoom[]) => onRooms(rooms)
    ipcRenderer.on('lan:rooms', listener)
    ipcRenderer.send('lan:browse', true)
    return () => {
      ipcRenderer.removeListener('lan:rooms', listener)
      ipcRenderer.send('lan:browse', false)
    }
  },
  confirm: (options) => ipcRenderer.invoke('app:confirm', options),
  setMenuState: (state) => ipcRenderer.send('menu:state', state),
  onMenu(handler) {
    const listener = (_e: IpcRendererEvent, cmd: MenuCommand) => handler(cmd)
    ipcRenderer.on('menu', listener)
    return () => ipcRenderer.removeListener('menu', listener)
  },
}

contextBridge.exposeInMainWorld('app', bridge)
