/** Mermaid text to a picture, in the app's colours. The library loads only on this page. */
import { Problem } from './problem'

export const EXAMPLES: { id: string; name: string; text: string }[] = [
  { id: 'flow', name: 'Flowchart', text: `flowchart LR
  cart([Cart]) --> pay{Payment accepted?}
  pay -- Yes --> pack[Pack the order]
  pay -- No --> retry[Ask for another card]
  retry --> pay
  pack --> ship[(Shipping queue)]
  ship --> done([Delivered])
` },
  { id: 'sequence', name: 'Sequence', text: `sequenceDiagram
  actor U as User
  participant A as App
  participant S as Auth server
  U->>A: Sign in
  A->>S: Code and verifier
  S-->>A: Access token
  Note over A,S: The token lasts one hour
  A-->>U: Welcome back
` },
  { id: 'er', name: 'Tables', text: `erDiagram
  CUSTOMER ||--o{ ORDER : places
  ORDER ||--|{ LINE : contains
  PRODUCT ||--o{ LINE : "is in"
  CUSTOMER { uuid id PK
    string email }
  ORDER { bigint id PK
    uuid customer_id FK }
` },
  { id: 'state', name: 'States', text: `stateDiagram-v2
  [*] --> Draft
  Draft --> Review: submit
  Review --> Draft: changes wanted
  Review --> Published: approve
  Published --> [*]
` },
  { id: 'class', name: 'Classes', text: `classDiagram
  Shape <|-- Circle
  Shape <|-- Square
  class Shape { +String colour
    +area() number }
  class Circle { +number radius }
  class Square { +number side }
` },
  { id: 'gantt', name: 'Timeline', text: `gantt
  title Release 2.0
  dateFormat YYYY-MM-DD
  section Build
  Design     :a, 2027-01-04, 7d
  Develop    :b, after a, 14d
  section Ship
  Test       :c, after b, 7d
  Release    :milestone, after c, 0d
` },
]

type Size = { svg: string; w: number; h: number }
let queue: Promise<unknown> = Promise.resolve()
export function drawMermaid(id: string, text: string, look: { dark: boolean; strong: boolean }): Promise<Size> {
  // One at a time: the library keeps its settings in one place
  const next = queue.then(() => draw(id, text, look))
  queue = next.catch(() => {})
  return next
}
const hex = (v: string) => { const m = /^color\(srgb ([\d.e+-]+) ([\d.e+-]+) ([\d.e+-]+)(?: \/ ([\d.]+))?\)$/.exec(v); return m ? `#${[m[1], m[2], m[3], ...(m[4] ? [m[4]] : [])].map((n) => Math.round(Math.min(1, Math.max(0, Number(n))) * 255).toString(16).padStart(2, '0')).join('')}` : v }
/** Colours and fonts come as variables on the picture, some worked out from others. Written out as plain values, they also work in programs other than browsers. */
function writeOut(root: SVGSVGElement) {
  const place = document.createElement('div')
  place.style.cssText = 'position:fixed;left:-99999px;top:0;visibility:hidden'
  place.append(root); document.body.append(place)
  try {
    const all = [root, ...root.querySelectorAll<SVGElement>('*')], jobs: (() => void)[] = []
    for (const el of all) {
      const now = getComputedStyle(el)
      for (const { name, value } of el.attributes) if (name !== 'style' && value.includes('var(')) { const v = hex(now.getPropertyValue(name)); jobs.push(() => el.setAttribute(name, v)) }
      if (el !== root) for (const name of [...el.style]) if (el.style.getPropertyValue(name).includes('var(')) { const v = hex(now.getPropertyValue(name)); jobs.push(() => el.style.setProperty(name, v)) }
    }
    jobs.forEach((j) => j())
    if (![...root.querySelectorAll('style')].some((s) => s.textContent?.includes('var('))) root.removeAttribute('style')
  } finally { place.remove() }
}
async function draw(id: string, text: string, { dark, strong }: { dark: boolean; strong: boolean }): Promise<Size> {
  const { default: mermaid } = await import('mermaid')
  const ink = dark ? '#F3F1FF' : '#13111F', surface = dark ? '#16142A' : '#FFFFFF', line = strong ? ink : dark ? '#8F88C4' : '#7A74A0'
  const c = (d: string, l: string) => (strong ? surface : dark ? d : l)
  mermaid.initialize({
    startOnLoad: false, securityLevel: 'strict', theme: 'base', fontFamily: '"Inter Variable", Inter, system-ui, sans-serif', flowchart: { curve: 'basis', padding: 14 }, suppressErrorRendering: true,
    themeVariables: {
      darkMode: dark, background: surface, fontSize: '14px', textColor: ink, lineColor: line, primaryColor: c('#15342F', '#E3F5F0'), primaryBorderColor: strong ? ink : '#21A98D', primaryTextColor: ink, secondaryColor: c('#2A2050', '#EEE8FE'), secondaryBorderColor: strong ? ink : '#8B63FB', secondaryTextColor: ink,
      tertiaryColor: c('#3A2A12', '#FFF4DC'), tertiaryBorderColor: strong ? ink : '#E0A000', tertiaryTextColor: ink, noteBkgColor: c('#3A2A12', '#FFF4DC'), noteBorderColor: '#E0A000', noteTextColor: ink, edgeLabelBackground: surface, actorBkg: c('#15342F', '#E3F5F0'), actorBorder: '#21A98D', actorTextColor: ink, signalColor: line, signalTextColor: ink, labelBoxBkgColor: surface,
      taskBkgColor: c('#1D5B4E', '#BFE8DD'), taskTextColor: ink, taskTextDarkColor: ink, taskTextOutsideColor: ink, taskBorderColor: '#21A98D', sectionBkgColor: c('#1E1B36', '#F4F3FA'), altSectionBkgColor: surface, sectionBkgColor2: c('#1E1B36', '#F4F3FA'), gridColor: line, titleColor: ink,
    },
  })
  try {
    const { svg } = await mermaid.render(id, text), root = new DOMParser().parseFromString(svg, 'text/html').querySelector('svg')
    if (!root) throw new Error('empty')
    const [, , w, h] = (root.getAttribute('viewBox') ?? '0 0 800 600').split(/[ ,]+/).map(Number)
    writeOut(root)
    root.setAttribute('width', String(Math.ceil(w))); root.setAttribute('height', String(Math.ceil(h)))
    return { svg: new XMLSerializer().serializeToString(root), w, h }
  } catch (e) {
    document.getElementById(`d${id}`)?.remove()
    const m = (e as Error).message ?? '', line = /line (\d+)/i.exec(m), at = line ? text.split('\n').slice(0, Number(line[1]) - 1).join('\n').length + (Number(line[1]) > 1 ? 1 : 0) : undefined
    throw /No diagram type|UnknownDiagram/i.test(m) ? new Problem('Start with the kind of diagram, such as “flowchart LR” or “sequenceDiagram”.', text, 0) : new Problem(line ? 'This line can’t be read.' : 'This diagram can’t be drawn. Check its last lines.', text, at)
  }
}
export async function svgToPng({ svg, w, h }: Size): Promise<Blob> {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const k = Math.min(2, 12000 / w, 12000 / h), c = Object.assign(document.createElement('canvas'), { width: Math.ceil(w * k), height: Math.ceil(h * k) })
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
    return await new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('png'))), 'image/png'))
  } finally { URL.revokeObjectURL(url) }
}
