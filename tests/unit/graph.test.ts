import { describe, expect, it } from 'vitest'
import { compareTrees } from '@/lib/graph/diff'
import { closeAll, countValues, Hues, makeCard, openUntil, reveal, search, wayOf, wayText, type Card, type Source } from '@/lib/graph/model'
import { sceneSvg, type Look } from '@/lib/graph/paint'
import { guessFormat, readData } from '@/lib/graph/read'
import { cardAt, inView, layoutTree, type Scene } from '@/lib/graph/scene'
import { schemaScene } from '@/lib/graph/schema'
import { readJson } from '@/lib/json'

const read = (s: string) => readJson(s).root
const start = (root: Source, name = 'Root') => { const hues = new Hues(); return { hues, card: makeCard(root, name, hues, { parent: null, via: null, index: 0 }) } }
const overlaps = (s: Scene) => { const by = [...s.cards].sort((a, b) => a.x - b.x); let n = 0; for (let i = 0; i < by.length; i++) for (let j = i + 1; j < by.length && by[j].x < by[i].x + by[i].w; j++) if (by[i].y < by[j].y + by[j].h && by[j].y < by[i].y + by[i].h) n++; return n }
const SQUAD = '{"name":"Squad","members":[{"name":"Ann","powers":["fly","see"],"home":{"city":"X"}},{"name":"Bob","powers":[],"home":{"city":"Y"}}],"9":{"a b":[1,{"z":null}]}}'
const colour = { ink: '#111', fill: '#222', edge: '#333', solid: '#444', title: '#111', note: '#222', on: '#fff' }
const LOOK: Look = { paper: '#fff', dots: '#eee', card: '#fff', line: '#ccc', soft: '#eee', ink: '#111', muted: '#555', faint: '#999', accent: '#0a0', hues: Array(5).fill(colour), string: '#a50', number: '#50a', word: '#a05', marks: { added: colour, deleted: colour, changed: colour }, shade: '#0001', strong: false }

describe('cards', () => {
  it('leads from a list’s row straight to its items', () => {
    const { card, hues } = start(read(SQUAD)); openUntil(card, hues, 100)
    const s = layoutTree(card, false)
    expect(s.cards.map((c) => c.title)).toEqual(['Squad', 'Ann', 'powers', 'home', 'Bob', 'home', '9', 'a b', 'a b 2'])
    expect(s.edges).toHaveLength(8); expect(card.rows.map((r) => r.text)).toEqual(['Squad', '[2]', '{1}']); expect(card.rows.map((r) => r.key)).toEqual(['name', 'members', '9'])
    expect(s.cards.map((c) => wayText(wayOf(c)))).toEqual(['$', '$.members[0]', '$.members[0].powers', '$.members[0].home', '$.members[1]', '$.members[1].home', "$['9']", "$['9']['a b']", "$['9']['a b'][1]"])
    expect(s.cards[3].hue).toBe(s.cards[5].hue)
  })
  it('never puts cards on top of each other, in either direction', () => {
    const rnd = (n: number) => { let s = 7; return () => (s = (s * 16807) % 2147483647) % n }, r = rnd(4)
    const make = (d: number): unknown => (d === 0 ? r() : r() === 0 ? Array.from({ length: r() + 1 }, () => make(d - 1)) : Object.fromEntries(Array.from({ length: r() + 1 }, (_, i) => [`key${i}`, make(d - 1)])))
    for (let i = 0; i < 40; i++) for (const down of [false, true]) { const { card, hues } = start(read(JSON.stringify({ a: make(5), b: make(5) }))); openUntil(card, hues, 600); expect(overlaps(layoutTree(card, down))).toBe(0) }
  })
  it('shows a long list in pages, and finds a value far inside it', () => {
    const { card, hues } = start(read(JSON.stringify(Array.from({ length: 5000 }, (_, i) => ({ id: i, deep: { v: `value ${i}` } }))))); openUntil(card, hues, 200)
    const s = layoutTree(card, false), more = s.cards.find((c) => c.more)!
    expect(more.title).toBe('Show 100 more'); expect(s.cards.length).toBeLessThan(210)
    const [hit] = search(card.source!, 'value 4321'); expect(wayText(hit.way)).toBe('$[4321].deep.v')
    const found = reveal(card, hit.way, hues); expect(found.card.rows[found.row].text).toBe('value 4321'); expect(wayText(wayOf(found.card))).toBe('$[4321].deep')
    closeAll(card); expect(layoutTree(card, false).cards).toHaveLength(1)
  })
  it('reveals every value of a JSON', () => { const root = read(SQUAD); for (const q of ['ann', 'fly', 'see', 'city', 'null', 'a b']) for (const h of search(root, q)) { const { card, hues } = start(root), f = reveal(card, h.way, hues); expect(f.row).toBeGreaterThanOrEqual(0); expect(`${f.card.rows[f.row].key} ${f.card.rows[f.row].text}`.toLowerCase()).toContain(q) } })
  it('handles 200,000 cards and a very deep JSON', () => {
    const { card, hues } = start(read(`[${Array.from({ length: 100_000 }, (_, i) => `{"id":${i},"in":{"v":1}}`).join(',')}]`)); card.links[0].shown = 1e6; openUntil(card, hues, 1e6)
    const t = performance.now(), s = layoutTree(card, false); expect(s.cards).toHaveLength(200_001); expect(performance.now() - t).toBeLessThan(10_000) // about 1 s; work that grew with the square of the cards would take minutes
    const c: Card = s.cards[150_000]; expect(cardAt(s, c.x + 5, c.y + 5)).toBe(c); expect(inView(s, c.x, c.y, 400, 400).length).toBeLessThan(30)
    const deep = start(read(`${'{"a":'.repeat(900)}1${'}'.repeat(900)}`)); openUntil(deep.card, deep.hues, 2000); expect(layoutTree(deep.card, true).cards).toHaveLength(900)
    expect(countValues(read(SQUAD))).toEqual({ boxes: 11, values: 9 })
  }, 90_000)
  it('writes a correct SVG', () => { const { card, hues } = start(read('{"a<b":"x & \\"y\\"","c":{"d":"#ff0000"}}')); openUntil(card, hues, 9); const svg = sceneSvg(layoutTree(card, false), LOOK), doc = new DOMParser().parseFromString(svg, 'image/svg+xml'); expect(doc.querySelector('parsererror')).toBeNull(); expect(doc.documentElement.textContent).toContain('a<b'); expect(svg).toContain('#ff0000') })
})
describe('formats', () => {
  it.each([['{"a":1}', 'json'], ['{\n"a":1}', 'json'], ['{"a":1}\n{"a":2}', 'jsonl'], ['a: 1\nb:\n  - x', 'yaml'], ['- a\n- b', 'yaml'], ['<a/>', 'xml'], ['a,b\n1,2', 'csv'], ['42', 'json']])('%s is %s', (t, f) => { expect(guessFormat(t)).toBe(f); expect(() => readData(t, guessFormat(t))).not.toThrow() })
  it('finds the line of a mistake in JSON Lines', () => { try { readData('{"a":1}\n{"a":}', 'jsonl'); expect.unreachable() } catch (e) { expect(e).toMatchObject({ line: 2 }) } })
})
describe('comparing', () => {
  const diff = (a: string, b: string) => compareTrees(read(a), read(b))
  it('counts what changed, and ignores order and moved items with an id', () => {
    expect(diff('{"a":1,"b":[1,2]}', '{"b":[1,2],"a":1.0}').totals).toEqual({ added: 0, deleted: 0, changed: 0 })
    expect(diff('[{"id":1,"v":1},{"id":2,"v":2}]', '[{"id":2,"v":3},{"id":1,"v":1},{"id":3}]').totals).toEqual({ added: 1, deleted: 0, changed: 1 })
    expect(diff('["a","b","c"]', '["a","x","b","c"]').totals).toEqual({ added: 1, deleted: 0, changed: 0 })
    const r = diff('{"a":"x","gone":{"z":1},"k":1}', '{"a":"y","k":{"q":1}}'); expect(r.totals).toEqual({ added: 0, deleted: 1, changed: 2 })
    const { card } = start(r.root); expect(card.rows.map((x) => [x.key, x.was, x.text, x.mark])).toEqual([['a', 'x', 'y', 'changed'], ['gone', undefined, '{1}', 'deleted'], ['k', '1', '{1}', 'changed']])
  })
})
describe('schemas', () => {
  it('draws SQL tables with their keys', () => {
    const { scene, from } = schemaScene("CREATE TABLE users (id SERIAL PRIMARY KEY, name varchar(50) NOT NULL, note text DEFAULT 'a,b)c');\ncreate table if not exists \"public\".\"orders\" (id int, user_id int not null, total numeric(10, 2), PRIMARY KEY (id), CONSTRAINT f FOREIGN KEY (user_id) REFERENCES users(id));\nCREATE TABLE lines (order_id int REFERENCES orders ON DELETE CASCADE); ALTER TABLE ONLY lines ADD COLUMN x int;")
    expect(from).toBe('SQL tables'); expect(scene.cards.map((c) => [c.title, c.rows.map((r) => `${r.key} ${r.text}`)])).toEqual([['users', ['id serial  PK', 'name varchar(50)', 'note text?']], ['orders', ['id int?  PK', 'user_id int  FK', 'total numeric(10, 2)?']], ['lines', ['order_id int?  FK']]])
    expect(scene.edges.map((e) => [e.from.title, e.row, e.to.title])).toEqual([['orders', 1, 'users'], ['lines', 0, 'orders']]); expect(overlaps(scene)).toBe(0)
  })
  it('draws JSON Schema, circles too, and the shape of a plain JSON', () => {
    const s = schemaScene('{"title":"Tree","properties":{"kids":{"type":"array","items":{"$ref":"#"}},"kind":{"$ref":"#/$defs/Kind"},"n":{"type":["integer","null"]}},"required":["n"],"$defs":{"Kind":{"enum":["a","b"]}}}')
    expect(s.scene.cards.map((c) => [c.title, c.rows.map((r) => `${r.key} ${r.text}`)])).toEqual([['Tree', ['kids Tree[]?', 'kind Kind?', 'n integer | null']], ['Kind', ['a ', 'b ']]]); expect(s.scene.edges.map((e) => e.to.title)).toEqual(['Tree', 'Kind'])
    expect(schemaScene(SQUAD).scene.cards.map((c) => c.title)).toContain('Member'); expect(() => schemaScene('[1]')).toThrow('no objects')
  })
})
