import { CORE_VERSION, type Segment } from '@dictationledger/core';
import { DictationController, formatMs, type DictationState } from './dictation';
import { ReviewController, type ReviewState } from './review';
import './style.css';

const app = document.querySelector<HTMLDivElement>('#app');
if (!app) throw new Error('#app not found');

const controller = new DictationController();
const review = new ReviewController();

function dictationSegmentsToCore(state: DictationState, transcriptId: string): Segment[] {
  return state.segments.map((s) => ({
    id: s.id,
    transcriptId,
    startMs: s.startMs,
    endMs: s.endMs,
    text: s.text,
    confidence: s.confidence,
  }));
}

function render(state: DictationState, rev: ReviewState) {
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

  const saved = rev.saved.length ? `
    <section class="saved">
      <h2>Saved tasks (${rev.saved.length})</h2>
      <ul class="saved-list">${rev.saved.map((t) => `
        <li><span class="saved-title">${escapeHtml(t.title)}</span>
          ${t.due ? `<span class="tag">${escapeHtml(t.due)}</span>` : ''}
          ${t.assignee ? `<span class="tag">@${escapeHtml(t.assignee)}</span>` : ''}
          ${t.project ? `<span class="tag">#${escapeHtml(t.project)}</span>` : ''}
        </li>`).join('')}</ul>
    </section>` : '';

  app!.innerHTML = `
    <main class="shell">
      <header class="topbar">
        <h1>DictationLedger</h1>
        <span class="muted">core v${CORE_VERSION}</span>
      </header>

      <section class="dictate">
        <button id="talk" class="talk ${state.recording ? 'recording' : ''}" aria-pressed="${state.recording}">
          <span class="mic">${state.recording ? '■' : '●'}</span>
          ${state.recording ? 'Release / tap to stop' : 'Hold to talk'}
        </button>
        <p class="hint">Hold the button (or press and hold Space) to dictate.</p>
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

      ${saved}

      <footer>
        <button id="reset" class="ghost">Clear</button>
      </footer>
    </main>`;
}

let lastKey = '';
let lastRevKey = '';

function currentReview(): ReviewState { return review.getState(); }

function renderAll() { render(controller.getState(), currentReview()); }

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

// Delegated listeners
app.addEventListener('pointerdown', (e) => {
  const t = e.target as HTMLElement;
  if (t.closest('#talk')) { e.preventDefault(); controller.start(); }
});
window.addEventListener('pointerup', () => { if (controller.getState().recording) controller.stop(); });

app.addEventListener('click', (e) => {
  const t = e.target as HTMLElement;
  if (t.closest('#reset')) { controller.reset(); review.clear(); return; }
  if (t.closest('#extract')) {
    const st = controller.getState();
    const transcriptId = `tr-${Date.now().toString(36)}`;
    const segs = dictationSegmentsToCore(st, transcriptId);
    review.extract(segs, st.audioUrl);
    return;
  }
  if (t.closest('#save')) { review.save(); return; }
  const del = t.closest('.r-del') as HTMLElement | null;
  if (del) { review.remove(del.dataset.id!); return; }
});

app.addEventListener('input', (e) => {
  const t = e.target as HTMLElement;
  const id = t.dataset.id;
  if (!id) return;
  if (t.classList.contains('r-title')) review.update(id, { title: (t as HTMLInputElement).value }, { silent: true });
  else if (t.classList.contains('r-due')) review.update(id, { due: (t as HTMLInputElement).value || null }, { silent: true });
  else if (t.classList.contains('r-assignee')) review.update(id, { assignee: (t as HTMLInputElement).value || null }, { silent: true });
  else if (t.classList.contains('r-project')) review.update(id, { project: (t as HTMLInputElement).value || null }, { silent: true });
});

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}
function escapeAttr(s: string): string { return escapeHtml(s); }

let spaceHeld = false;
window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' && !spaceHeld && !isTypingTarget(e.target)) {
    spaceHeld = true; e.preventDefault(); controller.start();
  }
});
window.addEventListener('keyup', (e) => {
  if (e.code === 'Space' && spaceHeld) { spaceHeld = false; controller.stop(); }
});
function isTypingTarget(t: EventTarget | null): boolean {
  if (!(t instanceof HTMLElement)) return false;
  return ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName) || t.isContentEditable;
}

renderAll();
