import { describe, it, expect } from 'vitest';
import {
  createSegment, createTranscript, createTask, updateTask,
  isTaskStatus, isSegment, isTask, ModelError,
  type Provenance,
} from '../src/index';

const gen = (() => { let n = 0; return () => `test-id-${++n}`; })();

describe('createSegment', () => {
  it('creates a valid segment', () => {
    const s = createSegment({ transcriptId: 't1', startMs: 0, endMs: 1000, text: 'hello' }, gen);
    expect(s.id).toBe('test-id-1');
    expect(s.confidence).toBeNull();
  });
  it('rejects endMs < startMs', () => {
    expect(() => createSegment({ transcriptId: 't1', startMs: 5, endMs: 2, text: 'x' }, gen)).toThrow(ModelError);
  });
  it('rejects empty text', () => {
    expect(() => createSegment({ transcriptId: 't1', startMs: 0, endMs: 1, text: '  ' }, gen)).toThrow(ModelError);
  });
  it('rejects confidence out of range', () => {
    expect(() => createSegment({ transcriptId: 't1', startMs: 0, endMs: 1, text: 'x', confidence: 1.5 }, gen)).toThrow(ModelError);
  });
});

describe('createTranscript', () => {
  it('creates a transcript with segments', () => {
    const seg = createSegment({ transcriptId: 't1', startMs: 0, endMs: 1, text: 'hi' }, gen);
    const t = createTranscript({ id: 't1', title: 'My note', segments: [seg] }, gen);
    expect(t.title).toBe('My note');
    expect(t.segments).toHaveLength(1);
  });
  it('rejects segment with mismatched transcriptId', () => {
    const seg = createSegment({ transcriptId: 'other', startMs: 0, endMs: 1, text: 'hi' }, gen);
    expect(() => createTranscript({ id: 't1', segments: [seg] }, gen)).toThrow(ModelError);
  });
  it('defaults title when missing', () => {
    const t = createTranscript({ id: 't1' }, gen);
    expect(t.title).toBe('Untitled transcript');
  });
});

describe('createTask', () => {
  const prov: Provenance = { transcriptId: 't1', segmentId: 's1', audioRef: 'audio/1.webm' };
  it('creates a task with provenance', () => {
    const t = createTask({ title: 'Buy milk', provenance: prov }, gen);
    expect(t.status).toBe('todo');
    expect(t.provenance.audioRef).toBe('audio/1.webm');
  });
  it('requires provenance', () => {
    expect(() => createTask({ title: 'x', provenance: undefined as never }, gen)).toThrow(ModelError);
  });
  it('requires non-empty title', () => {
    expect(() => createTask({ title: '', provenance: prov }, gen)).toThrow(ModelError);
  });
  it('rejects invalid due date', () => {
    expect(() => createTask({ title: 'x', due: 'not-a-date', provenance: prov }, gen)).toThrow(ModelError);
  });
  it('rejects invalid status', () => {
    expect(() => createTask({ title: 'x', status: 'bogus' as never, provenance: prov }, gen)).toThrow(ModelError);
  });
  it('accepts null audioRef', () => {
    const t = createTask({ title: 'x', provenance: { transcriptId: 't1', segmentId: 's1', audioRef: null } }, gen);
    expect(t.provenance.audioRef).toBeNull();
  });
});

describe('updateTask', () => {
  it('updates fields and bumps updatedAt', () => {
    const t = createTask({ title: 'x', provenance: { transcriptId: 't1', segmentId: 's1', audioRef: null }, createdAt: '2026-01-01T00:00:00Z' }, gen);
    const u = updateTask(t, { status: 'done', title: 'y' }, '2026-06-01T00:00:00Z');
    expect(u.status).toBe('done');
    expect(u.title).toBe('y');
    expect(u.updatedAt).toBe('2026-06-01T00:00:00Z');
    expect(u.createdAt).toBe('2026-01-01T00:00:00Z');
  });
});

describe('guards', () => {
  it('isTaskStatus', () => {
    expect(isTaskStatus('todo')).toBe(true);
    expect(isTaskStatus('nope')).toBe(false);
  });
  it('isSegment / isTask', () => {
    const s = createSegment({ transcriptId: 't1', startMs: 0, endMs: 1, text: 'x' }, gen);
    expect(isSegment(s)).toBe(true);
    expect(isSegment({})).toBe(false);
    const t = createTask({ title: 'x', provenance: { transcriptId: 't1', segmentId: 's1', audioRef: null } }, gen);
    expect(isTask(t)).toBe(true);
    expect(isTask({ id: 'x' })).toBe(false);
  });
});
