import data from './countries.json'
import type { Difficulty } from './types'

export interface Country {
  id: string
  name: string
  aliases: string[]
  lon: number
  lat: number
  areaKm2: number
  /** 1 = bekannt/groß, 2 = mittel, 3 = klein/schwer */
  tier: 1 | 2 | 3
  path: string
  graticule: string
}

export const COUNTRIES = data as Country[]
export const COUNTRY_BY_ID = new Map(COUNTRIES.map((c) => [c.id, c]))

export function normalize(s: string): string {
  return s
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

const INDEX = COUNTRIES.map((c) => ({
  country: c,
  name: normalize(c.name),
  terms: [c.name, ...c.aliases].map(normalize),
}))

/** Vorschläge fürs Eingabefeld: zuerst Treffer am Wortanfang, dann irgendwo im Namen. */
export function searchCountries(query: string, limit = 8): Country[] {
  const q = normalize(query)
  if (!q) return []
  const scored: { c: Country; s: number }[] = []
  for (const e of INDEX) {
    let s = Infinity
    if (e.name.startsWith(q)) s = 0
    else if (e.terms.some((t) => t.startsWith(q))) s = 1
    else if (e.terms.some((t) => t.split(' ').some((w) => w.startsWith(q)))) s = 2
    else if (e.terms.some((t) => t.includes(q))) s = 3
    if (s < Infinity) scored.push({ c: e.country, s })
  }
  scored.sort((a, b) => a.s - b.s || a.c.name.localeCompare(b.c.name, 'de'))
  return scored.slice(0, limit).map((x) => x.c)
}

/** Exakter Treffer (Name oder Alias), z. B. wenn jemand „usa“ tippt und Enter drückt. */
export function findExact(query: string): Country | undefined {
  const q = normalize(query)
  return INDEX.find((e) => e.terms.includes(q))?.country
}

export function poolFor(difficulty: Difficulty): Country[] {
  const maxTier = difficulty === 'leicht' ? 1 : difficulty === 'mittel' ? 2 : 3
  return COUNTRIES.filter((c) => c.tier <= maxTier)
}

export const DIFFICULTY_LABEL: Record<Difficulty, string> = {
  leicht: 'Leicht',
  mittel: 'Mittel',
  schwer: 'Schwer',
}

export const DIFFICULTY_HINT: Record<Difficulty, string> = {
  leicht: `${poolFor('leicht').length} bekannte Länder`,
  mittel: `${poolFor('mittel').length} Länder ohne Kleinststaaten`,
  schwer: `Alle ${COUNTRIES.length} Länder`,
}
