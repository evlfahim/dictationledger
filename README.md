# DictationLedger

Local-first dictation-to-task app: spoken notes become linked todos with full provenance — every task traces back to the exact transcript segment and audio clip it was born from — and exports in one click.

## Why it's better

| | DictationLedger | Dictation apps (e.g. generic voice notes) | ReKπTúL@ | Elion Suite |
|---|---|---|---|---|
| Provenance (task → segment/audio) | ✅ built in | ❌ | partial | ❌ |
| One-click task export (MD/TXT/PDF) | ✅ | ❌ | ❌ | partial |
| Local-first, no accounts | ✅ | varies | ✅ | ❌ |
| Focused single-purpose tool | ✅ | ✅ | ❌ | ❌ |

DictationLedger adds provenance and one-click task export on top of dictation — not just notes-with-tasks.

## Features

- Hold-to-talk dictation with on-device transcription (Web Speech API) and audio recording
- Automatic task extraction (due date, assignee, project) with an editable review step
- Provenance: every task links to its source transcript segment and audio ref
- List / board / calendar views with status, due date, project tags
- One-click export: Markdown, plain text, or PDF with provenance footnotes
- Local-first: IndexedDB + plain-text vault files, no accounts, no servers
- Search across transcripts, tasks, and audio refs
- Keyboard-first: ⌘K command palette, hold-Space dictation

## Install & run

Requires Node 20+.

```bash
npm install
npm run dev      # Vite dev server (app/), http://localhost:5173 (strictPort)
npm run build    # typecheck + production build (app/dist)
```

## Tests

```bash
npm test         # vitest — core/test/ (model, parser, store, export, search, vault, persistence)
```

Tests are pure Node — no browser required.

## Browser extension

The extension is a thin wrapper (content script + popup) over `core/`:

1. Add `extension/` as a third workspace depending on `@dictationledger/core` (`"file:../core"`).
2. Popup: quick-capture input → `extractFromTranscript` → render tasks → persist via `serializeVault`/`parseVault` (e.g. `chrome.storage.local`).
3. Content script: optional quick-capture from any page (selection → transcript segment → same extraction pipeline).

Core owns all logic (parser, model, provenance, export, vault); the extension owns only browser glue (`chrome.storage`, `navigator.mediaDevices`, `SpeechRecognition`).

## Layout

- `core/` — framework-agnostic TypeScript package (`@dictationledger/core`): model, parser, store, search, export, vault, persistence. No DOM dependencies.
- `app/` — Vite + TypeScript PWA UI (`@dictationledger/app`), imports `@dictationledger/core`.

## Keyboard shortcuts

- `Space` (hold) — dictate · `⌘K`/`Ctrl+K` — palette · `E` extract · `S` save · `C` clear · `1/2/3` views · `Esc` close

## Screenshots

No screenshots yet — see `docs/screenshots/`.
