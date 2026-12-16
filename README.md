# Länderform 🌍

Ein Desktop-Spiel für **Windows und macOS**: Du siehst die Umrisse eines Landes und musst raten, welches es ist.
Liegst du daneben, zeigt dir eine Kompassnadel, **in welcher Richtung** das gesuchte Land liegt und **wie viele Kilometer** es entfernt ist.

Spiel **alleine** oder erstelle einen **Raum im LAN**, dem deine Freunde im selben WLAN beitreten können.

## So wird gespielt

1. Name eingeben und einen Modus wählen: *Alleine spielen*, *Raum erstellen* oder *Raum beitreten*.
2. Der Host stellt die Regeln ein:
   - **Schwierigkeit**: Leicht (61 bekannte Länder), Mittel (146 Länder ohne Kleinststaaten), Schwer (alle 196)
   - **Runden**: 3, 5, 10 oder 15
   - **Versuche pro Land**: 3, 6, 10 oder unbegrenzt
3. Alle bekommen gleichzeitig dasselbe Land. Die nächste Runde startet, wenn alle fertig sind und der Host weiterklickt.
4. **Punkte = benötigte Versuche.** Wer ein Land nicht errät (oder aufgibt), bekommt *maximale Versuche + 2*
   (bei „unbegrenzt“ mindestens 12). **Wer am Ende die wenigsten Punkte hat, gewinnt.** Bei Gleichstand zählen
   erst die erratenen Länder, dann die schnellere Zeit.

Tastatur: Pfeiltasten wählen in der Vorschlagsliste, Enter rät, `⌘/Strg + Enter` startet die nächste Runde,
`⌘/Strg + Shift + G` gibt auf. Alle Befehle stehen auch in der Menüleiste unter **Spiel**.

## LAN-Spiel

- Der Host-Rechner startet einen kleinen Server (TCP-Port **47123**) und kündigt den Raum per UDP-Broadcast
  (Port **47124**) im Netzwerk an. Andere sehen ihn automatisch unter *Raum beitreten*.
- Taucht der Raum nicht auf (manche WLANs blockieren Broadcasts), gib die IP-Adresse ein, die der Host im Warteraum sieht.
- Beim ersten Start fragt die **Firewall** (Windows bzw. macOS), ob Länderform Verbindungen annehmen darf: bitte **erlauben**,
  sonst können andere nicht beitreten.
- Es wird kein Internet gebraucht.

## Installieren

Fertige Installationsdateien baut GitHub Actions bei jedem Push (*Actions → Build → Artifacts*):

- **Windows**: `Laenderform-Setup-…-x64.exe` (Installer) oder `Laenderform-…-portable.exe` (ohne Installation)
- **macOS**: `Laenderform-…-mac.dmg` (läuft auf Intel und Apple Silicon)

Die App ist nicht signiert. Unter macOS beim ersten Öffnen **Rechtsklick → Öffnen** wählen, unter Windows bei
SmartScreen **Weitere Informationen → Trotzdem ausführen**.

## Entwickeln

Voraussetzung: Node.js 22.

```bash
npm install
```

```bash
npm run dev
```

| Befehl | Was es macht |
| --- | --- |
| `npm run dev` | App mit Hot Reload starten |
| `npm test` | Unit-Tests (Spiellogik, Entfernungen, Suche) |
| `npm run typecheck` | TypeScript prüfen |
| `npm run dist:win` / `dist:mac` | Installer bauen (`release/`), jeweils auf dem passenden Betriebssystem |
| `npm run countries` | Länderdaten neu erzeugen |

### Aufbau

```
src/
  shared/      Spiellogik ohne Abhängigkeiten – läuft im Fenster (Solo) und im Hauptprozess (LAN)
    room.ts        GameRoom: Runden, Tipps, Punkte, Rangliste
    geo.ts         Entfernung (Haversine), Himmelsrichtung, Nähe in %
    countries.ts   Länderliste, Suche mit Umlauten/Aliasen, Schwierigkeitsstufen
    countries.json Generiert aus Natural Earth (scripts/build-countries.mjs)
  main/        Electron-Hauptprozess: Fenster, Menüleiste, LAN-Server (WebSocket) + Raumsuche (UDP)
  preload/     Sichere Brücke zwischen Fenster und Hauptprozess
  renderer/    React-Oberfläche (TypeScript)
```

Der **Host ist die einzige Instanz, die das gesuchte Land kennt**: Clients bekommen nur die Umrissform und
die Auswertung ihrer Tipps. Beim Solo-Spiel läuft derselbe `GameRoom` direkt im Fenster.

### Länderdaten

Die Umrisse stammen aus [Natural Earth](https://www.naturalearthdata.com/) (gemeinfrei) über das Paket
`world-atlas`, die deutschen Namen aus `i18n-iso-countries`. Gezeigt wird jeweils die zusammenhängende
Hauptlandmasse (Frankreich ohne Französisch-Guayana, USA ohne Hawaii). Entfernung und Richtung werden zwischen
den Mittelpunkten dieser Hauptlandmassen berechnet. Tuvalu fehlt, weil es in den Daten keine Form hat.
