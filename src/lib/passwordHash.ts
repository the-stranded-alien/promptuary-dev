/** Slow hashes for storing passwords. Run in a worker, because slow is the point. */
import { argon2id } from '@noble/hashes/argon2.js'
import { compareSync, hashSync } from 'bcryptjs'
import { base64ToBytes, bytesToBase64 } from './encode'
import { Problem } from './problem'

export type HashJob = { do: 'argon2id'; password: string; memory: number; rounds: number; lanes: number } | { do: 'bcrypt'; password: string; cost: number } | { do: 'check'; password: string; hash: string }
export type HashAnswer = { text?: string; fits?: boolean; error?: string; took: number }
const bare = (b: Uint8Array) => bytesToBase64(b).replace(/=+$/, '')

export function runHash(j: HashJob): Omit<HashAnswer, 'took'> {
  if (j.do === 'bcrypt') return { text: hashSync(j.password, j.cost) }
  if (j.do === 'argon2id') {
    const salt = crypto.getRandomValues(new Uint8Array(16))
    return { text: `$argon2id$v=19$m=${j.memory},t=${j.rounds},p=${j.lanes}$${bare(salt)}$${bare(argon2id(j.password, salt, { m: j.memory, t: j.rounds, p: j.lanes, dkLen: 32 }))}` }
  }
  const h = j.hash.trim()
  if (/^\$2[abxy]?\$\d\d\$[./A-Za-z0-9]{53}$/.test(h)) return { fits: compareSync(j.password, h.replace(/^\$2[xy]?\$/, '$2b$')) }
  const a = /^\$argon2id\$v=19\$m=(\d+),t=(\d+),p=(\d+)\$([A-Za-z0-9+/]+)\$([A-Za-z0-9+/]+)$/.exec(h)
  if (!a) throw new Problem(/^\$argon2[id]\$/.test(h) ? 'Only the argon2id kind can be checked here.' : 'This isn’t a bcrypt or Argon2id hash. They start with $2b$ or $argon2id$.')
  const want = base64ToBytes(a[5])
  if (Number(a[1]) > 1048576 || Number(a[2]) > 20) throw new Problem('This hash needs more memory or rounds than a browser can give.')
  const got = argon2id(j.password, base64ToBytes(a[4]), { m: Number(a[1]), t: Number(a[2]), p: Number(a[3]), dkLen: want.length })
  return { fits: got.every((x, i) => x === want[i]) }
}
