// Electron lädt sein eigentliches Programm beim `npm install` separat herunter.
// Fällt das aus (z. B. weil npm Install-Skripte von Paketen überspringt), holen wir es hier nach.
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'

const require = createRequire(import.meta.url)
const dir = dirname(require.resolve('electron/package.json'))
const pathFile = join(dir, 'path.txt')
const installed = existsSync(pathFile) && existsSync(join(dir, 'dist', readFileSync(pathFile, 'utf8').trim()))

if (!installed) {
  console.log('Electron fehlt noch – wird jetzt heruntergeladen …')
  const result = spawnSync(process.execPath, [join(dir, 'install.js')], { stdio: 'inherit' })
  if (result.status !== 0) {
    console.error('Electron konnte nicht heruntergeladen werden. Prüfe deine Internetverbindung und versuche es erneut.')
    process.exit(1)
  }
}
