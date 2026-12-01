/** Cross-entity search across tasks, transcripts, and audio references. */
import type { Task, Transcript } from './model';

export interface SearchResults {
  tasks: Task[];
  transcripts: Transcript[];
  audioRefs: string[];
}

export interface SearchData {
  transcripts: Transcript[];
  tasks: Task[];
}

function matchesTask(t: Task, q: string): boolean {
  return t.title.toLowerCase().includes(q) ||
    (t.assignee ?? '').toLowerCase().includes(q) ||
    (t.project ?? '').toLowerCase().includes(q) ||
    (t.notes ?? '').toLowerCase().includes(q) ||
    (t.provenance.audioRef ?? '').toLowerCase().includes(q);
}

function matchesTranscript(t: Transcript, q: string): boolean {
  if (t.title.toLowerCase().includes(q)) return true;
  if ((t.audioRef ?? '').toLowerCase().includes(q)) return true;
  return t.segments.some((s) => s.text.toLowerCase().includes(q));
}

/** Search tasks, transcripts (title/segment text/audioRef), and audio refs. */
export function searchAll(query: string, data: SearchData): SearchResults {
  const q = query.trim().toLowerCase();
  if (!q) return { tasks: [...data.tasks], transcripts: [...data.transcripts], audioRefs: [] };
  const tasks = data.tasks.filter((t) => matchesTask(t, q));
  const transcripts = data.transcripts.filter((t) => matchesTranscript(t, q));
  const audioRefs = new Set<string>();
  for (const t of data.transcripts) if (t.audioRef && t.audioRef.toLowerCase().includes(q)) audioRefs.add(t.audioRef);
  for (const t of tasks) if (t.provenance.audioRef && t.provenance.audioRef.toLowerCase().includes(q)) audioRefs.add(t.provenance.audioRef);
  return { tasks, transcripts, audioRefs: [...audioRefs] };
}
