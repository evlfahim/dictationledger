import { CORE_VERSION, searchAll, type Segment, type Task, type TaskStatus, type TaskView } from '@dictationledger/core';
import { DictationController, formatMs, type DictationState } from './dictation';
import { ReviewController, type ReviewState } from './review';
import { LedgerController, type LedgerState } from './ledger';
import { PaletteController, type PaletteState } from './palette';
import { exportMarkdownFile, exportTextFile, exportPdf } from './export';
import { loadVault, saveVault, downloadVault, parseVaultText } from './vault';
import type { Transcript } from '@dictationledger/core';
import './style.css';

const app = document.querySelector<HTMLDivElement>('#app');
if (!app) throw new Error('#app not found');

const controller = new DictationController();
const review = new ReviewController();
const ledger = new LedgerController();
const palette = new PaletteController();

let transcripts: Transcript[] = [];
let vaultLoaded = false;
let online = navigator.onLine;
window.addEventListener('online', () => { online = true; renderAll(); });
window.addEventListener('offline', () => { online = false; renderAll(); });

async function persist(): Promise<void> {
  await saveVault({ transcripts, tasks: ledger.allTasks() });
}

function importVaultFile(file: File): void {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = parseVaultText(String(reader.result ?? ''));
      transcripts = data.transcripts;
      ledger.replaceAll(data.tasks);
      persist();
    } catch (err) {
      alert(`Vault import failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  };
  reader.readAsText(file);
}

function dictationSegmentsToCore(state: DictationState, transcriptId: string): Segment[] {
  return state.segments.map((s) => ({
    id: s.id, transcriptId, startMs: s.startMs, endMs: s.endMs, text: s.text, confidence: s.confidence,
  }));
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}
function escapeAttr(s: string): string { return escapeHtml(s); }

function taskTags(t: Task): string {
  return `${t.due ? `<span class="tag">${escapeHtml(t.due.slice(0, 10))}</span>` : ''}
    ${t.assignee ? `<span class="tag">@${escapeHtml(t.assignee)}</span>` : ''}
    ${t.project ? `<span class="tag">#${escapeHtml(t.project)}</span>` : ''}`;
}

function taskCard(t: Task): string {
  return `<li class="task-card" data-id="${t.id}">
    <button class="status-dot status-${t.status}" data-id="${t.id}" title="Cycle status (${t.status})"></button>
    <div class="task-body">
      <span class="task-title">${escapeHtml(t.title)}</span>
      <span class="task-tags">${taskTags(t)}</span>
    </div>
    <button class="task-del" data-id="${t.id}" title="Delete">✕</button>
  </li>`;
}

function searchBlock(query: string): string {
  const q = query.trim();
  if (!q) return '';
  const r = searchAll(q, { transcripts, tasks: ledger.allTasks() });
  const trRows = r.transcripts.slice(0, 5).map((t) => `
    <li class="search-hit"><span class="search-kind">transcript</span> <strong>${escapeHtml(t.title)}</strong>
      ${t.audioRef ? `<span class="muted">· ${escapeHtml(t.audioRef)}</span>` : ''}
      <span class="muted">· ${t.segments.length} segment${t.segments.length === 1 ? '' : 's'}</span></li>`).join('');
  const audioRows = r.audioRefs.slice(0, 5).map((a) => `<li class="search-hit"><span class="search-kind">audio</span> ${escapeHtml(a)}</li>`).join('');
  const total = r.tasks.length + r.transcripts.length + r.audioRefs.length;
  return `<div class="search-results">
    <h3>Search results (${total})</h3>
    ${trRows || audioRows ? `<ul class="search-list">${trRows}${audioRows}</ul>` : '<p class="empty">No transcript or audio matches.</p>'}
  </div>`;
}

function ledgerView(st: LedgerState): string {
  if (st.view === 'board') {
    const byStatus = ledger.byStatus();
    const cols = (['todo', 'in_progress', 'done', 'cancelled'] as TaskStatus[]).map((s) => {
      const items = byStatus.get(s) ?? [];
      return `<div class="board-col"><h3>${s.replace('_', ' ')} <span class="count">${items.length}</span></h3>
        <ul class="board-list">${items.map(taskCard).join('') || '<li class="empty-col">—</li>'}</ul></div>`;
    }).join('');
    return `<div class="board">${cols}</div>`;
  }
  if (st.view === 'calendar') {
    const byDay = ledger.byDay();
    if (byDay.size === 0) return `<p class="empty">No tasks match.</p>`;
    return [...byDay.entries()].map(([day, tasks]) => `
      <div class="cal-day"><h3>${escapeHtml(day)}</h3><ul class="task-list">${tasks.map(taskCard).join('')}</ul></div>`).join('');
  }
  if (st.tasks.length === 0) return `<p class="empty">No tasks yet — dictate, extract, and save to build your ledger.</p>`;
  return `<ul class="task-list">${st.tasks.map(taskCard).join('')}</ul>`;
}

function render(state: DictationState, rev: ReviewState, led: LedgerState, pal: PaletteState) {
  const segments = state.segments.map((s) => `
    <li class="segment">
      <span class="ts">${formatMs(s.startMs)}–${formatMs(s.endMs)}</span>
      <span class="seg-text">${escapeHtml(s.text)}</span>
      ${s.confidence != null ? `<span class="conf">${Math.round(s.confidence * 100)}%</span>` : ''}
    </li>`).join('');

  const reviewItems = rev.items.map((i) => `
    <li class="review-item" data-id="${i.id}">
      <div class="review-head">
        <input class="r-title" type="text" value="${escapeAttr(i.title)}" aria-label="Task title" />
        <button class="r-del" data-id="${i.id}" title="Discard">✕</button>
      </div>
      <div class="review-meta">
        <label>Due <input class="r-due" type="date" value="${i.due ?? ''}" data-id="${i.id}" /></label>
        <label>Assignee <input class="r-assignee" type="text" value="${escapeAttr(i.assignee ?? '')}" placeholder="—" data-id="${i.id}" /></label>
        <label>Project <input class="r-project" type="text" value="${escapeAttr(i.project ?? '')}" placeholder="—" data-id="${i.id}" /></label>
      </div>
      <div class="review-src">from <span class="ts">${escapeHtml(i.segmentText)}</span> · ${Math.round(i.confidence * 100)}%</div>
    </li>`).join('');

  const viewTabs = (['list', 'board', 'calendar'] as TaskView[]).map((v) =>
    `<button class="view-tab ${led.view === v ? 'active' : ''}" data-view="${v}">${v}</button>`).join('');

  const projectOpts = led.projects.map((p) => `<option value="${escapeAttr(p)}" ${led.projectFilter === p ? 'selected' : ''}>${escapeHtml(p)}</option>`).join('');
  const statusOpts = (['all', 'todo', 'in_progress', 'done', 'cancelled'] as const).map((s) =>
    `<option value="${s}" ${led.statusFilter === s ? 'selected' : ''}>${s}</option>`).join('');

  const paletteHtml = pal.open ? `
    <div class="palette-backdrop" id="palette-backdrop">
      <div class="palette" role="dialog" aria-label="Command palette">
        <input id="palette-input" class="palette-input" type="text" placeholder="Type a command…" value="${escapeAttr(pal.query)}" autocomplete="off" />
        <ul class="palette-list">
          ${pal.commands.map((c, i) => `<li class="palette-item ${i === pal.selectedIndex ? 'selected' : ''}" data-index="${i}">
            <span>${escapeHtml(c.label)}</span>${c.hint ? `<span class="palette-hint">${escapeHtml(c.hint)}</span>` : ''}</li>`).join('') || '<li class="empty">No commands</li>'}
        </ul>
      </div>
    </div>` : '';

  app!.innerHTML = `
    <main class="shell">
      <header class="topbar">
        <h1>DictationLedger</h1>
        <span class="muted">core v${CORE_VERSION}</span>
        ${!online ? '<span class="offline-badge" role="status">Offline — local mode</span>' : ''}
        <button id="palette-btn" class="ghost" title="Command palette (⌘K)">⌘K</button>
      </header>

      <section class="dictate">
        <button id="talk" class="talk ${state.recording ? 'recording' : ''}" aria-pressed="${state.recording}">
          <span class="mic">${state.recording ? '■' : '●'}</span>
          ${state.recording ? 'Release / tap to stop' : 'Hold to talk'}
        </button>
        <p class="hint">Hold the button (or press and hold <kbd>Space</kbd>) to dictate · <kbd>⌘K</kbd> palette · <kbd>E</kbd> extract · <kbd>S</kbd> save · <kbd>C</kbd> clear</p>
        ${state.error ? `<p class="error" role="alert">${escapeHtml(state.error)}</p>` : ''}
        ${!state.supported ? `<p class="error">Speech recognition unsupported — audio recording still works.</p>` : ''}
      </section>

      <section class="transcript">
        <h2>Live transcript</h2>
        ${state.liveText ? `<p class="live">${escapeHtml(state.liveText)}<span class="caret">▍</span></p>` : ''}
        ${state.segments.length === 0 && !state.liveText
          ? `<p class="empty">No speech yet. Hold the button and start talking.</p>`
          : `<ul class="segments">${segments}</ul>`}
      </section>

      ${state.audioUrl ? `
        <section class="audio">
          <h2>Recording</h2>
          <audio controls src="${state.audioUrl}"></audio>
        </section>` : ''}

      <section class="review">
        <div class="review-head-row">
          <h2>Review tasks</h2>
          <button id="extract" class="primary" ${state.segments.length === 0 ? 'disabled' : ''}>Extract tasks</button>
        </div>
        ${rev.items.length === 0 && rev.saved.length === 0
          ? `<p class="empty">Dictate, then extract tasks to review and edit before saving.</p>`
          : `<ul class="review-list">${reviewItems}</ul>
             ${rev.items.length > 0 ? `<button id="save" class="primary">Save ${rev.items.length} task${rev.items.length === 1 ? '' : 's'}</button>` : ''}`}
      </section>

      <section class="ledger">
        <div class="ledger-head">
          <h2>Ledger (${led.tasks.length})</h2>
          <div class="view-tabs">${viewTabs}</div>
        </div>
        <div class="ledger-filters">
          <input id="ledger-search" type="search" placeholder="Search tasks…" value="${escapeAttr(led.search)}" />
          <select id="ledger-project"><option value="">All projects</option>${projectOpts}</select>
          <select id="ledger-status">${statusOpts}</select>
          <div class="export-btns">
            <button id="export-md" class="ghost" title="Download Markdown">MD</button>
            <button id="export-txt" class="ghost" title="Download plain text">TXT</button>
            <button id="export-pdf" class="ghost" title="Print / save as PDF">PDF</button>
          </div>
        </div>
        ${searchBlock(led.search)}
        ${ledgerView(led)}
      </section>

      <footer>
        <button id="reset" class="ghost">Clear</button>
        <button id="vault-export" class="ghost" title="Download plain-text vault">Export vault</button>
        <button id="vault-import" class="ghost" title="Import plain-text vault">Import vault</button>
        <input id="vault-file" type="file" accept=".txt,.vault,text/plain" hidden />
      </footer>
    </main>
    ${paletteHtml}`;

  if (pal.open) {
    const input = document.querySelector<HTMLInputElement>('#palette-input');
    if (input && document.activeElement !== input) { input.focus(); input.setSelectionRange(input.value.length, input.value.length); }
  }
}

let lastKey = '';
let lastRevKey = '';
let lastLedKey = '';
let lastPalKey = '';

function renderAll() {
  render(controller.getState(), review.getState(), ledger.getState(), palette.getState());
}

controller.subscribe((state) => {
  const key = `${state.recording}|${state.segments.length}|${state.error}|${state.audioUrl}|${state.supported}`;
  if (key !== lastKey) { lastKey = key; renderAll(); return; }
  const live = document.querySelector('.live');
  if (state.liveText) {
    if (live) live.innerHTML = escapeHtml(state.liveText) + '<span class="caret">▍</span>';
    else renderAll();
  } else if (live) renderAll();
});

review.subscribe((rev) => {
  const key = `${rev.items.length}|${rev.saved.length}|${rev.items.map((i) => i.title + i.due + i.assignee + i.project).join('|')}`;
  if (key !== lastRevKey) { lastRevKey = key; renderAll(); }
});

ledger.subscribe((led) => {
  const key = `${led.view}|${led.search}|${led.projectFilter}|${led.statusFilter}|${led.tasks.map((t) => t.id + t.status + t.title + t.due).join('|')}`;
  if (key !== lastLedKey) { lastLedKey = key; renderAll(); }
  if (vaultLoaded) persist();
});

palette.subscribe((pal) => {
  const key = `${pal.open}|${pal.query}|${pal.selectedIndex}|${pal.commands.map((c) => c.id).join('|')}`;
  if (key !== lastPalKey) { lastPalKey = key; renderAll(); }
});

// Commands
palette.setCommands([
  { id: 'view-list', label: 'View: List', hint: '1', run: () => ledger.setView('list') },
  { id: 'view-board', label: 'View: Board', hint: '2', run: () => ledger.setView('board') },
  { id: 'view-calendar', label: 'View: Calendar', hint: '3', run: () => ledger.setView('calendar') },
  { id: 'extract', label: 'Extract tasks from transcript', hint: 'E', run: () => document.querySelector<HTMLButtonElement>('#extract')?.click() },
  { id: 'save', label: 'Save reviewed tasks', hint: 'S', run: () => document.querySelector<HTMLButtonElement>('#save')?.click() },
  { id: 'clear', label: 'Clear dictation', hint: 'C', run: () => document.querySelector<HTMLButtonElement>('#reset')?.click() },
  { id: 'export-md', label: 'Export: Markdown', run: () => document.querySelector<HTMLButtonElement>('#export-md')?.click() },
  { id: 'export-txt', label: 'Export: Plain text', run: () => document.querySelector<HTMLButtonElement>('#export-txt')?.click() },
  { id: 'export-pdf', label: 'Export: PDF (print)', run: () => document.querySelector<HTMLButtonElement>('#export-pdf')?.click() },
]);

// Delegated listeners
app.addEventListener('pointerdown', (e) => {
  const t = e.target as HTMLElement;
  if (t.closest('#talk')) { e.preventDefault(); controller.start(); }
});
window.addEventListener('pointerup', () => { if (controller.getState().recording) controller.stop(); });

app.addEventListener('click', (e) => {
  const t = e.target as HTMLElement;
  if (t.closest('#reset')) { controller.reset(); review.clear(); return; }
  if (t.closest('#vault-export')) { downloadVault({ transcripts, tasks: ledger.allTasks() }); return; }
  if (t.closest('#vault-import')) { document.querySelector<HTMLInputElement>('#vault-file')?.click(); return; }
  if (t.closest('#export-md')) { exportMarkdownFile(ledger.getState().tasks); return; }
  if (t.closest('#export-txt')) { exportTextFile(ledger.getState().tasks); return; }
  if (t.closest('#export-pdf')) { exportPdf(ledger.getState().tasks); return; }
  if (t.closest('#extract')) {
    const st = controller.getState();
    const transcriptId = `tr-${Date.now().toString(36)}`;
    const segs = dictationSegmentsToCore(st, transcriptId);
    review.extract(segs, st.audioUrl);
    return;
  }
  if (t.closest('#save')) {
    const saved = review.save();
    const tr = review.getState().transcript;
    if (tr && !transcripts.some((x) => x.id === tr.id)) transcripts.push(tr);
    if (saved.length) ledger.addTasks(saved);
    persist();
    return;
  }
  if (t.closest('#palette-btn')) { palette.toggle(); return; }
  if (t.closest('#palette-backdrop') && t.id === 'palette-backdrop') { palette.closePalette(); return; }
  const viewTab = t.closest('.view-tab') as HTMLElement | null;
  if (viewTab) { ledger.setView(viewTab.dataset.view as TaskView); return; }
  const item = t.closest('.palette-item') as HTMLElement | null;
  if (item) { palette.execute(Number(item.dataset.index)); return; }
  const del = t.closest('.r-del') as HTMLElement | null;
  if (del) { review.remove(del.dataset.id!); return; }
  const dot = t.closest('.status-dot') as HTMLElement | null;
  if (dot) { ledger.cycleStatus(dot.dataset.id!); return; }
  const taskDel = t.closest('.task-del') as HTMLElement | null;
  if (taskDel) { ledger.removeTask(taskDel.dataset.id!); return; }
});

app.addEventListener('input', (e) => {
  const t = e.target as HTMLElement;
  const id = t.dataset.id;
  if (t.id === 'ledger-search') { ledger.setSearch((t as HTMLInputElement).value); return; }
  if (t.id === 'palette-input') { palette.setQuery((t as HTMLInputElement).value); return; }
  if (!id) return;
  if (t.classList.contains('r-title')) review.update(id, { title: (t as HTMLInputElement).value }, { silent: true });
  else if (t.classList.contains('r-due')) review.update(id, { due: (t as HTMLInputElement).value || null }, { silent: true });
  else if (t.classList.contains('r-assignee')) review.update(id, { assignee: (t as HTMLInputElement).value || null }, { silent: true });
  else if (t.classList.contains('r-project')) review.update(id, { project: (t as HTMLInputElement).value || null }, { silent: true });
});

app.addEventListener('change', (e) => {
  const t = e.target as HTMLElement;
  if (t.id === 'vault-file') {
    const f = (t as HTMLInputElement).files?.[0];
    if (f) importVaultFile(f);
    (t as HTMLInputElement).value = '';
    return;
  }
  if (t.id === 'ledger-project') ledger.setProjectFilter((t as HTMLSelectElement).value || null);
  else if (t.id === 'ledger-status') ledger.setStatusFilter((t as HTMLSelectElement).value as TaskStatus | 'all');
});

window.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); palette.toggle(); return; }
  if (palette.getState().open) {
    if (e.key === 'Escape') { palette.closePalette(); return; }
    if (e.key === 'ArrowDown') { e.preventDefault(); palette.move(1); return; }
    if (e.key === 'ArrowUp') { e.preventDefault(); palette.move(-1); return; }
    if (e.key === 'Enter') { e.preventDefault(); palette.execute(); return; }
    return;
  }
  if (e.code === 'Space' && !spaceHeld && !isTypingTarget(e.target)) {
    spaceHeld = true; e.preventDefault(); controller.start();
    return;
  }
  if (isTypingTarget(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k === 'e') { e.preventDefault(); document.querySelector<HTMLButtonElement>('#extract')?.click(); }
  else if (k === 's') { e.preventDefault(); document.querySelector<HTMLButtonElement>('#save')?.click(); }
  else if (k === 'c') { e.preventDefault(); document.querySelector<HTMLButtonElement>('#reset')?.click(); }
  else if (k === '1') { ledger.setView('list'); }
  else if (k === '2') { ledger.setView('board'); }
  else if (k === '3') { ledger.setView('calendar'); }
});
window.addEventListener('keyup', (e) => {
  if (e.code === 'Space' && spaceHeld) { spaceHeld = false; controller.stop(); }
});

function isTypingTarget(t: EventTarget | null): boolean {
  if (!(t instanceof HTMLElement)) return false;
  return ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName) || t.isContentEditable;
}

let spaceHeld = false;
renderAll();
loadVault().then((data) => {
  transcripts = data.transcripts;
  vaultLoaded = true;
  ledger.loadTasks(data.tasks);
});
