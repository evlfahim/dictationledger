/** One-click export helpers: download Markdown/text, print HTML to PDF. */
import { exportMarkdown, exportText, exportHtml, type Task } from '@dictationledger/core';

function download(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function stamp(): string { return new Date().toISOString().slice(0, 10); }

export function exportMarkdownFile(tasks: Task[], title = "Today's tasks"): void {
  download(`dictationledger-${stamp()}.md`, exportMarkdown(tasks, { title }), 'text/markdown');
}
export function exportTextFile(tasks: Task[], title = "Today's tasks"): void {
  download(`dictationledger-${stamp()}.txt`, exportText(tasks, { title }), 'text/plain');
}
export function exportPdf(tasks: Task[], title = "Today's tasks"): void {
  const html = exportHtml(tasks, { title });
  const w = window.open('', '_blank');
  if (!w) { alert('Pop-up blocked — allow pop-ups to export PDF.'); return; }
  w.document.write(html);
  w.document.close();
  w.focus();
  setTimeout(() => w.print(), 300);
}
