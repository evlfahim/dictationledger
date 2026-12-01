/**
 * Task store: in-memory collection of tasks with query helpers.
 * Pure TypeScript, no DOM/browser dependencies.
 */
import { isTaskStatus, updateTask, type Task, type TaskStatus } from './model';

export type TaskView = 'list' | 'board' | 'calendar';

export class StoreError extends Error {
  constructor(message: string) { super(message); this.name = 'StoreError'; }
}

export class TaskStore {
  private tasks = new Map<string, Task>();

  add(task: Task): Task {
    if (this.tasks.has(task.id)) throw new StoreError(`task ${task.id} already exists`);
    this.tasks.set(task.id, { ...task });
    return this.get(task.id)!;
  }

  addAll(tasks: Task[]): Task[] {
    return tasks.map((t) => this.add(t));
  }

  get(id: string): Task | null {
    const t = this.tasks.get(id);
    return t ? { ...t } : null;
  }

  remove(id: string): boolean {
    return this.tasks.delete(id);
  }

  update(id: string, patch: Partial<Omit<Task, 'id' | 'provenance' | 'createdAt'>>, now?: string): Task {
    const t = this.tasks.get(id);
    if (!t) throw new StoreError(`task ${id} not found`);
    const next = updateTask(t, patch, now);
    this.tasks.set(id, next);
    return { ...next };
  }

  setStatus(id: string, status: TaskStatus, now?: string): Task {
    if (!isTaskStatus(status)) throw new StoreError(`invalid status: ${status}`);
    return this.update(id, { status }, now);
  }

  list(): Task[] {
    return [...this.tasks.values()].map((t) => ({ ...t }));
  }

  byStatus(status: TaskStatus): Task[] {
    return this.list().filter((t) => t.status === status);
  }

  byProject(project: string): Task[] {
    return this.list().filter((t) => t.project === project);
  }

  /** Tasks due on or between start and end (inclusive, date-only comparison). */
  dueBetween(start: string, end: string): Task[] {
    const s = start.slice(0, 10);
    const e = end.slice(0, 10);
    return this.list().filter((t) => t.due && t.due.slice(0, 10) >= s && t.due.slice(0, 10) <= e);
  }

  /** Tasks with no due date. */
  undated(): Task[] {
    return this.list().filter((t) => !t.due);
  }

  /** Case-insensitive search across title, assignee, project, notes. */
  search(query: string): Task[] {
    const q = query.trim().toLowerCase();
    if (!q) return this.list();
    return this.list().filter((t) =>
      t.title.toLowerCase().includes(q) ||
      (t.assignee ?? '').toLowerCase().includes(q) ||
      (t.project ?? '').toLowerCase().includes(q) ||
      (t.notes ?? '').toLowerCase().includes(q),
    );
  }

  projects(): string[] {
    const set = new Set<string>();
    for (const t of this.tasks.values()) if (t.project) set.add(t.project);
    return [...set].sort();
  }

  assignees(): string[] {
    const set = new Set<string>();
    for (const t of this.tasks.values()) if (t.assignee) set.add(t.assignee);
    return [...set].sort();
  }

  count(): number { return this.tasks.size; }

  clear(): void { this.tasks.clear(); }
}
