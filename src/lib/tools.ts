import * as I from '@/icons'

/** The groups, in order, with a line about each. */
export const GROUP_NOTES = {
  Diagrams: 'See how data and systems fit together.',
  'JSON and data': 'Read it, fix it, search it, change its format.',
  'Code and text': 'Tidy, compare and rewrite.',
  Web: 'Links, requests, networks and whole websites.',
  Time: 'Cities, dates, timestamps and schedules.',
  Security: 'Tokens, passwords, keys and certificates.',
  Generators: 'Make something new.',
  Numbers: 'Bases, sizes and permissions.',
  'Colour and images': 'Colours, CSS, icons and pictures.',
} as const
export type Group = keyof typeof GROUP_NOTES
export const GROUPS = Object.keys(GROUP_NOTES) as Group[]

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
  { id: 'json-graph', name: 'JSON graph', group: 'Diagrams', icon: I.Graph, takesText: true,
    blurb: 'See JSON, YAML, XML or CSV as a graph you can open, search and edit. Very large files work.', keywords: 'visualise visualize diagram tree nodes viewer jsonl ndjson xml yaml csv crack explore' },
  { id: 'compare-json', name: 'Compare as a graph', group: 'Diagrams', icon: I.Compare, takesText: true,
    blurb: 'See what changed between two versions of a JSON, YAML, XML or CSV, as one coloured graph.', keywords: 'diff json yaml difference visual changes config' },
  { id: 'schema-diagram', name: 'Schema diagram', group: 'Diagrams', icon: I.Tables, takesText: true,
    blurb: 'SQL tables, JSON Schema or OpenAPI as a diagram, with a line for each reference.', keywords: 'erd er entity relationship database ddl create table json schema swagger openapi uml' },
  { id: 'mermaid-diagram', name: 'Mermaid diagrams', group: 'Diagrams', icon: I.Flow, takesText: true,
    blurb: 'Flowcharts, sequences, states and timelines from a few lines of Mermaid text.', keywords: 'flowchart sequence gantt class state uml text to diagram mmd' },
  { id: 'json-formatter', name: 'JSON formatter', group: 'JSON and data', icon: I.Braces, takesText: true,
    blurb: 'Tidy, check or shrink JSON. Long numbers stay exact, and mistakes come with a line and a fix.', keywords: 'format pretty print beautify minify validate lint check sort keys' },
  { id: 'convert-json-yaml-csv', name: 'JSON, YAML and CSV', group: 'JSON and data', icon: I.Exchange, takesText: true,
    blurb: 'Turn JSON, YAML and CSV into each other, and see what changed on the way.', keywords: 'convert yml excel table spreadsheet transform' },
  { id: 'json-path', name: 'JSONPath', group: 'JSON and data', icon: I.Path, takesText: true,
    blurb: 'Try a JSONPath on your JSON, and see every match and where it is.', keywords: 'query filter jq search select extract' },
  { id: 'json-schema', name: 'JSON Schema', group: 'JSON and data', icon: I.Rule, takesText: true,
    blurb: 'Check a JSON against its schema, in plain words, or make a schema from an example.', keywords: 'validate validator draft 2020-12 openapi generate' },
  { id: 'json-to-typescript', name: 'JSON to types', group: 'JSON and data', icon: I.Types, takesText: true,
    blurb: 'Turn JSON into TypeScript, Go, Rust or Python types, or a JSON Schema.', keywords: 'typescript interface golang struct serde dataclass quicktype generate code' },
  { id: 'xml-formatter', name: 'XML formatter', group: 'JSON and data', icon: I.Tag, takesText: true,
    blurb: 'Tidy, check or shrink XML, or turn it into JSON.', keywords: 'format pretty print beautify minify validate xml to json rss sitemap soap' },
  { id: 'sql-formatter', name: 'SQL formatter', group: 'Code and text', icon: I.Sql, takesText: true,
    blurb: 'Tidy a query for PostgreSQL, MySQL, SQLite, BigQuery and eight more, or fit it on one line.', keywords: 'format beautify minify query postgres mysql sqlite oracle' },
  { id: 'code-formatter', name: 'Code formatter', group: 'Code and text', icon: I.Format, takesText: true,
    blurb: 'Tidy HTML, CSS, JavaScript, TypeScript and Vue, with Prettier.', keywords: 'prettier beautify html css javascript typescript jsx scss less vue' },
  { id: 'regex-tester', name: 'Regex tester', group: 'Code and text', icon: I.Find, takesText: true,
    blurb: 'Try a regular expression on your text. See every match and group, and replace as you type.', keywords: 'regular expression regexp pattern match replace' },
  { id: 'compare-text', name: 'Compare texts', group: 'Code and text', icon: I.Compare, takesText: true,
    blurb: 'See what changed between two texts, line by line and word by word.', keywords: 'diff difference patch merge changes' },
  { id: 'text-tools', name: 'Text tools', group: 'Code and text', icon: I.Text, takesText: true,
    blurb: 'Change case, sort lines, remove repeats, and count words and characters.', keywords: 'case camel snake kebab uppercase lowercase sort dedupe unique count words characters slug trim lines' },
  { id: 'markdown-table', name: 'Markdown tables', group: 'Code and text', icon: I.Grid, takesText: true,
    blurb: 'Turn spreadsheet cells, CSV or JSON into a Markdown table, and back.', keywords: 'md table csv excel generator github' },
  { id: 'encode-decode', name: 'Encode and decode', group: 'Web', icon: I.Code, takesText: true,
    blurb: 'Base64, URL, HTML, hex and Unicode escapes, in both directions.', keywords: 'base64 url percent html entities hex unicode escape unescape atob btoa' },
  { id: 'url-parser', name: 'Link parts', group: 'Web', icon: I.LinkIcon, takesText: true,
    blurb: 'Take a web address apart, change its query, and put it together again.', keywords: 'url uri parser query string parameters builder host path' },
  { id: 'curl-to-code', name: 'cURL to code', group: 'Web', icon: I.Terminal, takesText: true,
    blurb: 'Turn a cURL command into JavaScript or Python.', keywords: 'curl fetch python requests http convert command' },
  { id: 'http-status', name: 'HTTP status codes', group: 'Web', icon: I.Server,
    blurb: 'What each status code means, and what to do about it.', keywords: '404 500 301 403 429 response error rest api' },
  { id: 'ip-subnet', name: 'IP subnets', group: 'Web', icon: I.Network, takesText: true,
    blurb: 'Work out the range, mask and size of an IPv4 or IPv6 network, and split it.', keywords: 'cidr netmask subnet calculator ipv4 ipv6 vpc network' },
  { id: 'website-to-pdf', name: 'Website to PDF', group: 'Web', icon: I.FileText,
    blurb: 'Save a whole documentation website as one PDF, with bookmarks and working links.', keywords: 'docs documentation sitemap crawl download offline book print site save' },
  { id: 'time-zone-converter', name: 'Time zones', group: 'Time', icon: I.World, takesText: true,
    blurb: 'Turn a time in one city into the time in others. Try “3pm IST to PST”.', keywords: 'timezone convert utc gmt est pst ist cet daylight saving dst' },
  { id: 'world-clock', name: 'World clock', group: 'Time', icon: I.Globe,
    blurb: 'The time now in the cities you care about.', keywords: 'timezone cities current time now' },
  { id: 'meeting-planner', name: 'Meeting planner', group: 'Time', icon: I.People,
    blurb: 'Find an hour when everyone is awake, and copy the times to send.', keywords: 'timezone schedule overlap working hours call team remote' },
  { id: 'date-calculator', name: 'Date calculator', group: 'Time', icon: I.DateMath,
    blurb: 'Days and working days between two dates, or a date from now.', keywords: 'days between add subtract business days workdays week number age deadline' },
  { id: 'unix-timestamp', name: 'Timestamps', group: 'Time', icon: I.Clock,
    blurb: 'Turn Unix timestamps into dates and back, in any time zone.', keywords: 'unix epoch time date convert milliseconds iso 8601 timezone utc' },
  { id: 'cron-expression', name: 'Cron expressions', group: 'Time', icon: I.Calendar,
    blurb: 'Read a cron expression in plain words, and see the next times it runs.', keywords: 'crontab schedule job timer repeat' },
  { id: 'jwt-decoder', name: 'JWT decoder', group: 'Security', icon: I.Key,
    blurb: 'Read what a JSON Web Token says, when it expires, and whether its signature is real.', keywords: 'json web token bearer auth oauth jwk jwks signature verify claims' },
  { id: 'password-generator', name: 'Passwords and secrets', group: 'Security', icon: I.Password,
    blurb: 'Strong passwords, word phrases, API keys and PINs.', keywords: 'passphrase random token api key secret pin strength generator diceware' },
  { id: 'password-hash', name: 'Password hashes', group: 'Security', icon: I.Vault, takesText: true,
    blurb: 'Make and check Argon2id and bcrypt hashes.', keywords: 'argon2 bcrypt salt verify login' },
  { id: 'hash-generator', name: 'Hash generator', group: 'Security', icon: I.Fingerprint, takesText: true,
    blurb: 'MD5, SHA-1, SHA-256, SHA-384 and SHA-512 of a text or file, with an optional key.', keywords: 'checksum digest sha md5 hmac verify file' },
  { id: 'key-generator', name: 'SSH and RSA keys', group: 'Security', icon: I.KeyPair,
    blurb: 'Make Ed25519, ECDSA and RSA key pairs, for SSH or as PEM.', keywords: 'ssh-keygen openssl private public key pair rsa ed25519 pem' },
  { id: 'certificate', name: 'Certificates', group: 'Security', icon: I.Certificate, takesText: true,
    blurb: 'Read a TLS certificate: who it’s for, who gave it, and when it ends.', keywords: 'x509 pem ssl tls crt cer expiry san https decoder' },
  { id: 'uuid-generator', name: 'UUID generator', group: 'Generators', icon: I.Id,
    blurb: 'Make random or time-ordered UUIDs, up to a thousand at once, or look inside one.', keywords: 'guid v4 v7 unique identifier id random' },
  { id: 'qr-code', name: 'QR codes', group: 'Generators', icon: I.Qr, takesText: true,
    blurb: 'QR codes for links, text and Wi-Fi, as PNG or SVG.', keywords: 'qrcode barcode wifi link generator' },
  { id: 'sample-data', name: 'Sample data', group: 'Generators', icon: I.Sample,
    blurb: 'Made-up people as JSON, CSV or SQL, and lorem ipsum.', keywords: 'fake mock data lorem ipsum placeholder dummy faker test generator' },
  { id: 'number-base', name: 'Number bases', group: 'Numbers', icon: I.Numbers, takesText: true,
    blurb: 'Decimal, binary, hex and octal, at any length, and how a computer stores them.', keywords: 'binary hexadecimal octal convert radix base36 twos complement bits' },
  { id: 'data-size', name: 'Data sizes', group: 'Numbers', icon: I.Storage,
    blurb: 'Bytes in every unit, and how long a download takes.', keywords: 'kb mb gb tb kib mib gib bits bytes convert download time bandwidth mbps' },
  { id: 'chmod', name: 'File permissions', group: 'Numbers', icon: I.Permission, takesText: true,
    blurb: 'chmod numbers and letters, both ways.', keywords: 'chmod unix linux rwx 755 644 octal mode' },
  { id: 'colour-converter', name: 'Colours', group: 'Colour and images', icon: I.Theme,
    blurb: 'Convert between HEX, RGB, HSL and OKLCH, check contrast, and make a set of shades.', keywords: 'color hex rgb hsl oklch palette contrast wcag accessibility shades tailwind' },
  { id: 'css-gradient-shadow', name: 'Gradients and shadows', group: 'Colour and images', icon: I.Gradient,
    blurb: 'Make a gradient or a shadow by eye, and copy the CSS.', keywords: 'css background linear radial conic box-shadow generator' },
  { id: 'svg-cleaner', name: 'SVG cleaner', group: 'Colour and images', icon: I.Wand, takesText: true,
    blurb: 'Make an SVG smaller, and use it in CSS.', keywords: 'svgo optimise optimize minify compress icon data uri' },
  { id: 'image-base64', name: 'Image to Base64', group: 'Colour and images', icon: I.Picture, takesText: true,
    blurb: 'Turn a picture into text for HTML and CSS, and back.', keywords: 'data uri base64 png jpg svg inline decode encode' },
  { id: 'favicon-maker', name: 'Favicon maker', group: 'Colour and images', icon: I.Favicon,
    blurb: 'Every website icon from letters, an emoji or a picture, in one zip.', keywords: 'favicon ico apple touch icon manifest pwa app icon generator' },
]

const byId = new Map(TOOLS.map((t) => [t.id, t]))
export const toolById = (id: string): Tool | undefined => byId.get(id)
/** The tools that fit all of these words. */
export const findTools = (words: string[]) => TOOLS.filter((t) => words.every((w) => `${t.name} ${t.keywords} ${t.group}`.toLowerCase().includes(w)))
