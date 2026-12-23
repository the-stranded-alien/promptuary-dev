# Changelog

## 0.2.2 — 2026-12-23

- **Website to PDF:** a website of more than 500 pages becomes several PDFs, `name-1.pdf`, `name-2.pdf` and so on, because Chrome can't print a very large document (`--per-file` changes the number). If Chrome still fails on a file, the program tries two smaller ones, and files already saved are kept.
- It stops with a hint when an option is mistyped, such as `-- list`, and no longer starts a full run.
- Section names in the contents are no longer cut off when `--under` takes pages outside the address.

## 0.2.1 — 2026-12-23

- A share picture: links to Dev now show its logo and address.

## 0.2 — 2026-12-23

34 new tools, in nine clearer groups.

- **Diagrams:** JSON graph (also YAML, XML, CSV and JSON Lines; files up to 200 MB; search, edit, fold, PNG and SVG), compare two versions as a graph, schema diagrams from SQL, JSON Schema and OpenAPI, and Mermaid.
- **JSON and data:** JSONPath, JSON Schema, JSON to TypeScript, Go, Rust and Python, XML formatter.
- **Code and text:** SQL and code formatters, text tools, Markdown tables.
- **Web:** link parts, cURL to code, HTTP status codes, IP subnets, and Website to PDF: a small program that saves a whole documentation website as one PDF.
- **Time:** time zones ("3pm IST to PST" works), world clock, meeting planner, date calculator. They share one list of cities.
- **Security:** passwords and secrets, Argon2id and bcrypt hashes, SSH and RSA keys, certificates.
- **Generators and numbers:** QR codes, sample data, number bases, data sizes, file permissions.
- **Colour and images:** CSS gradients and shadows, SVG cleaner, image to Base64, favicon maker.
- The home page recognises much more, and has a filter. Groups in the sidebar fold.

## 0.1 — 2026-12-23

The first version: everyday developer tools that run entirely in the browser.

- **Data:** JSON formatter (long numbers stay exact, mistakes come with a line), JSON, YAML and CSV converter.
- **Text:** compare texts, regex tester (a pattern that never ends is stopped after two seconds), encode and decode.
- **Security and IDs:** JWT decoder with signature check, hash generator with files and HMAC, UUID generator.
- **Time and colour:** timestamps, cron expressions, colours with contrast and shades.
- Paste anything on the home page to get a suggested tool. Pass a result to another tool with "Use in…".
- What's pasted is kept in the tab's memory only. A content security policy stops the page from contacting any other site.
- Favourites, command palette, themes, high contrast, backup and restore of settings, offline and install.
