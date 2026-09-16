import Holidays from 'date-holidays'
import { toISODateOnly } from './calendarGrid'

export interface NationalHoliday {
  date: string // 'YYYY-MM-DD'
  name: string
}

const hd = new Holidays('BR')

// Um ano inteiro é calculado de uma vez e cacheado — a biblioteca não bate
// em nenhuma API (é só cálculo de calendário), mas não há por que refazer a
// mesma conta a cada troca de mês na grade.
const yearCache = new Map<number, NationalHoliday[]>()

function holidaysForYear(year: number): NationalHoliday[] {
  const cached = yearCache.get(year)
  if (cached) return cached

  // Só 'public' — a biblioteca também devolve datas comemorativas
  // (Dia das Mães, Dia dos Namorados) e feriados facultativos/bancários
  // (Carnaval, Corpus Christi) que não são feriado nacional de fato.
  const holidays = hd
    .getHolidays(year)
    .filter((holiday) => holiday.type === 'public')
    .map((holiday) => ({
      date: holiday.date.slice(0, 10),
      name: holiday.name,
    }))
  yearCache.set(year, holidays)
  return holidays
}

// Feriados nacionais entre [from, to] (inclusive), em ordem cronológica.
export function listNationalHolidaysInRange(from: Date, to: Date): NationalHoliday[] {
  // Componentes de data LOCAIS, não `toISOString()` (que converte pra UTC e
  // desloca um dia em fusos negativos como o do Brasil) — mesmo cuidado já
  // aplicado em `formatDate`/`toISODateOnly` no resto do app.
  const fromIso = toISODateOnly(from)
  const toIso = toISODateOnly(to)
  const years = new Set<number>()
  for (let year = from.getFullYear(); year <= to.getFullYear(); year += 1) {
    years.add(year)
  }
  return [...years]
    .flatMap((year) => holidaysForYear(year))
    .filter((holiday) => holiday.date >= fromIso && holiday.date <= toIso)
    .sort((a, b) => a.date.localeCompare(b.date))
}

export function findHolidayOnDay(
  holidays: NationalHoliday[],
  day: string,
): NationalHoliday | undefined {
  return holidays.find((holiday) => holiday.date === day)
}
