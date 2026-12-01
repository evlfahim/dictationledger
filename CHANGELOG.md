# Changelog

## 0.1.0

- Hold-to-talk dictation with on-device transcription (Web Speech API) and audio recording
- Automatic task extraction (due date, assignee, project) with editable review step
- Provenance: every task links to its source transcript segment and audio ref
- List / board / calendar views with status, due date, project tags
- One-click export: Markdown, plain text, PDF (print-to-PDF) with provenance footnotes
- Local-first persistence: IndexedDB + plain-text vault export/import (round-trip tested)
- Search across transcripts, tasks, and audio refs
- ⌘K command palette, hold-Space dictation, keyboard shortcuts
- Installable PWA with offline service worker
- Core/app split: framework-agnostic `core/` package ready for a browser extension
