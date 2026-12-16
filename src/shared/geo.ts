const R = 6371
const toRad = (d: number) => (d * Math.PI) / 180
const toDeg = (r: number) => (r * 180) / Math.PI

export interface LonLat {
  lon: number
  lat: number
}

/** Großkreis-Entfernung in km */
export function distanceKm(a: LonLat, b: LonLat): number {
  const dLat = toRad(b.lat - a.lat)
  const dLon = toRad(b.lon - a.lon)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)))
}

/** Anfangskurs von a nach b in Grad (0 = Norden, 90 = Osten) */
export function bearingDeg(a: LonLat, b: LonLat): number {
  const φ1 = toRad(a.lat)
  const φ2 = toRad(b.lat)
  const Δλ = toRad(b.lon - a.lon)
  const y = Math.sin(Δλ) * Math.cos(φ2)
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ)
  return (toDeg(Math.atan2(y, x)) + 360) % 360
}

const SHORT = ['N', 'NO', 'O', 'SO', 'S', 'SW', 'W', 'NW']
const LONG = ['Norden', 'Nordosten', 'Osten', 'Südosten', 'Süden', 'Südwesten', 'Westen', 'Nordwesten']

export function compass(bearing: number): { short: string; long: string } {
  const i = Math.round(bearing / 45) % 8
  return { short: SHORT[i], long: LONG[i] }
}

/** Halber Erdumfang = maximal mögliche Entfernung */
const MAX_KM = 20015

export function proximity(km: number): number {
  return Math.max(0, Math.round((1 - km / MAX_KM) * 100))
}
