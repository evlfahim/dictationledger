/** Dictation controller: hold-to-talk, live transcript, audio recording. */

export interface DictationSegment {
  id: string;
  startMs: number;
  endMs: number;
  text: string;
  confidence: number | null;
}

export interface DictationState {
  recording: boolean;
  liveText: string;
  segments: DictationSegment[];
  audioUrl: string | null;
  error: string | null;
  supported: boolean;
}

type Listener = (s: DictationState) => void;

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((e: any) => void) | null;
  onerror: ((e: any) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}

function getRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  const w = window as any;
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

let segCounter = 0;

export class DictationController {
  private state: DictationState = {
    recording: false,
    liveText: '',
    segments: [],
    audioUrl: null,
    error: null,
    supported: !!getRecognitionCtor(),
  };
  private listeners = new Set<Listener>();
  private recognition: SpeechRecognitionLike | null = null;
  private mediaRecorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private startTime = 0;
  private finalText = '';
  private currentStart = 0;
  private audioUrl: string | null = null;

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    fn(this.state);
    return () => this.listeners.delete(fn);
  }

  private emit() {
    for (const fn of this.listeners) fn({ ...this.state, segments: [...this.state.segments] });
  }

  getState(): DictationState {
    return { ...this.state, segments: [...this.state.segments] };
  }

  async start(): Promise<void> {
    if (this.state.recording) return;
    this.state.error = null;
    this.finalText = '';
    this.state.liveText = '';
    this.state.segments = [];
    this.startTime = performance.now();
    this.currentStart = 0;

    // Audio recording
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.chunks = [];
      this.mediaRecorder = new MediaRecorder(stream);
      this.mediaRecorder.ondataavailable = (e) => { if (e.data && e.data.size > 0) this.chunks.push(e.data); };
      this.mediaRecorder.onstop = () => {
        const blob = new Blob(this.chunks, { type: this.mediaRecorder?.mimeType || 'audio/webm' });
        if (this.audioUrl) URL.revokeObjectURL(this.audioUrl);
        this.audioUrl = URL.createObjectURL(blob);
        this.state.audioUrl = this.audioUrl;
        stream.getTracks().forEach((t) => t.stop());
        this.emit();
      };
      this.mediaRecorder.start();
    } catch (err) {
      this.state.error = 'Microphone unavailable: ' + (err instanceof Error ? err.message : String(err));
      this.emit();
      // continue with speech recognition only
    }

    // Speech recognition
    const Ctor = getRecognitionCtor();
    if (!Ctor) {
      this.state.error = this.state.error ?? 'Speech recognition not supported in this browser.';
      this.state.recording = true;
      this.emit();
      return;
    }
    try {
      this.recognition = new Ctor();
      this.recognition.continuous = true;
      this.recognition.interimResults = true;
      this.recognition.lang = navigator.language || 'en-US';
      this.recognition.onresult = (e: any) => {
        let interim = '';
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const r = e.results[i];
          if (r.isFinal) {
            const text = r[0].transcript.trim();
            if (text) {
              const startMs = this.currentStart;
              const endMs = performance.now() - this.startTime;
              this.state.segments.push({
                id: `seg-${++segCounter}`,
                startMs,
                endMs,
                text,
                confidence: typeof r[0].confidence === 'number' ? r[0].confidence : null,
              });
              this.currentStart = endMs;
              this.finalText += (this.finalText ? ' ' : '') + text;
            }
          } else {
            interim += r[0].transcript;
          }
        }
        this.state.liveText = interim;
        this.emit();
      };
      this.recognition.onerror = (e: any) => {
        this.state.error = 'Recognition error: ' + (e?.error ?? 'unknown');
        this.emit();
      };
      this.recognition.onend = () => {
        // recognition may end on its own; keep recording state consistent
        if (this.state.recording) {
          try { this.recognition?.start(); } catch { /* ignore */ }
        }
      };
      this.recognition.start();
    } catch (err) {
      this.state.error = 'Could not start speech recognition: ' + (err instanceof Error ? err.message : String(err));
    }

    this.state.recording = true;
    this.emit();
  }

  stop(): void {
    if (!this.state.recording) return;
    this.state.recording = false;
    try { this.recognition?.stop(); } catch { /* ignore */ }
    try { if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') this.mediaRecorder.stop(); } catch { /* ignore */ }
    // flush interim as a segment if present
    if (this.state.liveText.trim()) {
      const endMs = performance.now() - this.startTime;
      this.state.segments.push({
        id: `seg-${++segCounter}`,
        startMs: this.currentStart,
        endMs,
        text: this.state.liveText.trim(),
        confidence: null,
      });
      this.state.liveText = '';
    }
    this.emit();
  }

  reset(): void {
    this.stop();
    this.state.segments = [];
    this.state.liveText = '';
    this.state.error = null;
    if (this.audioUrl) { URL.revokeObjectURL(this.audioUrl); this.audioUrl = null; }
    this.state.audioUrl = null;
    this.emit();
  }
}

export function formatMs(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
