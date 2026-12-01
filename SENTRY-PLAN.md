# DictationLedger

> A local-first dictation-to-task app that turns spoken notes into linked todos with full provenance — every task traces back to the exact audio/transcript moment it came from — and exports in one click.

Task: DictationLedger: local-first dictation-to-task app that turns spoken notes into linked todos with provenance; better than dictation apps by attaching context and one-click export, later a browser extension #productivity #web _(idea from Jarvis)_

## Why it is better than what exists
- <notes>: adds provenance and one-click task export, not just notes-with-tasks
- ReKπTúL@: generalizes meeting minutes into a personal dictation-to-task flow with source-linked todos
- Elion Suite: focused single-purpose tool instead of a heavy suite, with a clean plugin-able core

## Features
- Hold-to-talk dictation with on-device transcription (Web Speech API, optional local Whisper)
- Automatic task extraction from transcripts (due date, assignee, project) with editable review step
- Provenance: every task links back to the transcript segment and audio clip it was born from
- Task board/list/calendar views with status, due date, and project tags
- One-click export: Markdown, plain text, or PDF of today's tasks with provenance footnotes
- Local-first: IndexedDB + plain-text vault files, no accounts, no servers
- Browser extension (later): quick capture from any page, tasks land in the same ledger
- Search across transcripts, tasks, and audio
- Keyboard-first: ⌘K command palette, hotkey dictation

## Stack
TypeScript + Vite PWA (plain web, no heavy framework), IndexedDB for state, Web Speech API + optional transformers.js Whisper for on-device transcription, plain-text vault files as source of truth

## Becoming a plugin
Core logic lives in a framework-agnostic TypeScript package (core/: parser, task model, provenance, export) with no DOM/browser dependencies; the PWA and the future browser extension both import it, so the extension is a thin wrapper (content script + popup) over the same core

## Steps
- [x] 1. Scaffold Vite + TypeScript project with core/ (pure logic) and app/ (PWA UI) packages and a vitest test runner
- [x] 2. Define the data model in core/: Transcript, Segment, Task (id, title, due, assignee, project, status, provenance {transcriptId, segmentId, audioRef}) with unit tests
- [x] 3. Implement transcript parser/task extractor in core/ (regex + optional local NLP) with tests for due-date and assignee extraction
- [x] 4. Build the dictation UI: hold-to-talk button, live transcript view, segment timestamps, and audio recording
- [x] 5. Wire task extraction into the UI: review/edit extracted tasks before saving, each linked to its source segment
- [x] 6. Add task views (list, board, calendar) and ⌘K command palette over the same store
- [x] 7. Implement one-click export (Markdown/text/PDF) with provenance footnotes and tests
- [x] 8. Add local persistence: IndexedDB store + plain-text vault export/import, with a round-trip test
- [x] 9. Add search across transcripts, tasks, and audio
- [x] 10. Add keyboard shortcuts and hotkey dictation; polish empty states and offline behavior
- [x] 11. Write the README: how to run the app, how to run tests, and how to turn the core into a browser extension (thin wrapper importing core/)
- [x] 12. Fix the startup race: defer persist() until loadVault() resolves (or guard the initial subscribe emission) so the empty state can't overwrite IndexedDB
- [ ] 13. Fix exportText to strip/handle _italic_ markers (and any other markdown emphasis) in the meta line
- [ ] 14. Improve the extractor: keep the verb/subject after assignee mentions (e.g. 'review it') and strip leading 'I need to' markers from titles
- [ ] 15. Document/fix filterTasks semantics so undated tasks are kept (or explicitly excluded) when dueBefore/dueAfter are set, and set strictPort or fix the README dev-server URL
