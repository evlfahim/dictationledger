import { describe, it, expect } from 'vitest';
import { createTask, type Task } from '../src/model';
import { exportMarkdown, exportText, exportHtml, filterTasks } from '../src/export';

function task(over: Partial<Parameters<typeof createTask>[0]> = {}): Task {
  return createTask({
    id: 't1', title: 'Write report', due: '2026-12-05', assignee: 'Ada', project: 'work',
    provenance: { transcriptId: 'tr-1', segmentId: 'seg-1', audioRef: 'blob:abc' },
    ...over,
  }, () => 'id-test');
}

describe('export', () => {
  it('filters by status and due range', () => {
    const tasks = [
      task({ id: 'a', status: 'todo', due: '2026-12-01' }),
      task({ id: 'b', status: 'done', due: '2026-12-10' }),
      task({ id: 'c', status: 'todo', due: null }),
    ];
    expect(filterTasks(tasks, { status: 'todo' }).map((t) => t.id)).toEqual(['a', 'c']);
    // undated tasks are kept by default
    expect(filterTasks(tasks, { dueAfter: '2026-12-05' }).map((t) => t.id)).toEqual(['b', 'c']);
    expect(filterTasks(tasks, { dueBefore: '2026-12-05' }).map((t) => t.id)).toEqual(['a', 'c']);
    // excludeUndated drops undated tasks when a date filter is set
    expect(filterTasks(tasks, { dueAfter: '2026-12-05', excludeUndated: true }).map((t) => t.id)).toEqual(['b']);
    expect(filterTasks(tasks, { dueBefore: '2026-12-05', excludeUndated: true }).map((t) => t.id)).toEqual(['a']);
    // excludeUndated without a date filter does not drop undated tasks
    expect(filterTasks(tasks, { excludeUndated: true }).map((t) => t.id)).toEqual(['a', 'b', 'c']);
  });

  it('exports markdown with footnotes', () => {
    const md = exportMarkdown([task()], { exportedAt: '2026-12-02T00:00:00Z' });
    expect(md).toContain('# Today\'s tasks');
    expect(md).toContain('Write report');
    expect(md).toContain('due 2026-12-05');
    expect(md).toContain('@Ada');
    expect(md).toContain('#work');
    expect(md).toContain('## Provenance');
    expect(md).toContain('transcript tr-1');
    expect(md).toContain('segment seg-1');
    expect(md).toContain('audio blob:abc');
  });

  it('exports plain text without markdown syntax', () => {
    const txt = exportText([task()], { exportedAt: '2026-12-02T00:00:00Z' });
    expect(txt).not.toContain('#');
    expect(txt).toContain('Write report');
    expect(txt).toContain('Provenance');
  });

  it('exports HTML with footnotes and escaping', () => {
    const html = exportHtml([task({ title: 'A <b> & "quoted"' })], { exportedAt: '2026-12-02T00:00:00Z' });
    expect(html).toContain('<!doctype html>');
    expect(html).toContain('A &lt;b&gt; &amp; &quot;quoted&quot;');
    expect(html).toContain('class="footnotes"');
    expect(html).toContain('transcript tr-1');
  });

  it('handles empty task list', () => {
    expect(exportMarkdown([], { exportedAt: '2026-12-02T00:00:00Z' })).toContain('No tasks');
    expect(exportHtml([], { exportedAt: '2026-12-02T00:00:00Z' })).toContain('No tasks');
  });

  it('can omit footnotes', () => {
    const md = exportMarkdown([task()], { footnotes: false, exportedAt: '2026-12-02T00:00:00Z' });
    expect(md).not.toContain('## Provenance');
  });
});

describe('exportText emphasis stripping', () => {
  it('strips _italic_ and **bold** markers from meta line', () => {
    const txt = exportText([task()], { exportedAt: '2026-12-02T00:00:00Z' });
    expect(txt).not.toContain('_Exported');
    expect(txt).toContain('Exported 2026-12-02T00:00:00Z');
    expect(txt).not.toMatch(/[_*]/);
  });
});
