# DictationLedger

Local-first dictation-to-task app: spoken notes become linked todos with full provenance — every task traces back to the exact transcript segment and audio clip it was born from — and exports in one click. No accounts, no servers.

## Layout

- `core/` — framework-agnostic TypeScript package (`@dictationledger/core`): data model, transcript parser/task extractor, provenance, task store, search, export, vault persistence. **No DOM/browser dependencies** — it runs in the PWA, the future browser extension, and Node.
- `app/` — Vite + TypeScript PWA UI (`@dictationledger/app`), imports `@dictationledger/core`.

## Develop

```bash
npm install
npm run dev      # Vite dev server (app/), http://localhost:5173 (strictPort — fails rather than silently picking another port)
npm test         # vitest (core/) — unit tests for model, parser, store, export, search, vault, persistence
npm run build    # typecheck (tsc --noEmit) + production build (app/dist)
```

Requires Node 20+. The app is an installable PWA (service worker + manifest in `app/public/`).

## Features

- **Hold-to-talk dictation** with on-device transcription (Web Speech API) and audio recording; live transcript view with segment timestamps.
- **Automatic task extraction** from transcripts (due date, assignee, project) with an editable review step before saving.
- **Provenance**: every task links back to its source transcript segment and audio ref.
- **Task views**: list / board / calendar, with status, due date, project tags, and search.
- **One-click export**: Markdown, plain text, or PDF (print-to-PDF) of tasks with provenance footnotes.
- **Local-first**: IndexedDB + plain-text vault files; no accounts, no servers.
- **Search** across transcripts, tasks, and audio refs.
- **Keyboard-first**: ⌘K command palette, hold-Space dictation, hotkeys.

## Task views & command palette

Searching the ledger also searches transcripts (title, segment text, audio ref) and audio references, shown in a results block above the task list. Saved tasks land in the ledger (list / board / calendar views) with search, project and status filters. Click a status dot to cycle todo → in_progress → done → cancelled. ⌘K (or the ⌘K button) opens the command palette to switch views or run actions.

## Export

One-click export from the ledger header: **MD** (Markdown download), **TXT** (plain text), **PDF** (print-to-PDF via a styled HTML window). Exports include provenance footnotes (transcript id, segment id, audio ref) for each task. Also available via the ⌘K palette ("Export: Markdown/Plain text/PDF").

## Persistence

Tasks and transcripts persist in IndexedDB (`dictationledger` database) and can be exported/imported as a plain-text vault (`# DictationLedger vault v1` header, one `transcript <id> <json>` / `task <id> <json>` line per record). Use the **Export vault** / **Import vault** buttons in the footer. The vault format round-trips through `core/src/vault.ts` (`serializeVault` / `parseVault` / `vaultRoundTrip`).

## Keyboard shortcuts & offline

- `Space` (hold) — dictate (ignored while typing in inputs)
- `⌘K` / `Ctrl+K` — command palette
- `E` — extract tasks, `S` — save reviewed tasks, `C` — clear dictation
- `1` / `2` / `3` — list / board / calendar views
- `Esc` — close palette; arrow keys + Enter navigate it

The app is an installable PWA: a service worker (`app/public/sw.js`) caches the app shell for offline use, and a manifest (`app/public/manifest.webmanifest`) provides install metadata. When the network drops, an "Offline — local mode" badge appears in the top bar; all features (IndexedDB persistence, vault export/import, export, search) work offline.

## Browser extension (thin wrapper over core/)

The extension is a thin wrapper — a content script + popup — that imports `@dictationledger/core`. No UI code lives in core, so the extension adds only browser-specific glue:

1. **Manifest** (`manifest.json`, MV3):
   ```json
   {
     "manifest_version": 3,
     "name": "DictationLedger",
     "version": "0.1.0",
     "action": { "default_title": "DictationLedger", "default_popup": "popup.html" },
     "permissions": ["storage", "tabs"]
   }
   ```
2. **Popup** (`popup.html` + `popup.ts`): a quick-capture input that calls the core parser and stores results via the core store / vault format.
   ```ts
   import { extractFromTranscript, TaskStore, serializeVault, parseVault } from '@dictationledger/core';

   const extracted = extractFromTranscript(transcript, { now: new Date() }); // [{ task, segmentId }]
   // render tasks in the popup; persist with chrome.storage.local using serializeVault/parseVault
   ```
3. **Content script** (`content.ts`): optional quick-capture from any page — e.g. a floating button that grabs the selection, creates a transcript segment, and runs the same extraction pipeline.
4. **Shared core**: the extension imports the same `core/` package the PWA uses, so extraction, provenance, export, and vault formats stay identical. The extension is a thin wrapper: it owns the UI and browser APIs (`chrome.storage`, `navigator.mediaDevices`, `SpeechRecognition`), while core owns all logic.

To build the extension, add it as a third workspace (`extension/`) with a `package.json` depending on `@dictationledger/core` (`"file:../core"`), bundle with Vite or esbuild, and load the unpacked extension in `chrome://extensions`.

## Core API (quick reference)

- `model.ts` — `Transcript`, `Segment`, `Task`, `Provenance`, `TASK_STATUSES`, `createTask`, `createTranscript`, `updateTask`, `isTask`, `ModelError`
- `parser.ts` — `extractFromTranscript`, `extractFromSegment`, `extractFromSentence`, `parseDueDate`, `parseAssignee`, `parseProject`, `NlpProvider` (optional local NLP injection)
- `store.ts` — `TaskStore` (in-memory task collection with query helpers)
- `export.ts` — `filterTasks`, `exportMarkdown`, `exportText`, `exportHtml` (provenance footnotes). `filterTasks` keeps undated tasks when `dueBefore`/`dueAfter` are set, unless `excludeUndated: true` is passed.
- `search.ts` — `searchAll` (tasks + transcripts + audio refs)
- `vault.ts` — `serializeVault`, `parseVault`, `VaultError` (plain-text vault format)
- `persistence.ts` — `VaultStore` interface, `MemoryVaultStore`, `vaultRoundTrip`

## Testing

`npm test` runs the vitest suite in `core/test/` (model, parser, store, export, search, vault, persistence, smoke). Tests are pure and run in Node — no browser required.
