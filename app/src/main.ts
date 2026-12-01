import { CORE_VERSION } from '@dictationledger/core';
import './style.css';

const app = document.querySelector<HTMLDivElement>('#app');
if (app) {
  app.innerHTML = `
    <main class="shell">
      <h1>DictationLedger</h1>
      <p>Local-first dictation-to-task ledger.</p>
      <p class="muted">core v${CORE_VERSION}</p>
    </main>`;
}
