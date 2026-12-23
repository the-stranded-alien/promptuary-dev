export const APP_VERSION = '0.2.2'

export const RELEASES: { version: string; date: string; notes: string[] }[] = [
  {
    version: '0.2.2',
    date: '2026-12-23',
    notes: ['Website to PDF: very large websites now work. More than 500 pages become several PDFs, numbered -1, -2 and so on. Download the program again to get this.'],
  },
  {
    version: '0.2.1',
    date: '2026-12-23',
    notes: ['Links to Dev now show a proper picture when you share them.'],
  },
  {
    version: '0.2',
    date: '2026-12-23',
    notes: [
      'JSON graph: see JSON, YAML, XML or CSV as a graph you can open, search and edit, even when it’s very large. Also compare two versions, draw SQL tables, and draw Mermaid diagrams.',
      'Time zones, a world clock, a meeting planner and a date calculator, with your own list of cities.',
      'Over twenty more tools, from SQL, XML and code formatting to QR codes, passwords, keys, certificates and favicons. All in clearer groups, with a filter.',
      'Website to PDF: save a whole documentation website as one PDF, with bookmarks and working links.',
    ],
  },
  {
    version: '0.1',
    date: '2026-12-23',
    notes: [
      'Eleven tools for developers: format and convert JSON, YAML and CSV, compare texts, read tokens, test patterns, encode, hash, UUIDs, timestamps, cron and colours.',
      'Paste anything on the home page, and Dev suggests the right tool for it.',
      'Pass a result straight to another tool.',
      'What you paste stays in the tab’s memory. It is never saved and never sent, and every tool works offline.',
    ],
  },
]
