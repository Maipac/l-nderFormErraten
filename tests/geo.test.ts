import { describe, expect, it } from 'vitest'
import { COUNTRIES, COUNTRY_BY_ID, findExact, poolFor, searchCountries } from '../src/shared/countries'
import { bearingDeg, compass, distanceKm } from '../src/shared/geo'
import { evaluateGuess } from '../src/shared/room'

const c = (id: string) => COUNTRY_BY_ID.get(id)!

describe('Länderdaten', () => {
  it('enthält alle Länder mit Form und deutschem Namen', () => {
    expect(COUNTRIES.length).toBeGreaterThan(190)
    for (const x of COUNTRIES) {
      expect(x.path.length).toBeGreaterThan(10)
      expect(x.name).toBeTruthy()
    }
  })

  it('Schwierigkeitsstufen bauen aufeinander auf', () => {
    expect(poolFor('leicht').length).toBeLessThan(poolFor('mittel').length)
    expect(poolFor('mittel').length).toBeLessThan(poolFor('schwer').length)
    expect(poolFor('leicht').map((x) => x.id)).toContain('DE')
  })

  it('findet Länder über Namen, Aliase und ohne Umlaute', () => {
    expect(searchCountries('deu')[0].id).toBe('DE')
    expect(searchCountries('osterr')[0].id).toBe('AT')
    expect(findExact('usa')?.id).toBe('US')
    expect(findExact('Germany')?.id).toBe('DE')
    expect(findExact('Großbritannien')?.id).toBe('GB')
    expect(searchCountries('kongo').map((x) => x.id)).toEqual(expect.arrayContaining(['CD', 'CG']))
  })
})

describe('Entfernung und Richtung', () => {
  it('Berlin-ish → Paris-ish', () => {
    const d = distanceKm({ lon: 13.4, lat: 52.5 }, { lon: 2.35, lat: 48.86 })
    expect(d).toBeGreaterThan(850)
    expect(d).toBeLessThan(900)
  })

  it('Spanien liegt von Deutschland aus im Südwesten', () => {
    expect(compass(bearingDeg(c('DE'), c('ES'))).short).toBe('SW')
    expect(compass(bearingDeg(c('DE'), c('NO'))).short).toBe('N')
    expect(compass(bearingDeg(c('DE'), c('PL'))).short).toBe('O')
  })

  it('bewertet Treffer und Fehlversuche', () => {
    const hit = evaluateGuess(c('FR'), c('FR'))
    expect(hit).toMatchObject({ correct: true, distanceKm: 0, proximity: 100 })
    const miss = evaluateGuess(c('FR'), c('DE'))
    expect(miss.correct).toBe(false)
    expect(miss.distanceKm).toBeGreaterThan(400)
    expect(miss.proximity).toBeLessThan(100)
  })
})
