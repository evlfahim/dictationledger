import { describe, it, expect } from 'vitest';
import { searchAll } from '../src/search';
import { createTask, createTranscript, createSegment } from '../src/model';

const seg = createSegment({ transcriptId: 'tr1', startMs: 0, endMs: 1000, text: 'buy milk tomorrow' }, () => 'seg1');
const tr = createTranscript({ id: 'tr1', title: 'Morning note', audioRef: 'audio/morning.webm', segments: [seg] }, () => 'tr1');
const task = createTask({ id: 't1', title: 'Buy milk', project: 'home', provenance: { transcriptId: 'tr1', segmentId: 'seg1', audioRef: 'audio/morning.webm' } }, () => 't1');

describe('searchAll', () => {
  it('matches tasks by title', () => {
    expect(searchAll('milk', { transcripts: [tr], tasks: [task] }).tasks).toHaveLength(1);
  });
  it('matches transcripts by segment text', () => {
    expect(searchAll('milk', { transcripts: [tr], tasks: [task] }).transcripts).toHaveLength(1);
  });
  it('matches audio refs', () => {
    expect(searchAll('morning', { transcripts: [tr], tasks: [task] }).audioRefs).toContain('audio/morning.webm');
  });
  it('returns everything for empty query', () => {
    const r = searchAll('', { transcripts: [tr], tasks: [task] });
    expect(r.tasks).toHaveLength(1); expect(r.transcripts).toHaveLength(1);
  });
  it('returns empty for no match', () => {
    const r = searchAll('zzz', { transcripts: [tr], tasks: [task] });
    expect(r.tasks).toHaveLength(0); expect(r.transcripts).toHaveLength(0); expect(r.audioRefs).toHaveLength(0);
  });
});
