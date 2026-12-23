# Promptuary Dev

Everyday developer tools that run entirely in the browser. Facet: **teal** (dev tools). Domain: **dev.promptuary.in** (GitHub Pages, repo `the-stranded-alien/promptuary-dev`).

Follow the root `promptuary` skill, the Promptuary root `CLAUDE.md`, `brand/BRAND.md` and `docs/ENGINEERING.md`. Use the promptuary-* skills.

## The promise

**What people paste is never saved and never sent.** It lives in `src/lib/drafts.ts`, in memory only. Never put it in `localStorage`, the URL, history or a log. The production build has a content security policy (`vite.config.ts`) that allows this site only: no inline scripts (so the theme script is `public/theme.js`) and no `data:` fonts (`assetsInlineLimit: 0`). `family.spec.ts` and `tools.spec.ts` check all of this.

## Commands

- `npm run dev`; `npm run build`; `npm run preview` (:4350); `npm run check` (lint, types, unit tests)
- `npm run test:browser`: Playwright in real Chrome on the production build (:4387). Build first.

## Architecture

- **Engines (pure, tested in Node):** `src/lib/{json,convert,compare,encode,hash,md5,jwt,uuid,time,cron,colour,regex,detect}.ts`. They throw `Problem` (`problem.ts`) with a message for people and, where it helps, a place in the text; pages call them through `attempt()`.
- **JSON** has its own reader: `JSON.parse` changes long numbers, reorders number-like names and hides repeated ones. Don't replace it.
- **Regex** runs in `regex.worker.ts`; the page ends the worker after two seconds.
- **Tools:** `src/lib/tools.ts` lists them; a page is `src/pages/tools/<id>.tsx`. Other addresses are in `src/lib/aliases.json`. `scripts/spa-fallback.mjs` reads `tools.ts` as text to write each tool's page, so keep each entry's shape.
- **Page parts:** `src/components/kit.tsx` (`ToolPage`, `TextPane`, `ResultPane`, `ValueRow`, `openWith`).
- **Settings people choose:** `useSaved(key, fallback)` from `src/lib/store.ts` (prefix `dev-`). **Add every new key to `SAVED` in `src/lib/backup.ts`**; a test checks it. Key names never change.
- **Icons:** `@/icons` only. **Logo:** copied from `../brand/logos`; never edit it here.

To add a tool: an engine with tests, an entry in `tools.ts`, a page, a line in `detect.ts` if it can be recognised, Help, and a browser test.

## Releases

Bump `package.json` and `APP_VERSION` / `RELEASES` in `src/version.ts` (≤ 4 notes; tested to match) and add to `CHANGELOG.md`. A push to `main` deploys.
