/** Writes dist/licences.txt: the notices of the open-source libraries that are part of the app. */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'

const { packages } = JSON.parse(readFileSync('package-lock.json', 'utf8'))
const out = [], bare = []
for (const [dir, p] of Object.entries(packages)) {
  if (!dir || p.dev || p.optional || !existsSync(dir)) continue
  const own = JSON.parse(readFileSync(`${dir}/package.json`, 'utf8')), files = readdirSync(dir).filter((f) => /^(licen[cs]e|notice|copying)/i.test(f))
  if (/types\//.test(own.name)) continue
  const kind = typeof own.license === 'string' ? own.license : own.license?.type ?? 'see its website'
  if (!files.length) bare.push(`${own.name} ${own.version} (${kind})`)
  else out.push(`${own.name} ${own.version} (${kind})\n\n${files.map((f) => readFileSync(`${dir}/${f}`, 'utf8').trim()).join('\n\n')}`)
}
writeFileSync('dist/licences.txt', `Promptuary Dev is made with these open-source libraries. Thank you to the people who write them.\n\n${out.concat(bare.length ? [`Also:\n\n${bare.join('\n')}`] : []).join(`\n\n${'-'.repeat(72)}\n\n`)}\n`)
console.log(`Licences: ${out.length} libraries, ${bare.length} without a licence file`)
