import { CORE_VERSION } from '@dictationledger/core';
import { DictationController, formatMs, type DictationState } from './dictation';
import './style.css';

const app = document.querySelector<HTMLDivElement>('#app');
if (!app) throw new Error('#app not found');

const controller = new DictationController();

function render(state: DictationState) {
  const segments = state.segments.map((s) => `
    <li class="segment">
      <span class="ts">${formatMs(s.startMs)}–${formatMs(s.endMs)}</span>
      <span class="seg-text">${escapeHtml(s.text)}</span>
      ${s.confidence != null ? `<span class="conf">${Math.round(s.confidence * 100)}%</span>` : ''}
    </li>`).join('');

  app!.innerHTML = `
    <main class="shell">
      <header class="topbar">
        <h1>DictationLedger</h1>
        <span class="muted">core v${CORE_VERSION}</span>
      </header>

      <section class="dictate">
        <button id="talk" class="talk ${state.recording ? 'recording' : ''}"
          aria-pressed="${state.recording}">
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

      <footer>
        <button id="reset" class="ghost">Clear</button>
      </footer>
    </main>`;

}

// Delegated listeners (survive innerHTML re-renders)
app.addEventListener('pointerdown', (e) => {
  const t = e.target as HTMLElement;
  if (t.closest('#talk')) { e.preventDefault(); controller.start(); }
});
window.addEventListener('pointerup', () => { if (controller.getState().recording) controller.stop(); });
app.addEventListener('click', (e) => {
  const t = e.target as HTMLElement;
  if (t.closest('#reset')) controller.reset();
});

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}

// Space-bar hotkey: hold to talk
let spaceHeld = false;
window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' && !spaceHeld && !isTypingTarget(e.target)) {
    spaceHeld = true;
    e.preventDefault();
    controller.start();
  }
});
window.addEventListener('keyup', (e) => {
  if (e.code === 'Space' && spaceHeld) {
    spaceHeld = false;
    controller.stop();
  }
});
function isTypingTarget(t: EventTarget | null): boolean {
  if (!(t instanceof HTMLElement)) return false;
  return ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName) || t.isContentEditable;
}

let lastKey = '';
controller.subscribe((state) => {
  const key = `${state.recording}|${state.segments.length}|${state.error}|${state.audioUrl}|${state.supported}`;
  if (key !== lastKey) { lastKey = key; render(state); return; }
  // live-text-only update: patch in place to avoid resetting audio
  const live = document.querySelector('.live');
  if (state.liveText) {
    if (live) live.innerHTML = escapeHtml(state.liveText) + '<span class="caret">▍</span>';
    else render(state);
  } else if (live) render(state);
});
