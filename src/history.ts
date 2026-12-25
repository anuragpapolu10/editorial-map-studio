/** One undo/redo timeline shared by every store, so undo always reverses the latest edit */

interface Edit {
  undo: () => void;
  redo: () => void;
  /** Set for property changes. Repeats of the same key within one drag, or in quick succession, become one step. */
  key?: string;
}

const MERGE_WINDOW_MS = 600;

export class EditHistory {
  private undoStack: Edit[][] = [];
  private redoStack: Edit[][] = [];
  private openBatch: Edit[] | null = null;
  private lastKey: string | null = null;
  private lastTime = 0;
  private pointerHeld = false;
  private listeners: Set<() => void> = new Set();

  constructor() {
    // Each press starts a new step, and a drag stays one step even if it pauses
    window.addEventListener('pointerdown', () => { this.pointerHeld = true; this.lastKey = null; }, true);
    const release = () => { this.pointerHeld = false; };
    window.addEventListener('pointerup', release, true);
    window.addEventListener('pointercancel', release, true);
    window.addEventListener('blur', release); // the window itself, not controls inside it
  }

  /** Called after every new step, undo and redo */
  subscribe(listener: () => void) {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }

  private notify() {
    for (const fn of this.listeners) fn();
  }

  record(edit: Edit) {
    if (this.openBatch) this.openBatch.push(edit);
    else this.commit([edit]);
  }

  /** Everything changed inside fn is undone as a single step */
  batch(fn: () => void) {
    if (this.openBatch) { fn(); return; }
    const edits: Edit[] = [];
    this.openBatch = edits;
    try {
      fn();
    } finally {
      this.openBatch = null;
      if (edits.length > 0) this.commit(edits);
    }
  }

  private commit(edits: Edit[]) {
    const now = Date.now();
    const key = edits.every((e) => e.key) ? edits.map((e) => e.key).join('|') : null;
    const last = this.undoStack[this.undoStack.length - 1];
    const continues = this.pointerHeld || now - this.lastTime < MERGE_WINDOW_MS;
    if (last && key !== null && key === this.lastKey && continues) {
      last.push(...edits);
    } else {
      this.undoStack.push(edits);
    }
    this.lastKey = key;
    this.lastTime = now;
    this.redoStack = [];
    this.notify();
  }

  undo() {
    const step = this.undoStack.pop();
    if (!step) return;
    for (let i = step.length - 1; i >= 0; i--) step[i].undo();
    this.redoStack.push(step);
    this.lastKey = null;
    this.notify();
  }

  redo() {
    const step = this.redoStack.pop();
    if (!step) return;
    for (const edit of step) edit.redo();
    this.undoStack.push(step);
    this.lastKey = null;
    this.notify();
  }

  get canUndo() { return this.undoStack.length > 0; }
  get canRedo() { return this.redoStack.length > 0; }
}

export const editHistory = new EditHistory();
