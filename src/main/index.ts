import { join } from 'node:path'
import { BrowserWindow, Menu, app, dialog, ipcMain, nativeTheme, session, shell, type MenuItemConstructorOptions } from 'electron'
import type { ConfirmOptions, HostInfo, MenuCommand, MenuState } from '../shared/ipc'
import { HostServer, RoomBrowser, localAddresses } from './lan'

const isMac = process.platform === 'darwin'
let win: BrowserWindow | null = null
let host: HostServer | null = null
let browser: RoomBrowser | null = null
let menuState: MenuState = { canStartNew: true, canGiveUp: false, canNext: false, canGoHome: false }

function createWindow(): void {
  win = new BrowserWindow({
    width: 1100,
    height: 760,
    minWidth: 720,
    minHeight: 560,
    show: false,
    title: 'Länderform',
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#16191d' : '#eef1f4',
    titleBarStyle: isMac ? 'hiddenInset' : 'default',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })
  win.once('ready-to-show', () => win?.show())
  win.on('closed', () => (win = null))
  // Links nie im Spiel-Fenster öffnen
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https:')) shell.openExternal(url)
    return { action: 'deny' }
  })
  if (process.env.ELECTRON_RENDERER_URL) win.loadURL(process.env.ELECTRON_RENDERER_URL)
  else win.loadFile(join(__dirname, '../renderer/index.html'))
}

function command(cmd: MenuCommand): void {
  win?.webContents.send('menu', cmd)
}

function buildMenu(): void {
  const s = menuState
  const game: MenuItemConstructorOptions = {
    label: 'Spiel',
    submenu: [
      { label: 'Alleine spielen', accelerator: 'CmdOrCtrl+N', enabled: s.canStartNew, click: () => command('solo') },
      { label: 'Raum erstellen …', accelerator: 'CmdOrCtrl+Shift+N', enabled: s.canStartNew, click: () => command('host') },
      { label: 'Raum beitreten …', accelerator: 'CmdOrCtrl+J', enabled: s.canStartNew, click: () => command('join') },
      { type: 'separator' },
      { label: 'Nächste Runde', accelerator: 'CmdOrCtrl+Enter', enabled: s.canNext, click: () => command('next') },
      { label: 'Aufgeben', accelerator: 'CmdOrCtrl+Shift+G', enabled: s.canGiveUp, click: () => command('giveUp') },
      { type: 'separator' },
      { label: 'Zum Hauptmenü', accelerator: 'CmdOrCtrl+Shift+H', enabled: s.canGoHome, click: () => command('home') },
      ...(isMac ? [] : [{ type: 'separator' } as const, { role: 'quit', label: 'Beenden' } as const]),
    ],
  }
  const template: MenuItemConstructorOptions[] = [
    ...(isMac
      ? [
          {
            label: app.name,
            submenu: [
              { role: 'about', label: 'Über Länderform' },
              { type: 'separator' },
              { role: 'hide', label: 'Länderform ausblenden' },
              { role: 'hideOthers', label: 'Andere ausblenden' },
              { role: 'unhide', label: 'Alle einblenden' },
              { type: 'separator' },
              { role: 'quit', label: 'Länderform beenden' },
            ],
          } as MenuItemConstructorOptions,
        ]
      : []),
    game,
    {
      label: 'Bearbeiten',
      submenu: [
        { role: 'undo', label: 'Widerrufen' },
        { role: 'redo', label: 'Wiederholen' },
        { type: 'separator' },
        { role: 'cut', label: 'Ausschneiden' },
        { role: 'copy', label: 'Kopieren' },
        { role: 'paste', label: 'Einsetzen' },
        { role: 'selectAll', label: 'Alles auswählen' },
      ],
    },
    {
      label: 'Darstellung',
      submenu: [
        { role: 'resetZoom', label: 'Originalgröße' },
        { role: 'zoomIn', label: 'Vergrößern' },
        { role: 'zoomOut', label: 'Verkleinern' },
        { type: 'separator' },
        { role: 'togglefullscreen', label: 'Vollbild' },
        ...(app.isPackaged ? [] : [{ type: 'separator' } as const, { role: 'toggleDevTools' } as const]),
      ],
    },
    {
      label: 'Fenster',
      role: 'windowMenu',
      submenu: [
        { role: 'minimize', label: 'Im Dock ablegen' },
        { role: 'zoom', label: 'Zoomen' },
        ...(isMac ? [] : [{ role: 'close', label: 'Schließen' } as const]),
      ],
    },
    {
      label: 'Hilfe',
      role: 'help',
      submenu: [
        {
          label: 'So wird gespielt',
          click: () =>
            win &&
            dialog.showMessageBox(win, {
              message: 'So wird gespielt',
              detail:
                'Du siehst die Umrisse eines Landes. Tippe einen Ländernamen ein und drücke Enter.\n\n' +
                'Liegst du falsch, zeigt dir der Pfeil, in welcher Richtung das gesuchte Land liegt, und wie viele Kilometer es entfernt ist.\n\n' +
                'Jeder Versuch zählt als ein Punkt – wer am Ende die wenigsten Punkte hat, gewinnt. ' +
                'Ein nicht erratenes Land zählt wie alle Versuche plus 2 Strafpunkte (bei „unbegrenzt“: 12 Punkte, wenn du vorher aufgibst).',
            }),
        },
      ],
    },
  ]
  Menu.setApplicationMenu(Menu.buildFromTemplate(template))
}

ipcMain.handle('lan:host', async (_e, roomName: string, hostName: string): Promise<HostInfo> => {
  host?.stop()
  host = new HostServer(String(roomName).slice(0, 40), String(hostName).slice(0, 24))
  await host.start()
  return { port: host.port, token: host.hostToken, addresses: localAddresses().map((a) => a.address) }
})

ipcMain.handle('lan:stopHost', () => {
  host?.stop()
  host = null
})

ipcMain.on('lan:browse', (e, on: boolean) => {
  browser?.stop()
  browser = null
  if (on) {
    browser = new RoomBrowser((rooms) => {
      if (!e.sender.isDestroyed()) e.sender.send('lan:rooms', rooms)
    })
    browser.start()
  }
})

ipcMain.handle('app:confirm', async (_e, o: ConfirmOptions) => {
  if (!win) return false
  const { response } = await dialog.showMessageBox(win, {
    type: 'warning',
    message: o.message,
    detail: o.detail,
    buttons: [o.confirmLabel, 'Abbrechen'],
    defaultId: 1,
    cancelId: 1,
  })
  return response === 0
})

ipcMain.on('menu:state', (_e, state: MenuState) => {
  menuState = state
  buildMenu()
})

app.setName('Länderform')
app.setAboutPanelOptions({ applicationName: 'Länderform', applicationVersion: app.getVersion() })

app.whenReady().then(async () => {
  // Die App braucht kein Internet. Ein System-Proxy (z. B. im Schul-WLAN) würde Verbindungen
  // zu anderen Rechnern im LAN sonst über den Proxy schicken und scheitern lassen.
  await session.defaultSession.setProxy({ mode: 'direct' })
  buildMenu()
  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  host?.stop()
  browser?.stop()
  if (!isMac) app.quit()
})

app.on('before-quit', () => {
  host?.stop()
  browser?.stop()
})
