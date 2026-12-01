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
Saved tasks land in the ledger (list / board / calendar views) with search, project and status filters. Click a status dot to cycle todo → in_progress → done → cancelled. ⌘K (or the ⌘K button) opens the command palette to switch views or run actions.

## Export
One-click export from the ledger header: **MD** (Markdown download), **TXT** (plain text), **PDF** (print-to-PDF via a styled HTML window). Exports include provenance footnotes (transcript id, segment id, audio ref) for each task. Also available via the ⌘K palette ("Export: Markdown/Plain text/PDF").

## Browser extension (later)
The extension is a thin wrapper (content script + popup) that imports `@dictationledger/core` — no UI code lives in core.
