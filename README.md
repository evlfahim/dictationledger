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

## Browser extension (later)
The extension is a thin wrapper (content script + popup) that imports `@dictationledger/core` — no UI code lives in core.
