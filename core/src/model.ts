/**
 * DictationLedger core data model.
 * Pure TypeScript, no DOM/browser dependencies.
 */

export const TASK_STATUSES = ['todo', 'in_progress', 'done', 'cancelled'] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export interface Provenance {
  transcriptId: string;
  segmentId: string;
  audioRef: string | null;
}

export interface Segment {
  id: string;
  transcriptId: string;
  startMs: number;
  endMs: number;
  text: string;
  confidence: number | null;
}

export interface Transcript {
  id: string;
  title: string;
  createdAt: string; // ISO 8601
  audioRef: string | null;
  segments: Segment[];
}

export interface Task {
  id: string;
  title: string;
  due: string | null; // ISO date (YYYY-MM-DD) or datetime
  assignee: string | null;
  project: string | null;
  status: TaskStatus;
  provenance: Provenance;
  createdAt: string;
  updatedAt: string;
  notes: string | null;
}

export class ModelError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ModelError';
  }
}

let counter = 0;
/** Deterministic-ish id generator; injectable for tests. */
export type IdGenerator = () => string;

export const defaultIdGenerator: IdGenerator = () => {
  counter += 1;
  const rand = Math.random().toString(36).slice(2, 10);
  return `id-${Date.now().toString(36)}-${counter.toString(36)}-${rand}`;
};

function requireNonEmpty(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new ModelError(`${field} must be a non-empty string`);
  }
  return value.trim();
}

function optionalString(value: unknown, field: string): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') throw new ModelError(`${field} must be a string or null`);
  const t = value.trim();
  return t.length === 0 ? null : t;
}

function requireMs(value: unknown, field: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new ModelError(`${field} must be a finite number >= 0`);
  }
  return value;
}

export function isTaskStatus(value: unknown): value is TaskStatus {
  return typeof value === 'string' && (TASK_STATUSES as readonly string[]).includes(value);
}

export function createSegment(
  input: { id?: string; transcriptId: string; startMs: number; endMs: number; text: string; confidence?: number | null },
  gen: IdGenerator = defaultIdGenerator,
): Segment {
  const transcriptId = requireNonEmpty(input.transcriptId, 'transcriptId');
  const startMs = requireMs(input.startMs, 'startMs');
  const endMs = requireMs(input.endMs, 'endMs');
  if (endMs < startMs) throw new ModelError('endMs must be >= startMs');
  const text = requireNonEmpty(input.text, 'text');
  if (input.confidence !== undefined && input.confidence !== null) {
    if (typeof input.confidence !== 'number' || input.confidence < 0 || input.confidence > 1) {
      throw new ModelError('confidence must be between 0 and 1');
    }
  }
  return {
    id: input.id ?? gen(),
    transcriptId,
    startMs,
    endMs,
    text,
    confidence: input.confidence ?? null,
  };
}

export function createTranscript(
  input: { id?: string; title?: string; createdAt?: string; audioRef?: string | null; segments?: Segment[] },
  gen: IdGenerator = defaultIdGenerator,
): Transcript {
  const id = input.id ?? gen();
  const createdAt = input.createdAt ?? new Date().toISOString();
  if (Number.isNaN(Date.parse(createdAt))) throw new ModelError('createdAt must be a valid date');
  const segments = (input.segments ?? []).map((s) => {
    if (s.transcriptId !== id) throw new ModelError('segment transcriptId must match transcript id');
    return s;
  });
  return {
    id,
    title: optionalString(input.title, 'title') ?? 'Untitled transcript',
    createdAt,
    audioRef: optionalString(input.audioRef, 'audioRef'),
    segments,
  };
}

export function createTask(
  input: {
    id?: string;
    title: string;
    due?: string | null;
    assignee?: string | null;
    project?: string | null;
    status?: TaskStatus;
    provenance: Provenance;
    createdAt?: string;
    updatedAt?: string;
    notes?: string | null;
  },
  gen: IdGenerator = defaultIdGenerator,
): Task {
  const title = requireNonEmpty(input.title, 'title');
  if (!input.provenance || typeof input.provenance !== 'object') {
    throw new ModelError('provenance is required');
  }
  const transcriptId = requireNonEmpty(input.provenance.transcriptId, 'provenance.transcriptId');
  const segmentId = requireNonEmpty(input.provenance.segmentId, 'provenance.segmentId');
  const audioRef = optionalString(input.provenance.audioRef, 'provenance.audioRef');
  if (input.due !== undefined && input.due !== null) {
    if (typeof input.due !== 'string' || Number.isNaN(Date.parse(input.due))) {
      throw new ModelError('due must be a valid date string or null');
    }
  }
  const status = input.status ?? 'todo';
  if (!isTaskStatus(status)) throw new ModelError(`invalid status: ${status}`);
  const createdAt = input.createdAt ?? new Date().toISOString();
  const updatedAt = input.updatedAt ?? createdAt;
  return {
    id: input.id ?? gen(),
    title,
    due: input.due ?? null,
    assignee: optionalString(input.assignee, 'assignee'),
    project: optionalString(input.project, 'project'),
    status,
    provenance: { transcriptId, segmentId, audioRef },
    createdAt,
    updatedAt,
    notes: optionalString(input.notes, 'notes'),
  };
}

export function updateTask(task: Task, patch: Partial<Omit<Task, 'id' | 'provenance' | 'createdAt'>>, now = new Date().toISOString()): Task {
  const next = createTask({
    id: task.id,
    title: patch.title ?? task.title,
    due: patch.due === undefined ? task.due : patch.due,
    assignee: patch.assignee === undefined ? task.assignee : patch.assignee,
    project: patch.project === undefined ? task.project : patch.project,
    status: patch.status ?? task.status,
    provenance: task.provenance,
    createdAt: task.createdAt,
    updatedAt: now,
    notes: patch.notes === undefined ? task.notes : patch.notes,
  });
  return next;
}

export function isSegment(value: unknown): value is Segment {
  if (!value || typeof value !== 'object') return false;
  const s = value as Segment;
  return typeof s.id === 'string' && typeof s.transcriptId === 'string' &&
    typeof s.startMs === 'number' && typeof s.endMs === 'number' && typeof s.text === 'string';
}

export function isTask(value: unknown): value is Task {
  if (!value || typeof value !== 'object') return false;
  const t = value as Task;
  return typeof t.id === 'string' && typeof t.title === 'string' && isTaskStatus(t.status) &&
    !!t.provenance && typeof t.provenance.transcriptId === 'string' && typeof t.provenance.segmentId === 'string';
}
