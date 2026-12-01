/**
 * Transcript parser / task extractor.
 * Regex-based by default; an optional local NLP provider can be injected
 * to refine or supplement extraction. Pure TypeScript, no DOM deps.
 */
import type { Segment, Transcript } from './model';

export interface ExtractedTask {
  title: string;
  due: string | null; // ISO date (YYYY-MM-DD)
  assignee: string | null;
  project: string | null;
  confidence: number; // 0..1
}

export interface NlpProvider {
  /** Return partial extraction hints for a sentence, or null/undefined. */
  extract(sentence: string, ctx: { now: Date }): Partial<ExtractedTask> | null | undefined;
}

export interface ExtractOptions {
  now?: Date;
  nlp?: NlpProvider;
}

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function addDays(d: Date, n: number): Date {
  const c = new Date(d);
  c.setDate(c.getDate() + n);
  return c;
}

function nextWeekday(now: Date, weekday: string): Date {
  const target = WEEKDAYS.indexOf(weekday.toLowerCase());
  if (target < 0) return now;
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  let delta = (target - d.getDay() + 7) % 7;
  if (delta === 0) delta = 7; // "by Friday" today means next Friday
  d.setDate(d.getDate() + delta);
  return d;
}

/** Parse a due-date phrase from text. Returns ISO date or null. */
export function parseDueDate(text: string, now: Date = new Date()): string | null {
  const t = text.toLowerCase();

  let m = t.match(/\b(?:today|tonight)\b/);
  if (m) return toISODate(now);
  m = t.match(/\btomorrow\b/);
  if (m) return toISODate(addDays(now, 1));
  m = t.match(/\bday after tomorrow\b/);
  if (m) return toISODate(addDays(now, 2));
  m = t.match(/\bin\s+(\d+)\s+days?\b/);
  if (m && m[1]) return toISODate(addDays(now, parseInt(m[1], 10)));
  m = t.match(/\bin\s+(\d+)\s+weeks?\b/);
  if (m && m[1]) return toISODate(addDays(now, parseInt(m[1], 10) * 7));
  m = t.match(/\bnext\s+week\b/);
  if (m) return toISODate(addDays(now, 7));
  m = t.match(/\b(?:by|due|deadline)\s+(?:on\s+)?([a-z]+)\b/);
  if (m && m[1] && WEEKDAYS.includes(m[1])) return toISODate(nextWeekday(now, m[1]));
  m = t.match(/\b(?:by|due|deadline)\s+(\d{4}-\d{2}-\d{2})\b/);
  if (m && m[1]) return m[1];
  m = t.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (m && m[1]) return m[1];
  m = t.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/);
  if (m) {
    const mo = parseInt(m[1]!, 10);
    const dy = parseInt(m[2]!, 10);
    let yr = m[3] ? parseInt(m[3], 10) : now.getFullYear();
    if (yr < 100) yr += 2000;
    const d = new Date(yr, mo - 1, dy);
    if (!Number.isNaN(d.getTime())) return toISODate(d);
  }
  m = t.match(/\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/);
  if (m && m[1]) return toISODate(nextWeekday(now, m[1]));
  return null;
}

/** Extract an assignee name from text. */
export function parseAssignee(text: string): string | null {
  let m = text.match(/@([A-Za-z][\w.-]{1,30})/);
  if (m && m[1]) return m[1];
  m = text.match(/\b(?:assign(?:ed)?|give|hand(?:ing)?)\s+(?:it\s+|this\s+|that\s+)?(?:to|over\s+to)\s+([A-Z][\w.-]+(?:\s+[A-Z][\w.-]+)?)/);
  if (m && m[1]) return m[1].trim();
  m = text.match(/\b([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)\s+(?:should|will|needs?\s+to|has\s+to)\b/);
  if (m && m[1]) return m[1].trim();
  return null;
}

/** Extract a project tag from text. */
export function parseProject(text: string): string | null {
  let m = text.match(/#([A-Za-z][\w-]{1,30})/);
  if (m && m[1]) return m[1];
  m = text.match(/\bproject\s+([A-Za-z][\w-]{1,30})/i);
  if (m && m[1]) return m[1];
  m = text.match(/\bin\s+the\s+([A-Za-z][\w-]{1,30})\s+project\b/i);
  if (m && m[1]) return m[1];
  return null;
}

const TASK_MARKERS = /\b(?:need(?:s|ed)?\s+to|need\s+to|should|must|have\s+to|has\s+to|todo|to-do|remember\s+to|please|remind\s+me\s+to|don't\s+forget\s+to|make\s+sure\s+to|follow\s+up|send|schedule|book|buy|call|email|write|review|fix|update|create|submit|prepare|check|confirm|arrange|get|set\s+up)\b/i;

function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 3);
}

function stripClauses(sentence: string): string {
  return sentence
    .replace(/\b(?:today|tomorrow|day after tomorrow|next week|in\s+\d+\s+(?:days?|weeks?))\b/gi, ' ')
    .replace(/\b(?:by|due|deadline)\s+(?:on\s+)?(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)\b/gi, ' ')
    .replace(/\b(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/gi, ' ')
    .replace(/\b\d{4}-\d{2}-\d{2}\b/g, ' ')
    .replace(/\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b/g, ' ')
    .replace(/@[A-Za-z][\w.-]{1,30}/g, ' ')
    .replace(/\b(?:assign(?:ed)?|give|hand(?:ing)?)\s+(?:it\s+|this\s+|that\s+)?(?:to|over\s+to)\s+[A-Z][\w.-]+(?:\s+[A-Z][\w.-]+)?/g, ' ')
    .replace(/\b[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?\s+(?:should|will|needs?\s+to|has\s+to)\b/g, ' ')
    .replace(/#[A-Za-z][\w-]{1,30}/g, ' ')
    .replace(/\bproject\s+[A-Za-z][\w-]{1,30}/gi, ' ')
    .replace(/\bin\s+the\s+[A-Za-z][\w-]{1,30}\s+project\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[\s,;:.-]+|[\s,;:.-]+$/g, '')
    .trim();
}

/** Strip leading filler/marker phrases from a title. */
function normalizeTitle(title: string): string {
  let t = title.trim();
  // Leading "I need to" / "I have to" / "I should" style markers
  t = t.replace(/^(?:i|we|you|they|he|she|it)\s+(?:need|have|has|must|should|will|would|could|can)\s+(?:to\s+)?/i, (m) => {
    // keep the verb: e.g. "I need to send" -> "send"; "I should review" -> "review"
    return '';
  });
  // Leading filler markers (not the actual verb)
  t = t.replace(/^(?:please|remember\s+to|don't\s+forget\s+to|make\s+sure\s+to|remind\s+me\s+to|todo|to-do|to|need\s+to|needs\s+to|need|should|must|have\s+to|has\s+to|will|would|could|can)\s+/i, '');
  // Collapse leftover double spaces / punctuation
  t = t.replace(/\s+/g, ' ').replace(/^[\s,;:.-]+|[\s,;:.-]+$/g, '').trim();
  return t;
}

/** Extract candidate tasks from a single sentence. */
export function extractFromSentence(sentence: string, opts: ExtractOptions = {}): ExtractedTask | null {
  const now = opts.now ?? new Date();
  if (!TASK_MARKERS.test(sentence)) return null;

  const due = parseDueDate(sentence, now);
  const assignee = parseAssignee(sentence);
  const project = parseProject(sentence);
  const title = normalizeTitle(stripClauses(sentence));
  if (title.length < 3) return null;

  let confidence = 0.5;
  if (due) confidence += 0.2;
  if (assignee) confidence += 0.1;
  if (project) confidence += 0.1;
  confidence += 0.1; // task marker present

  const nlp = opts.nlp?.extract(sentence, { now });
  const merged: ExtractedTask = {
    title,
    due: nlp?.due ?? due,
    assignee: nlp?.assignee ?? assignee,
    project: nlp?.project ?? project,
    confidence: Math.min(1, nlp?.confidence ?? confidence),
  };
  if (nlp?.title && nlp.title.trim().length >= 3) merged.title = nlp.title.trim();
  return merged;
}

/** Extract tasks from a segment. */
export function extractFromSegment(segment: Segment, opts: ExtractOptions = {}): ExtractedTask[] {
  const out: ExtractedTask[] = [];
  for (const s of splitSentences(segment.text)) {
    const t = extractFromSentence(s, opts);
    if (t) out.push(t);
  }
  return out;
}

/** Extract tasks from a whole transcript, tagged with their source segment. */
export function extractFromTranscript(
  transcript: Transcript,
  opts: ExtractOptions = {},
): Array<{ task: ExtractedTask; segmentId: string }> {
  const out: Array<{ task: ExtractedTask; segmentId: string }> = [];
  for (const seg of transcript.segments) {
    for (const task of extractFromSegment(seg, opts)) {
      out.push({ task, segmentId: seg.id });
    }
  }
  return out;
}
