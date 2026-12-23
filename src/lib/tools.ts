import * as I from '@/icons'

export type Group = 'Data' | 'Text' | 'Security and IDs' | 'Time and colour'
export const GROUPS: Group[] = ['Data', 'Text', 'Security and IDs', 'Time and colour']

export interface Tool {
  id: string
  name: string
  /** one line, on cards, in the palette and for search engines */
  blurb: string
  group: Group
  icon: I.IconComponent
  keywords: string
  /** can take the text of another tool's result */
  takesText?: boolean
}

// scripts/spa-fallback.mjs reads id, name and blurb from this list, so keep each on one line.
export const TOOLS: Tool[] = [
  { id: 'json-formatter', name: 'JSON formatter', group: 'Data', icon: I.Braces, takesText: true,
    blurb: 'Tidy, check or shrink JSON. Long numbers stay exact, and mistakes come with a line and a fix.', keywords: 'format pretty print beautify minify validate lint check sort keys' },
  { id: 'convert-json-yaml-csv', name: 'JSON, YAML and CSV', group: 'Data', icon: I.Exchange, takesText: true,
    blurb: 'Turn JSON, YAML and CSV into each other, and see what changed on the way.', keywords: 'convert yml excel table spreadsheet transform' },
  { id: 'compare-text', name: 'Compare texts', group: 'Text', icon: I.Compare, takesText: true,
    blurb: 'See what changed between two texts, line by line and word by word.', keywords: 'diff difference patch merge changes' },
  { id: 'regex-tester', name: 'Regex tester', group: 'Text', icon: I.Find, takesText: true,
    blurb: 'Try a regular expression on your text. See every match and group, and replace as you type.', keywords: 'regular expression regexp pattern match replace' },
  { id: 'encode-decode', name: 'Encode and decode', group: 'Text', icon: I.Code, takesText: true,
    blurb: 'Base64, URL, HTML, hex and Unicode escapes, in both directions.', keywords: 'base64 url percent html entities hex unicode escape unescape atob btoa' },
  { id: 'jwt-decoder', name: 'JWT decoder', group: 'Security and IDs', icon: I.Key,
    blurb: 'Read what a JSON Web Token says, when it expires, and whether its signature is real.', keywords: 'json web token bearer auth oauth jwk jwks signature verify claims' },
  { id: 'hash-generator', name: 'Hash generator', group: 'Security and IDs', icon: I.Fingerprint, takesText: true,
    blurb: 'MD5, SHA-1, SHA-256, SHA-384 and SHA-512 of a text or file, with an optional key.', keywords: 'checksum digest sha md5 hmac verify file' },
  { id: 'uuid-generator', name: 'UUID generator', group: 'Security and IDs', icon: I.Id,
    blurb: 'Make random or time-ordered UUIDs, up to a thousand at once, or look inside one.', keywords: 'guid v4 v7 unique identifier id random' },
  { id: 'unix-timestamp', name: 'Timestamps', group: 'Time and colour', icon: I.Clock,
    blurb: 'Turn Unix timestamps into dates and back, in any time zone.', keywords: 'unix epoch time date convert milliseconds iso 8601 timezone utc' },
  { id: 'cron-expression', name: 'Cron expressions', group: 'Time and colour', icon: I.Calendar,
    blurb: 'Read a cron expression in plain words, and see the next times it runs.', keywords: 'crontab schedule job timer repeat' },
  { id: 'colour-converter', name: 'Colours', group: 'Time and colour', icon: I.Theme,
    blurb: 'Convert between HEX, RGB, HSL and OKLCH, check contrast, and make a set of shades.', keywords: 'color hex rgb hsl oklch palette contrast wcag accessibility shades tailwind' },
]

const byId = new Map(TOOLS.map((t) => [t.id, t]))
export const toolById = (id: string): Tool | undefined => byId.get(id)
