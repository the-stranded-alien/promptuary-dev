/** Made-up text and people for tests. Addresses use example.com and phone numbers are kept for fiction. */
import { below } from './secrets'
import { v4 } from './uuid'

const pick = <T>(l: readonly T[]) => l[below(l.length)]
const WORDS = 'lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat duis aute irure in reprehenderit voluptate velit esse cillum fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt culpa qui officia deserunt mollit anim id est laborum'.split(' ')
const FIRST = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit'
function sentence(): string {
  const n = 6 + below(10), w = Array.from({ length: n }, () => pick(WORDS))
  if (n > 9) w[3 + below(n - 6)] += ','
  return `${w[0][0].toUpperCase()}${w[0].slice(1)} ${w.slice(1).join(' ')}.`
}
export function lorem(kind: 'paragraphs' | 'sentences' | 'words', n: number, classic: boolean): string {
  if (kind === 'words') return [...(classic ? FIRST.toLowerCase().replace(',', '').split(' ') : []), ...Array.from({ length: n }, () => pick(WORDS))].slice(0, n).join(' ')
  const s = (k: number, start: boolean) => Array.from({ length: k }, (_, i) => (start && i === 0 ? `${FIRST}.` : sentence())).join(' ')
  return kind === 'sentences' ? s(n, classic) : Array.from({ length: n }, (_, i) => s(4 + below(4), classic && i === 0)).join('\n\n')
}

const GIVEN = ['Asha', 'Tom', 'Mei', 'Omar', 'Lucía', 'Kofi', 'Elena', 'Ravi', 'Sofia', 'Yuki', 'Liam', 'Zara', 'Noah', 'Amara', 'Ivan', 'Priya', 'Hugo', 'Leila', 'Mateo', 'Ingrid', 'Chen', 'Fatima', 'Jonas', 'Aisha', 'Diego', 'Nora']
const FAMILY = ['Rao', 'Lee', 'Okafor', 'García', 'Novak', 'Silva', 'Khan', 'Müller', 'Tanaka', 'Smith', 'Haddad', 'Larsen', 'Mensah', 'Rossi', 'Patel', 'Kowalski', 'Nguyen', 'Dubois', 'Iyer', 'Brown', 'Santos', 'Ali']
const CITY = [['Pune', 'India'], ['Leeds', 'United Kingdom'], ['Osaka', 'Japan'], ['Lyon', 'France'], ['Austin', 'United States'], ['Porto', 'Portugal'], ['Nairobi', 'Kenya'], ['Lima', 'Peru'], ['Oslo', 'Norway'], ['Perth', 'Australia'], ['Toronto', 'Canada'], ['Kraków', 'Poland']]
const STREET = ['Station Road', 'Park Street', 'Mill Lane', 'High Street', 'Lake View', 'Garden Road', 'Church Street', 'Hill Road']
const FIRM = ['Northwind', 'Bluebird', 'Harbour', 'Juniper', 'Lantern', 'Copper', 'Willow', 'Summit'], FIRM2 = ['Labs', 'Foods', 'Studio', 'Logistics', 'Systems', 'Books', 'Energy', 'Health']
const JOB = ['Engineer', 'Designer', 'Accountant', 'Teacher', 'Nurse', 'Product manager', 'Chef', 'Analyst', 'Electrician', 'Writer']

export const COLUMNS = [['id', 'Number'], ['uuid', 'UUID'], ['name', 'Name'], ['email', 'Email'], ['phone', 'Phone'], ['company', 'Company'], ['job', 'Job'], ['address', 'Address'], ['city', 'City'], ['country', 'Country'], ['amount', 'Amount'], ['date', 'Date'], ['active', 'Yes or no']] as const
export type Column = (typeof COLUMNS)[number][0]
type Value = string | number | boolean
export function records(columns: Column[], n: number, now = Date.now()): Record<string, Value>[] {
  return Array.from({ length: n }, (_, i) => {
    const given = pick(GIVEN), family = pick(FAMILY), [city, country] = pick(CITY), firm = `${pick(FIRM)} ${pick(FIRM2)}`
    const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    const all: Record<Column, () => Value> = {
      id: () => i + 1, uuid: v4, name: () => `${given} ${family}`, email: () => `${plain(given)}.${plain(family)}${i + 1}@example.com`, phone: () => `+1 ${pick([212, 312, 415, 617, 713])}-555-01${String(below(100)).padStart(2, '0')}`,
      company: () => firm, job: () => pick(JOB), address: () => `${1 + below(240)} ${pick(STREET)}`, city: () => city, country: () => country, amount: () => (100 + below(99900)) / 100, date: () => new Date(now - below(730) * 86400000).toISOString().slice(0, 10), active: () => below(4) > 0,
    }
    return Object.fromEntries(columns.map((c) => [c, all[c]()]))
  })
}
export function writeRecords(rows: Record<string, Value>[], as: 'json' | 'csv' | 'sql', table = 'people'): string {
  if (!rows.length || !Object.keys(rows[0]).length) return ''
  if (as === 'json') return `${JSON.stringify(rows, null, 2)}\n`
  const names = Object.keys(rows[0])
  if (as === 'csv') return `${[names, ...rows.map((r) => names.map((n) => (/[",]/.test(String(r[n])) ? `"${String(r[n]).replace(/"/g, '""')}"` : r[n])))].map((r) => r.join(',')).join('\n')}\n`
  return `INSERT INTO ${table} (${names.join(', ')}) VALUES\n${rows.map((r) => `  (${names.map((n) => (typeof r[n] === 'string' ? `'${r[n].replace(/'/g, "''")}'` : typeof r[n] === 'boolean' ? String(r[n]).toUpperCase() : r[n])).join(', ')})`).join(',\n')};\n`
}
