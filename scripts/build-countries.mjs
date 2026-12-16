// Erzeugt src/shared/countries.json aus Natural-Earth-Daten (world-atlas, 1:10 Mio. – die genaueste Stufe).
// Für jedes Land: deutscher Name, Suchbegriffe, Mittelpunkt, Fläche und eine fertige SVG-Silhouette.
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { feature, merge } from 'topojson-client'
import { geoArea, geoAzimuthalEqualArea, geoCentroid, geoGraticule, geoPath } from 'd3-geo'
import countries from 'i18n-iso-countries'

const require = createRequire(import.meta.url)
const topo = JSON.parse(readFileSync(require.resolve('world-atlas/countries-10m.json'), 'utf8'))
countries.registerLocale(require('i18n-iso-countries/langs/de.json'))
countries.registerLocale(require('i18n-iso-countries/langs/en.json'))

// 193 UN-Mitglieder + Vatikanstadt, Palästina, Kosovo, Taiwan
const SOVEREIGN = `AF AL DZ AD AO AG AR AM AU AT AZ BS BH BD BB BY BE BZ BJ BT BO BA BW BR BN BG BF BI CV KH CM CA CF
TD CL CN CO KM CG CD CR CI HR CU CY CZ DK DJ DM DO EC EG SV GQ ER EE SZ ET FJ FI FR GA GM GE DE GH GR GD GT GN GW GY
HT HN HU IS IN ID IR IQ IE IL IT JM JP JO KZ KE KI KP KR KW KG LA LV LB LS LR LY LI LT LU MG MW MY MV ML MT MH MR MU
MX FM MD MC MN ME MA MZ MM NA NR NP NL NZ NI NE NG MK NO OM PK PW PA PG PY PE PH PL PT QA RO RU RW KN LC VC WS SM ST
SA SN RS SC SL SG SK SI SB SO ZA SS ES LK SD SR SE CH SY TJ TZ TH TL TG TO TT TN TR TM TV UG UA AE GB US UY UZ VU VE
VN YE ZM ZW VA PS XK TW`.split(/\s+/)

// Bekannte, große Länder für „Leicht“
const EASY = `DE FR IT ES PT GB IE NL BE CH AT PL CZ NO SE FI DK IS GR TR RU UA US CA MX BR AR CL PE CO VE CU AU NZ JP CN
IN KR MN KZ ID PH TH VN SA IR IQ EG LY DZ MA ZA NG ET KE MG HR HU RO PK AF`.split(/\s+/)

// Schönere Anzeigenamen + zusätzliche Suchbegriffe
const NAMES = {
  RU: ['Russland'], US: ['USA', 'Vereinigte Staaten', 'Amerika'], GB: ['Vereinigtes Königreich', 'Großbritannien', 'England', 'UK'],
  TZ: ['Tansania'], SY: ['Syrien'], CD: ['Demokratische Republik Kongo', 'DR Kongo', 'Kongo-Kinshasa'],
  CG: ['Republik Kongo', 'Kongo', 'Kongo-Brazzaville'], CZ: ['Tschechien', 'Tschechische Republik'], BN: ['Brunei'],
  PS: ['Palästina'], KR: ['Südkorea', 'Korea'], KP: ['Nordkorea'], IR: ['Iran'], LA: ['Laos'], MD: ['Moldau', 'Moldawien', 'Moldova'],
  VA: ['Vatikanstadt', 'Vatikan'], FM: ['Mikronesien'], BO: ['Bolivien'], VE: ['Venezuela'], VN: ['Vietnam'],
  CI: ['Elfenbeinküste', 'Côte d’Ivoire'], TL: ['Osttimor', 'Timor-Leste'], AE: ['Vereinigte Arabische Emirate', 'VAE', 'Emirate'],
  MK: ['Nordmazedonien', 'Mazedonien'], SZ: ['Eswatini', 'Swasiland'], CV: ['Kap Verde', 'Cabo Verde'], MM: ['Myanmar', 'Birma', 'Burma'],
  XK: ['Kosovo'], NL: ['Niederlande', 'Holland'], BY: ['Belarus', 'Weißrussland'], DO: ['Dominikanische Republik'],
  CF: ['Zentralafrikanische Republik', 'ZAR'], BA: ['Bosnien und Herzegowina', 'Bosnien'], TW: ['Taiwan'], KN: ['St. Kitts und Nevis'],
  VC: ['St. Vincent und die Grenadinen'], LC: ['St. Lucia'], ST: ['São Tomé und Príncipe'], GQ: ['Äquatorialguinea'],
}

// Gebiete ohne ISO-Code, die zu einem Land gehören
const EXTRA = {
  Kosovo: 'XK',
  Somaliland: 'SO',
  Baikonur: 'KZ',
  'USNB Guantanamo Bay': 'CU',
  // Die ganze Insel Zypern als eine Form (sonst hätte sie Löcher)
  'N. Cyprus': 'CY',
  'Cyprus U.N. Buffer Zone': 'CY',
  Akrotiri: 'CY',
  Dhekelia: 'CY',
}

const R = 6371
const SIZE = 400
const PAD = 24

const byCode = new Map()
for (const g of topo.objects.countries.geometries) {
  const code = g.id ? countries.numericToAlpha2(g.id) : EXTRA[g.properties.name]
  if (!code || !SOVEREIGN.includes(code)) continue
  if (!byCode.has(code)) byCode.set(code, [])
  byCode.get(code).push(g)
}

const toRad = (d) => (d * Math.PI) / 180
function haversine([lon1, lat1], [lon2, lat2]) {
  const a = Math.sin(toRad(lat2 - lat1) / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(toRad(lon2 - lon1) / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(a))
}
function sample(ring, n) {
  const step = Math.max(1, Math.floor(ring.length / n))
  const pts = []
  for (let i = 0; i < ring.length; i += step) pts.push(ring[i])
  return pts
}

// Ringe in falscher Drehrichtung würden als „ganze Erde ohne diese Insel“ gelesen (z. B. Malediven) → umdrehen
function fixWinding(geom) {
  const polys = geom.type === 'Polygon' ? [geom.coordinates] : geom.coordinates
  return {
    type: 'MultiPolygon',
    coordinates: polys.map((coords) =>
      geoArea({ type: 'Polygon', coordinates: coords }) > 2 * Math.PI ? coords.map((r) => [...r].reverse()) : coords,
    ),
  }
}

// Nur die zusammenhängende Hauptlandmasse zeigen (z. B. Frankreich ohne Französisch-Guayana, USA ohne Hawaii):
// Ausgehend vom größten Teil kommt jede Insel dazu, die weniger als 800 km von einem bereits gewählten Teil entfernt ist.
function mainCluster(geom) {
  const polys = geom.coordinates.map((coords) => {
    const poly = { type: 'Polygon', coordinates: coords }
    const center = geoCentroid(poly)
    const pts = sample(coords[0], 60)
    const radius = Math.max(0, ...pts.map((p) => haversine(center, p)))
    return { coords, area: geoArea(poly), center, pts, radius }
  })
  polys.sort((a, b) => b.area - a.area)
  const kept = [polys[0]]
  let rest = polys.slice(1)
  let changed = true
  while (changed) {
    changed = false
    rest = rest.filter((cand) => {
      for (const k of kept) {
        // Grobe Abschätzung über Mittelpunkte und Radien, nur bei Bedarf Punkt für Punkt prüfen
        if (haversine(cand.center, k.center) - cand.radius - k.radius > 800) continue
        if (cand.pts.some((p) => k.pts.some((q) => haversine(p, q) < 800))) {
          kept.push(cand)
          changed = true
          return false
        }
      }
      return true
    })
  }
  return { type: 'MultiPolygon', coordinates: kept.map((k) => k.coords) }
}

// SVG-Pfad mit 1 Nachkommastelle; Punkte, die näher als MIN_STEP am vorherigen liegen, fallen weg.
// So bleiben alle sichtbaren Details erhalten, ohne dass die Datei unnötig groß wird.
const MIN_STEP = 0.35
function svgPath(projection, geo) {
  let out = ''
  let ring = []
  const flush = () => {
    if (ring.length >= 2) out += 'M' + ring.map((p) => p.join(',')).join('L') + 'Z'
    ring = []
  }
  const ctx = {
    moveTo(x, y) {
      flush()
      ring.push([+x.toFixed(1), +y.toFixed(1)])
    },
    lineTo(x, y) {
      const [lx, ly] = ring[ring.length - 1]
      if (Math.hypot(x - lx, y - ly) >= MIN_STEP) ring.push([+x.toFixed(1), +y.toFixed(1)])
    },
    closePath: flush,
  }
  geoPath(projection, ctx)(geo)
  flush()
  return out
}

const NICE = [1, 2, 5, 10, 15, 20, 30]
const out = []
for (const [code, geoms] of byCode) {
  const merged = fixWinding(merge(topo, geoms))
  const full = { type: 'Feature', properties: {}, geometry: merged }
  const main = { type: 'Feature', properties: {}, geometry: mainCluster(merged) }
  const [lon, lat] = geoCentroid(main)

  const projection = geoAzimuthalEqualArea().rotate([-lon, -lat]).clipAngle(90)
    .fitExtent([[PAD, PAD], [SIZE - PAD, SIZE - PAD]], main)

  // Gradnetz passend zur Größe des Landes
  let maxDeg = 0
  for (const poly of main.geometry.coordinates) for (const p of poly[0]) maxDeg = Math.max(maxDeg, haversine([lon, lat], p) / 111)
  const step = NICE.find((s) => (maxDeg * 2) / s <= 6) ?? 30
  projection.clipExtent([[0, 0], [SIZE, SIZE]])
  const graticule = geoPath(projection).digits(1)(geoGraticule().step([step, step]).precision(Math.min(1, step / 4))())

  const de = countries.getNames('de')[code]
  const nameDe = NAMES[code]?.[0] ?? (code === 'XK' ? 'Kosovo' : de)
  const aliases = new Set([nameDe, ...(NAMES[code] ?? [])])
  if (code !== 'XK') {
    for (const n of [].concat(countries.getName(code, 'de', { select: 'all' }) ?? [])) aliases.add(n)
    for (const n of [].concat(countries.getName(code, 'en', { select: 'all' }) ?? [])) aliases.add(n)
  } else aliases.add('Kosovo')

  const areaKm2 = Math.round(geoArea(full) * R * R)
  out.push({
    id: code,
    name: nameDe,
    aliases: [...aliases].filter((a) => a !== nameDe),
    lon: +lon.toFixed(3),
    lat: +lat.toFixed(3),
    areaKm2,
    tier: EASY.includes(code) ? 1 : areaKm2 >= 25000 ? 2 : 3,
    path: svgPath(projection, main),
    graticule,
  })
}

out.sort((a, b) => a.name.localeCompare(b.name, 'de'))
const missing = SOVEREIGN.filter((c) => !byCode.has(c))
writeFileSync(new URL('../src/shared/countries.json', import.meta.url), JSON.stringify(out))
console.log(`${out.length} Länder geschrieben. Ohne Form in den Daten: ${missing.join(', ') || '–'}`)
console.log('Stufen:', [1, 2, 3].map((t) => `${t}: ${out.filter((c) => c.tier === t).length}`).join(', '))
