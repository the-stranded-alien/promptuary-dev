# Promptuary Dev

Everyday developer tools that run on your device: <https://dev.promptuary.in>

45 tools in nine groups: diagrams (JSON graph, compare, schemas, Mermaid), JSON and data, code and text, web, time, security, generators, numbers, colour and images. Nothing you paste is uploaded or saved.

**Website to PDF** is a small program of its own, `public/website-to-pdf.mjs`: it turns a whole documentation website into one PDF with the Chrome on your computer. More than 500 pages become several PDFs, numbered -1, -2 and so on. `node website-to-pdf.mjs --help` lists its options.

```bash
npm install
npm run dev            # development
npm run check          # lint, types, unit tests
npm run build          # production build in dist/
npm run preview        # serve it on :4350
npm run test:browser   # Chrome, against the production build
```

A push to `main` tests, builds and deploys to GitHub Pages. Part of [Promptuary](https://promptuary.in).
