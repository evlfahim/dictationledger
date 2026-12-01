/**
 * Plain-text vault format: human-readable, diff-friendly, round-trippable.
 * Pure TypeScript, no DOM/browser dependencies.
 *
 * Format (one record per line):
 *   # DictationLedger vault v1
 *   transcript <id> <json>
 *   task <id> <json>
 * Lines starting with '#' are comments/headers.
 */
import { isTask, type Task, type Transcript, type Segment } from './model';

export interface VaultData {
  transcripts: Transcript[];
  tasks: Task[];
}

export class VaultError extends Error {
  constructor(message: string) { super(message); this.name = 'VaultError'; }
}

const HEADER = '# DictationLedger vault v1';

export function serializeVault(data: VaultData): string {
  const lines = [HEADER];
  for (const t of data.transcripts) {
    lines.push(`transcript ${t.id} ${JSON.stringify(t)}`);
  }
  for (const t of data.tasks) {
    lines.push(`task ${t.id} ${JSON.stringify(t)}`);
  }
  return lines.join('\n') + '\n';
}

function parseSegment(value: unknown, lineNo: number): Segment {
  const s = value as Segment;
  if (!s || typeof s !== 'object' || typeof s.id !== 'string' || typeof s.transcriptId !== 'string' ||
      typeof s.startMs !== 'number' || typeof s.endMs !== 'number' || typeof s.text !== 'string') {
    throw new VaultError(`line ${lineNo}: invalid segment`);
  }
  return { id: s.id, transcriptId: s.transcriptId, startMs: s.startMs, endMs: s.endMs, text: s.text, confidence: typeof s.confidence === 'number' ? s.confidence : null };
}

export function parseVault(text: string): VaultData {
  const transcripts: Transcript[] = [];
  const tasks: Task[] = [];
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = (lines[i] ?? '').trim();
    if (!line || line.startsWith('#')) continue;
    const sp = line.indexOf(' ');
    if (sp === -1) throw new VaultError(`line ${i + 1}: expected '<kind> <id> <json>'`);
    const kind = line.slice(0, sp);
    const rest = line.slice(sp + 1);
    const sp2 = rest.indexOf(' ');
    if (sp2 === -1) throw new VaultError(`line ${i + 1}: expected '<kind> <id> <json>'`);
    const id = rest.slice(0, sp2);
    const json = rest.slice(sp2 + 1);
    let parsed: unknown;
    try { parsed = JSON.parse(json); } catch { throw new VaultError(`line ${i + 1}: invalid JSON`); }
    if (kind === 'transcript') {
      const t = parsed as Transcript;
      if (!t || typeof t !== 'object' || typeof t.id !== 'string' || typeof t.title !== 'string' || typeof t.createdAt !== 'string') {
        throw new VaultError(`line ${i + 1}: invalid transcript`);
      }
      if (t.id !== id) throw new VaultError(`line ${i + 1}: transcript id mismatch`);
      const segments = Array.isArray(t.segments) ? t.segments.map((s) => parseSegment(s, i + 1)) : [];
      transcripts.push({ id: t.id, title: t.title, createdAt: t.createdAt, audioRef: typeof t.audioRef === 'string' ? t.audioRef : null, segments });
    } else if (kind === 'task') {
      const t = parsed as Task;
      if (!isTask(t)) throw new VaultError(`line ${i + 1}: invalid task`);
      if (t.id !== id) throw new VaultError(`line ${i + 1}: task id mismatch`);
      tasks.push(t);
    } else {
      throw new VaultError(`line ${i + 1}: unknown record kind '${kind}'`);
    }
  }
  return { transcripts, tasks };
}
