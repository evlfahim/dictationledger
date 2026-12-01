/**
 * One-click export: Markdown / plain text / HTML with provenance footnotes.
 * Pure TypeScript, no DOM/browser dependencies.
 */
import type { Task } from './model';

export interface ExportOptions {
  title?: string;
  /** Only include tasks due on or before this date (YYYY-MM-DD). Undated tasks are kept unless excludeUndated is set. */
  dueBefore?: string | null;
  /** Only include tasks due on or after this date (YYYY-MM-DD). Undated tasks are kept unless excludeUndated is set. */
  dueAfter?: string | null;
  /** When true, tasks with no due date are excluded when dueBefore/dueAfter are set (default false). */
  excludeUndated?: boolean;
  /** Only include tasks with this status (or 'all'). */
  status?: string | null;
  /** Include provenance footnotes (default true). */
  footnotes?: boolean;
  /** Timestamp for the export header. */
  exportedAt?: string;
}

export function filterTasks(tasks: Task[], opts: ExportOptions = {}): Task[] {
  return tasks.filter((t) => {
    if (opts.status && opts.status !== 'all' && t.status !== opts.status) return false;
    if (opts.dueBefore && t.due && t.due.slice(0, 10) > opts.dueBefore.slice(0, 10)) return false;
    if (opts.dueAfter && t.due && t.due.slice(0, 10) < opts.dueAfter.slice(0, 10)) return false;
    if (opts.excludeUndated && (opts.dueBefore || opts.dueAfter) && !t.due) return false;
    return true;
  }).sort((a, b) => (a.due ?? '9999-12-31').localeCompare(b.due ?? '9999-12-31'));
}

function footnoteFor(t: Task, n: number): string {
  const parts = [`transcript ${t.provenance.transcriptId}`, `segment ${t.provenance.segmentId}`];
  if (t.provenance.audioRef) parts.push(`audio ${t.provenance.audioRef}`);
  return `[${n}] ${parts.join(' · ')}`;
}

function taskLine(t: Task, n: number | null, withFootnote: boolean): string {
  const tags: string[] = [];
  if (t.due) tags.push(`due ${t.due.slice(0, 10)}`);
  if (t.assignee) tags.push(`@${t.assignee}`);
  if (t.project) tags.push(`#${t.project}`);
  const tagStr = tags.length ? ` (${tags.join(', ')})` : '';
  const fn = withFootnote && n !== null ? ` [${n}]` : '';
  return `- [${t.status === 'done' ? 'x' : ' '}] ${t.title}${tagStr}${fn}`;
}

export function exportMarkdown(tasks: Task[], opts: ExportOptions = {}): string {
  const list = filterTasks(tasks, opts);
  const exportedAt = opts.exportedAt ?? new Date().toISOString();
  const title = opts.title ?? "Today's tasks";
  const lines: string[] = [`# ${title}`, '', `_Exported ${exportedAt} · ${list.length} task${list.length === 1 ? '' : 's'}_`, ''];
  if (list.length === 0) {
    lines.push('_No tasks._');
  } else {
    list.forEach((t, i) => lines.push(taskLine(t, i + 1, opts.footnotes !== false)));
    if (opts.footnotes !== false) {
      lines.push('', '## Provenance');
      list.forEach((t, i) => lines.push(`${footnoteFor(t, i + 1)} — ${t.title}`));
    }
  }
  return lines.join('\n') + '\n';
}

export function exportText(tasks: Task[], opts: ExportOptions = {}): string {
  const md = exportMarkdown(tasks, opts);
  return md
    .replace(/^#+\s*/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/_([^_]+)_/g, '$1')
    .replace(/\[([ x])\]/g, '[$1]')
    .replace(/#([A-Za-z][\w-]*)/g, '$1');
}

export function exportHtml(tasks: Task[], opts: ExportOptions = {}): string {
  const list = filterTasks(tasks, opts);
  const exportedAt = opts.exportedAt ?? new Date().toISOString();
  const title = opts.title ?? "Today's tasks";
  const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
  const items = list.map((t, i) => {
    const tags = [t.due ? `due ${esc(t.due.slice(0, 10))}` : '', t.assignee ? `@${esc(t.assignee)}` : '', t.project ? `#${esc(t.project)}` : ''].filter(Boolean).join(' · ');
    return `<li class="task"><span class="box">${t.status === 'done' ? '☑' : '☐'}</span> <span class="title">${esc(t.title)}</span>${tags ? ` <span class="tags">${tags}</span>` : ''} <sup>[${i + 1}]</sup></li>`;
  }).join('\n');
  const footnotes = opts.footnotes !== false
    ? `<ol class="footnotes">${list.map((t, i) => `<li>${esc(footnoteFor(t, i + 1))} — ${esc(t.title)}</li>`).join('\n')}</ol>`
    : '';
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${esc(title)}</title>
<style>
body{font-family:Georgia,serif;max-width:720px;margin:2rem auto;padding:0 1rem;color:#1a1a1a;line-height:1.5}
h1{font-size:1.6rem;border-bottom:2px solid #1a1a1a;padding-bottom:.4rem}
.meta{color:#666;font-size:.85rem}
ul.tasks{list-style:none;padding:0}
li.task{padding:.5rem 0;border-bottom:1px solid #eee}
.tags{color:#555;font-size:.85rem}
ol.footnotes{font-size:.8rem;color:#555;border-top:1px solid #ddd;padding-top:.6rem}
@media print{body{margin:0}}
</style></head><body>
<h1>${esc(title)}</h1>
<p class="meta">Exported ${esc(exportedAt)} · ${list.length} task${list.length === 1 ? '' : 's'}</p>
${list.length === 0 ? '<p><em>No tasks.</em></p>' : `<ul class="tasks">${items}</ul>${footnotes}`}
</body></html>`;
}
