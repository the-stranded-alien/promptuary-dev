import { describe, expect, it } from 'vitest'
import { parse } from 'yaml'
import { convert, guessDelimiter } from '@/lib/convert'
import { attempt } from '@/lib/problem'

const flat = { indent: 0 }
const to = (t: string, from: 'json' | 'yaml' | 'csv', into: 'json' | 'yaml' | 'csv', o = {}) => convert(t, from, into, { ...flat, ...o }).text.trimEnd()
const mistake = (run: () => unknown) => { const r = attempt(run); return r.ok ? null : r.problem }

describe('YAML', () => {
  it('there and back gives the same JSON, big numbers and odd names too', () => {
    const json = '{"b":1,"1":"no","id":12345678901234567890,"on":"yes","z":"007","n":"~","date":"2026-12-23","t":"12:30","e":"","m":"a\\nb\\n","l":[[],{}],"__proto__":1}'
    expect(to(convert(json, 'json', 'yaml').text, 'yaml', 'json')).toBe(json)
  })
  it('quotes the words older readers take for true and false', () => {
    const y = convert('{"country":"no","switch":"on"}', 'json', 'yaml').text
    expect(y).toMatch(/country: "no"/)
    expect(parse(y, { version: '1.1' })).toEqual({ country: 'no', switch: 'on' })
  })
  it('expands anchors and <<', () => expect(to('base: &b {x: 1}\nmine:\n  <<: *b\n  y: 2\n', 'yaml', 'json')).toBe('{"base":{"x":1},"mine":{"x":1,"y":2}}'))
  it('makes a list of several documents, and says so', () => {
    const r = convert('a: 1\n---\nb: 2\n', 'yaml', 'json', flat)
    expect(r.text).toBe('[{"a":1},{"b":2}]\n')
    expect(r.notes.join()).toMatch(/2 documents/)
  })
  it('says where a mistake is', () => {
    const p = mistake(() => convert('a: 1\nb: [1, 2\nc: 3', 'yaml', 'json'))
    expect(p?.line).toBeGreaterThan(1)
    expect(p?.message).not.toMatch(/\n/)
  })
  it('refuses an alias bomb', () => {
    const bomb = ['a: &a [x,x,x,x,x,x,x,x,x]', ...'bcdefghi'.split('').map((c, i) => `${c}: &${c} [${Array(9).fill(`*${'abcdefgh'[i]}`).join(',')}]`)].join('\n')
    expect(mistake(() => convert(bomb, 'yaml', 'json'))?.message).toMatch(/aliases/)
  })
  it('turns infinity into null and says so', () => expect(convert('a: .inf', 'yaml', 'json', flat)).toEqual({ text: '{"a":null}\n', notes: [expect.stringMatching(/infinity/)] }))
})

describe('CSV', () => {
  it('reads quotes, line breaks and commas in values', () => expect(to('name,note\n"Lee, A","said ""hi""\nthen left"\n', 'csv', 'json')).toBe('[{"name":"Lee, A","note":"said \\"hi\\"\\nthen left"}]'))
  it('only makes a number when nothing is lost', () => expect(to('a,b,c,d,e,f,g\n007,1.50,12,-3.5,true,"5",12345678901234567890', 'csv', 'json')).toBe('[{"a":"007","b":"1.50","c":12,"d":-3.5,"e":true,"f":"5","g":12345678901234567890}]'))
  it('keeps everything as text when asked', () => expect(to('a\n1', 'csv', 'json', { types: false })).toBe('[{"a":"1"}]'))
  it('names columns that have none, or the same one', () => {
    const r = convert('id,,id\n1,2,3,4', 'csv', 'json', flat)
    expect(r.text).toBe('[{"id":1,"column_2":2,"id_2":3,"column_4":4}]\n')
    expect(r.notes).toHaveLength(2)
  })
  it('finds the separator', () => {
    expect(guessDelimiter('a;b;c\n1,5;2;3')).toBe(';')
    expect(guessDelimiter('a\tb\n')).toBe('\t')
    expect(guessDelimiter('"a;b;c",d\n')).toBe(',')
  })
  it('reads Windows files, a byte order mark and blank lines', () => expect(to('\ufeffa,b\r\n1,2\r\n\r\n3,\r\n', 'csv', 'json')).toBe('[{"a":1,"b":2},{"a":3,"b":""}]'))
  it('says where an open quote is', () => expect(mistake(() => convert('a,b\n1,"2', 'csv', 'json'))).toMatchObject({ line: 2, column: 3 }))
  it('writes nested values as columns with a dot, and quotes what needs it', () => {
    const r = convert('[{"n":"a,b","at":{"city":"X"}},{"n":" c","tags":[1,2]}]', 'json', 'csv')
    expect(r.text).toBe('n,at.city,tags\n"a,b",X,\n" c",,"[1,2]"\n')
    expect(r.notes).toHaveLength(2)
  })
  it('finds the table inside an object, and says what it left out', () => {
    const r = convert('{"page":1,"users":[{"a":1}]}', 'json', 'csv')
    expect(r.text).toBe('a\n1\n')
    expect(r.notes.join()).toMatch(/users.*page/)
  })
  it('can’t make a table of one value', () => expect(mistake(() => convert('3', 'json', 'csv'))?.message).toMatch(/table/))
  it('there and back', () => {
    const csv = 'a,b\n"x ""y""","1\n2"\n,z\n'
    expect(convert(convert(csv, 'csv', 'json').text, 'json', 'csv').text).toBe(csv)
    expect(convert(convert('[{"a":""},{"a":"x"}]', 'json', 'csv').text, 'csv', 'json', flat).text).toBe('[{"a":""},{"a":"x"}]\n')
  })
})
