import { describe, it, expect } from 'vitest';
import { createTask, createTranscript, createSegment, serializeVault, parseVault, vaultRoundTrip, MemoryVaultStore } from '../src';

const seg = createSegment({ id: 'seg-1', transcriptId: 'tr-1', startMs: 0, endMs: 1500, text: 'Buy milk', confidence: 0.9 });
const transcript = createTranscript({ id: 'tr-1', title: 'Test', createdAt: '2026-12-02T00:00:00.000Z', audioRef: 'blob:x', segments: [seg] });
const task = createTask({ id: 'task-1', title: 'Buy milk', due: '2026-12-03', assignee: 'me', project: 'home', provenance: { transcriptId: 'tr-1', segmentId: 'seg-1', audioRef: 'blob:x' } });

describe('vault', () => {
  it('round-trips transcripts and tasks', () => {
    const data = { transcripts: [transcript], tasks: [task] };
    const out = vaultRoundTrip(data);
    expect(out.transcripts).toEqual([transcript]);
    expect(out.tasks).toEqual([task]);
  });

  it('serializes as plain text with header', () => {
    const text = serializeVault({ transcripts: [transcript], tasks: [task] });
    expect(text.startsWith('# DictationLedger vault v1')).toBe(true);
    expect(text).toContain('transcript tr-1 ');
    expect(text).toContain('task task-1 ');
  });

  it('rejects invalid JSON lines', () => {
    expect(() => parseVault('# header\ntask task-1 {not json}')).toThrow();
  });

  it('rejects id mismatch', () => {
    const text = `task other-id ${JSON.stringify(task)}`;
    expect(() => parseVault(text)).toThrow();
  });

  it('MemoryVaultStore round-trips', async () => {
    const store = new MemoryVaultStore();
    await store.save({ transcripts: [transcript], tasks: [task] });
    const loaded = await store.load();
    expect(loaded.tasks).toEqual([task]);
    expect(loaded.transcripts[0].segments[0].text).toBe('Buy milk');
  });
});
