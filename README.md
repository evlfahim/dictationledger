# DictationLedger

Local-first dictation-to-task app: spoken notes become linked todos with full provenance.

## Layout
- `core/` — framework-agnostic TypeScript package (parser, task model, provenance, export). No DOM/browser deps.
- `app/` — Vite + TypeScript PWA UI, imports `@dictationledger/core`.

## Develop
```
npm install
npm run dev      # Vite dev server (app/)
npm test         # vitest (core/)
npm run build    # typecheck + production build
```

## Task views & command palette
Searching the ledger also searches transcripts (title, segment text, audio ref) and audio references, shown in a results block above the task list. Saved tasks land in the ledger (list / board / calendar views) with search, project and status filters. Click a status dot to cycle todo → in_progress → done → cancelled. ⌘K (or the ⌘K button) opens the command palette to switch views or run actions.

## Export
One-click export from the ledger header: **MD** (Markdown download), **TXT** (plain text), **PDF** (print-to-PDF via a styled HTML window). Exports include provenance footnotes (transcript id, segment id, audio ref) for each task. Also available via the ⌘K palette ("Export: Markdown/Plain text/PDF").

## Browser extension (later)
The extension is a thin wrapper (content script + popup) that imports `@dictationledger/core` — no UI code lives in core.

## Persistence
Tasks and transcripts persist in IndexedDB (`dictationledger` database) and can be exported/imported as a plain-text vault (`# DictationLedger vault v1` header, one `transcript <id> <json>` / `task <id> <json>` line per record). Use the **Export vault** / **Import vault** buttons in the footer. The vault format round-trips through `core/src/vault.ts` (`serializeVault` / `parseVault` / `vaultRoundTrip`).

## Keyboard shortcuts & offline
- `Space` (hold) — dictate (ignored while typing in inputs)
- `⌘K` / `Ctrl+K` — command palette
- `E` — extract tasks, `S` — save reviewed tasks, `C` — clear dictation
- `1` / `2` / `3` — list / board / calendar views
- `Esc` — close palette; arrow keys + Enter navigate it

The app is an installable PWA: a service worker (`app/public/sw.js`) caches the app shell for offline use, and a manifest (`app/public/manifest.webmanifest`) provides install metadata. When the network drops, an "Offline — local mode" badge appears in the top bar; all features (IndexedDB persistence, vault export/import, export, search) work offline.
