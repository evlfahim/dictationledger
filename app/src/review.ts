/** Task review: extract candidate tasks from a transcript and let the user edit before saving. */
import {
  createTask,
  extractFromTranscript,
  type ExtractedTask,
  type Segment,
  type Task,
  type Transcript,
} from '@dictationledger/core';

export interface ReviewItem {
  id: string;
  title: string;
  due: string | null;
  assignee: string | null;
  project: string | null;
  confidence: number;
  segmentId: string;
  segmentText: string;
}

export interface ReviewState {
  transcript: Transcript | null;
  items: ReviewItem[];
  saved: Task[];
}

type Listener = (s: ReviewState) => void;

let itemCounter = 0;

export class ReviewController {
  private state: ReviewState = { transcript: null, items: [], saved: [] };
  private listeners = new Set<Listener>();

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    fn(this.getState());
    return () => this.listeners.delete(fn);
  }

  getState(): ReviewState {
    return {
      transcript: this.state.transcript,
      items: this.state.items.map((i) => ({ ...i })),
      saved: this.state.saved.map((t) => ({ ...t })),
    };
  }

  private emit() {
    for (const fn of this.listeners) fn(this.getState());
  }

  /** Build a transcript from dictation segments and extract candidate tasks. */
  extract(segments: Segment[], audioRef: string | null, title = 'Untitled transcript'): void {
    const transcript: Transcript = {
      id: `tr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
      title,
      createdAt: new Date().toISOString(),
      audioRef,
      segments: segments.map((s) => ({ ...s, transcriptId: '' })),
    };
    transcript.segments = transcript.segments.map((s) => ({ ...s, transcriptId: transcript.id }));

    const extracted = extractFromTranscript(transcript);
    this.state.transcript = transcript;
    this.state.items = extracted.map(({ task, segmentId }) => {
      const seg = transcript.segments.find((s) => s.id === segmentId);
      return {
        id: `ri-${++itemCounter}`,
        title: task.title,
        due: task.due,
        assignee: task.assignee,
        project: task.project,
        confidence: task.confidence,
        segmentId,
        segmentText: seg?.text ?? '',
      };
    });
    this.emit();
  }

  update(id: string, patch: Partial<Pick<ReviewItem, 'title' | 'due' | 'assignee' | 'project'>>, opts: { silent?: boolean } = {}): void {
    this.state.items = this.state.items.map((i) => (i.id === id ? { ...i, ...patch } : i));
    if (!opts.silent) this.emit();
  }

  remove(id: string): void {
    this.state.items = this.state.items.filter((i) => i.id !== id);
    this.emit();
  }

  /** Save all remaining review items as tasks with provenance. Returns the saved tasks. */
  save(): Task[] {
    const transcript = this.state.transcript;
    if (!transcript) return [];
    const saved: Task[] = [];
    for (const item of this.state.items) {
      if (!item.title.trim()) continue;
      try {
        saved.push(createTask({
          title: item.title.trim(),
          due: item.due || null,
          assignee: item.assignee || null,
          project: item.project || null,
          provenance: {
            transcriptId: transcript.id,
            segmentId: item.segmentId,
            audioRef: transcript.audioRef,
          },
        }));
      } catch { /* skip invalid item */ }
    }
    this.state.saved = [...this.state.saved, ...saved];
    this.state.items = [];
    this.emit();
    return saved;
  }

  clear(): void {
    this.state.transcript = null;
    this.state.items = [];
    this.emit();
  }
}

export type { ExtractedTask };
