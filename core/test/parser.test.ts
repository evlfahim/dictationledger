import { describe, it, expect } from 'vitest';
import { parseDueDate, parseAssignee, parseProject, extractFromSentence, extractFromSegment, extractFromTranscript } from '../src/index';
import { createSegment, createTranscript } from '../src/index';

const now = new Date('2026-12-02T10:00:00');

describe('parseDueDate', () => {
  it('parses today/tomorrow', () => {
    expect(parseDueDate('finish this today', now)).toBe('2026-12-02');
    expect(parseDueDate('finish this tomorrow', now)).toBe('2026-12-03');
  });
  it('parses in N days/weeks', () => {
    expect(parseDueDate('due in 3 days', now)).toBe('2026-12-05');
    expect(parseDueDate('due in 2 weeks', now)).toBe('2026-12-16');
  });
  it('parses weekday', () => {
    const d = parseDueDate('by Friday', now);
    expect(d).toMatch(/^2026-12-0[0-9]$/);
  });
  it('parses ISO and slash dates', () => {
    expect(parseDueDate('due 2026-12-25', now)).toBe('2026-12-25');
    expect(parseDueDate('due 12/20/2026', now)).toBe('2026-12-20');
  });
  it('returns null when no date', () => {
    expect(parseDueDate('just a note', now)).toBeNull();
  });
});

describe('parseAssignee', () => {
  it('parses @mention', () => {
    expect(parseAssignee('send the report @alice')).toBe('alice');
  });
  it('parses assign-to', () => {
    expect(parseAssignee('assign this to Bob Smith')).toBe('Bob Smith');
  });
  it('parses name + should', () => {
    expect(parseAssignee('Carol should review the doc')).toBe('Carol');
  });
  it('returns null when absent', () => {
    expect(parseAssignee('just a note')).toBeNull();
  });
});

describe('parseProject', () => {
  it('parses #tag', () => {
    expect(parseProject('ship it #alpha')).toBe('alpha');
  });
  it('parses project keyword', () => {
    expect(parseProject('work on project beta')).toBe('beta');
  });
});

describe('extractFromSentence', () => {
  it('extracts a full task', () => {
    const t = extractFromSentence('I need to send the report @alice by Friday #alpha', { now });
    expect(t).not.toBeNull();
    expect(t!.assignee).toBe('alice');
    expect(t!.project).toBe('alpha');
    expect(t!.due).not.toBeNull();
    expect(t!.title).toBeTruthy();
  });
  it('returns null for non-task sentences', () => {
    expect(extractFromSentence('the sky is blue', { now })).toBeNull();
  });
  it('keeps verb/subject after assignee mention', () => {
    const t = extractFromSentence('@alice should review it tomorrow', { now });
    expect(t!.title).toBe('review it');
    expect(t!.assignee).toBe('alice');
  });
  it('strips leading "I need to" markers', () => {
    const t = extractFromSentence('I need to send the report by Friday', { now });
    expect(t!.title).toBe('send the report');
  });
  it('strips leading "we need to" markers', () => {
    const t = extractFromSentence('we need to schedule the meeting tomorrow', { now });
    expect(t!.title).toBe('schedule the meeting');
  });
  it('uses injected NLP provider', () => {
    const t = extractFromSentence('I need to send the report', {
      now,
      nlp: { extract: () => ({ title: 'Send report', confidence: 0.9 }) },
    });
    expect(t!.title).toBe('Send report');
    expect(t!.confidence).toBe(0.9);
  });
});

describe('extractFromSegment / transcript', () => {
  it('extracts tasks with segment provenance', () => {
    const seg = createSegment({ id: 'seg1', transcriptId: 't1', startMs: 0, endMs: 1000, text: 'I need to send the report tomorrow. The sky is blue.' });
    const tasks = extractFromSegment(seg, { now });
    expect(tasks).toHaveLength(1);
    const t = createTranscript({ id: 't1', segments: [seg] });
    const all = extractFromTranscript(t, { now });
    expect(all).toHaveLength(1);
    expect(all[0].segmentId).toBe('seg1');
  });
});
