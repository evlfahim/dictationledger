/** ⌘K command palette: fuzzy-ish filter over a command list. */

export interface Command {
  id: string;
  label: string;
  hint?: string;
  run: () => void;
}

export interface PaletteState {
  open: boolean;
  query: string;
  commands: Command[];
  selectedIndex: number;
}

type Listener = (s: PaletteState) => void;

function score(query: string, label: string): number {
  const q = query.toLowerCase();
  const l = label.toLowerCase();
  if (!q) return 1;
  if (l.startsWith(q)) return 100;
  let qi = 0;
  for (let i = 0; i < l.length && qi < q.length; i++) if (l[i] === q[qi]) qi++;
  return qi === q.length ? 50 - qi : 0;
}

export class PaletteController {
  private commands: Command[] = [];
  private open = false;
  private query = '';
  private selectedIndex = 0;
  private listeners = new Set<Listener>();

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    fn(this.getState());
    return () => this.listeners.delete(fn);
  }

  private emit() { for (const fn of this.listeners) fn(this.getState()); }

  setCommands(commands: Command[]): void {
    this.commands = commands;
    this.emit();
  }

  getState(): PaletteState {
    const filtered = this.commands
      .map((c) => ({ c, s: score(this.query, c.label) }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s)
      .map((x) => x.c);
    return {
      open: this.open,
      query: this.query,
      commands: filtered,
      selectedIndex: Math.min(this.selectedIndex, Math.max(0, filtered.length - 1)),
    };
  }

  openPalette(): void { this.open = true; this.query = ''; this.selectedIndex = 0; this.emit(); }
  closePalette(): void { this.open = false; this.query = ''; this.selectedIndex = 0; this.emit(); }
  toggle(): void { this.open ? this.closePalette() : this.openPalette(); }

  setQuery(q: string): void { this.query = q; this.selectedIndex = 0; this.emit(); }
  move(delta: number): void {
    const n = this.getState().commands.length;
    if (n === 0) return;
    this.selectedIndex = (this.selectedIndex + delta + n) % n;
    this.emit();
  }

  execute(index?: number): void {
    const st = this.getState();
    const cmd = st.commands[index ?? st.selectedIndex];
    if (!cmd) return;
    this.closePalette();
    cmd.run();
  }
}
