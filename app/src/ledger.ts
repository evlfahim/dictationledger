/** Ledger controller: wraps the core TaskStore and exposes view/filter/search state. */
import { TaskStore, type Task, type TaskStatus, type TaskView } from '@dictationledger/core';

export interface LedgerState {
  view: TaskView;
  search: string;
  projectFilter: string | null;
  statusFilter: TaskStatus | 'all';
  tasks: Task[];
  projects: string[];
  assignees: string[];
}

type Listener = (s: LedgerState) => void;

export class LedgerController {
  private store = new TaskStore();
  private view: TaskView = 'list';
  private search = '';
  private projectFilter: string | null = null;
  private statusFilter: TaskStatus | 'all' = 'all';
  private listeners = new Set<Listener>();

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    fn(this.getState());
    return () => this.listeners.delete(fn);
  }

  private emit() {
    for (const fn of this.listeners) fn(this.getState());
  }

  private filtered(): Task[] {
    let tasks = this.store.search(this.search);
    if (this.projectFilter) tasks = tasks.filter((t) => t.project === this.projectFilter);
    if (this.statusFilter !== 'all') tasks = tasks.filter((t) => t.status === this.statusFilter);
    return tasks.sort((a, b) => (a.due ?? '9999').localeCompare(b.due ?? '9999'));
  }

  getState(): LedgerState {
    return {
      view: this.view,
      search: this.search,
      projectFilter: this.projectFilter,
      statusFilter: this.statusFilter,
      tasks: this.filtered(),
      projects: this.store.projects(),
      assignees: this.store.assignees(),
    };
  }

  addTasks(tasks: Task[]): void {
    for (const t of tasks) {
      try { this.store.add(t); } catch { /* duplicate id: skip */ }
    }
    this.emit();
  }

  removeTask(id: string): void { this.store.remove(id); this.emit(); }

  setStatus(id: string, status: TaskStatus): void {
    try { this.store.setStatus(id, status); } catch { /* ignore */ }
    this.emit();
  }

  cycleStatus(id: string): void {
    const t = this.store.get(id);
    if (!t) return;
    const order: TaskStatus[] = ['todo', 'in_progress', 'done', 'cancelled'];
    const next = order[(order.indexOf(t.status) + 1) % order.length]!;
    this.setStatus(id, next);
  }

  setView(view: TaskView): void { this.view = view; this.emit(); }
  setSearch(q: string): void { this.search = q; this.emit(); }
  setProjectFilter(p: string | null): void { this.projectFilter = p; this.emit(); }
  setStatusFilter(s: TaskStatus | 'all'): void { this.statusFilter = s; this.emit(); }

  /** Tasks grouped by calendar day (YYYY-MM-DD), undated last. */
  byDay(): Map<string, Task[]> {
    const map = new Map<string, Task[]>();
    for (const t of this.filtered()) {
      const key = t.due ? t.due.slice(0, 10) : '(no date)';
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(t);
    }
    return new Map([...map.entries()].sort(([a], [b]) => a === '(no date)' ? 1 : b === '(no date)' ? -1 : a.localeCompare(b)));
  }

  byProject(): Map<string, Task[]> {
    const map = new Map<string, Task[]>();
    for (const t of this.filtered()) {
      const key = t.project ?? '(no project)';
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(t);
    }
    return new Map([...map.entries()].sort(([a], [b]) => a.localeCompare(b)));
  }

  byStatus(): Map<TaskStatus, Task[]> {
    const map = new Map<TaskStatus, Task[]>();
    for (const s of ['todo', 'in_progress', 'done', 'cancelled'] as TaskStatus[]) map.set(s, []);
    for (const t of this.filtered()) map.get(t.status)!.push(t);
    return map;
  }

  count(): number { return this.store.count(); }

  allTasks(): Task[] { return this.store.list(); }

  loadTasks(tasks: Task[]): void {
    for (const t of tasks) { try { this.store.add(t); } catch { /* duplicate */ } }
    this.emit();
  }

  replaceAll(tasks: Task[]): void {
    this.store.clear();
    for (const t of tasks) { try { this.store.add(t); } catch { /* duplicate */ } }
    this.emit();
  }
}

