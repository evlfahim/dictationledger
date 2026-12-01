import { describe, it, expect } from 'vitest';
import { createTask, TaskStore } from '../src';

function task(id: string, over: Partial<Parameters<typeof createTask>[0]> = {}) {
  return createTask({
    id, title: `Task ${id}`, provenance: { transcriptId: 'tr', segmentId: 'seg', audioRef: null },
    ...over,
  });
}

describe('TaskStore', () => {
  it('adds and gets tasks', () => {
    const s = new TaskStore();
    s.add(task('a'));
    expect(s.count()).toBe(1);
    expect(s.get('a')?.title).toBe('Task a');
  });

  it('rejects duplicate ids', () => {
    const s = new TaskStore();
    s.add(task('a'));
    expect(() => s.add(task('a'))).toThrow();
  });

  it('updates status and fields', () => {
    const s = new TaskStore();
    s.add(task('a'));
    s.setStatus('a', 'done', '2026-12-02T00:00:00Z');
    expect(s.get('a')?.status).toBe('done');
    s.update('a', { title: 'renamed' });
    expect(s.get('a')?.title).toBe('renamed');
  });

  it('filters by status, project, due range, undated', () => {
    const s = new TaskStore();
    s.add(task('a', { due: '2026-12-05', project: 'p1' }));
    s.add(task('b', { due: '2026-12-10', project: 'p2', status: 'done' }));
    s.add(task('c'));
    expect(s.byStatus('done').map((t) => t.id)).toEqual(['b']);
    expect(s.byProject('p1').map((t) => t.id)).toEqual(['a']);
    expect(s.dueBetween('2026-12-01', '2026-12-31').map((t) => t.id).sort()).toEqual(['a', 'b']);
    expect(s.undated().map((t) => t.id)).toEqual(['c']);
  });

  it('searches title/assignee/project/notes', () => {
    const s = new TaskStore();
    s.add(task('a', { title: 'Buy milk', assignee: 'alice' }));
    s.add(task('b', { title: 'Call Bob', project: 'errands' }));
    expect(s.search('milk').map((t) => t.id)).toEqual(['a']);
    expect(s.search('alice').map((t) => t.id)).toEqual(['a']);
    expect(s.search('errands').map((t) => t.id)).toEqual(['b']);
    expect(s.search('').length).toBe(2);
  });

  it('lists projects and assignees', () => {
    const s = new TaskStore();
    s.add(task('a', { project: 'p1', assignee: 'alice' }));
    s.add(task('b', { project: 'p1', assignee: 'bob' }));
    expect(s.projects()).toEqual(['p1']);
    expect(s.assignees()).toEqual(['alice', 'bob']);
  });

  it('removes and clears', () => {
    const s = new TaskStore();
    s.add(task('a'));
    expect(s.remove('a')).toBe(true);
    s.add(task('b'));
    s.clear();
    expect(s.count()).toBe(0);
  });
});
