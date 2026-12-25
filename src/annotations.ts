/** Annotation data model and undo/redo history manager */

import { editHistory } from './history';

export interface TextAnnotation {
  id: string;
  lng: number;
  lat: number;
  text: string;
  fontSize: number;
  fontFamily: 'sans' | 'serif';
  fontWeight: 'normal' | 'bold';
  fontStyle: 'normal' | 'italic';
  color: string;
  rotation: number; // degrees, 0 = horizontal
  showBackground: boolean;
  textStroke: 'white' | 'black' | 'none';
  locked?: boolean;
}

type Action =
  | { type: 'add'; annotation: TextAnnotation }
  | { type: 'remove'; annotation: TextAnnotation; index: number }
  | { type: 'update'; id: string; before: Partial<TextAnnotation>; after: Partial<TextAnnotation> };

export type AnnotationListener = (annotations: TextAnnotation[]) => void;

export class AnnotationStore {
  private annotations: TextAnnotation[] = [];
  private listeners: Set<AnnotationListener> = new Set();

  subscribe(listener: AnnotationListener) {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }

  private notify() {
    const snapshot = [...this.annotations];
    for (const fn of this.listeners) fn(snapshot);
  }

  getAll(): TextAnnotation[] {
    return [...this.annotations];
  }

  /* ---------- mutations ---------- */

  add(annotation: TextAnnotation) {
    this.annotations.push(annotation);
    this.record({ type: 'add', annotation });
    this.notify();
  }

  remove(id: string) {
    const idx = this.annotations.findIndex((a) => a.id === id);
    if (idx === -1) return;
    const annotation = this.annotations[idx];
    this.annotations.splice(idx, 1);
    this.record({ type: 'remove', annotation, index: idx });
    this.notify();
  }

  update(id: string, changes: Partial<TextAnnotation>) {
    const ann = this.annotations.find((a) => a.id === id);
    if (!ann) return;
    const keys = Object.keys(changes) as (keyof TextAnnotation)[];
    if (keys.every((k) => ann[k] === changes[k])) return; // nothing to undo
    const before: Partial<TextAnnotation> = {};
    for (const key of keys) {
      (before as any)[key] = ann[key];
      (ann as any)[key] = changes[key];
    }
    this.record({ type: 'update', id, before, after: changes });
    this.notify();
  }

  private record(action: Action) {
    editHistory.record({
      undo: () => { this.applyReverse(action); this.notify(); },
      redo: () => { this.applyForward(action); this.notify(); },
      key: action.type === 'update' ? `${action.id}:${Object.keys(action.after).join()}` : undefined,
    });
  }

  private applyForward(action: Action) {
    switch (action.type) {
      case 'add':
        this.annotations.push(action.annotation);
        break;
      case 'remove': {
        const idx = this.annotations.findIndex((a) => a.id === action.annotation.id);
        if (idx !== -1) this.annotations.splice(idx, 1);
        break;
      }
      case 'update': {
        const ann = this.annotations.find((a) => a.id === action.id);
        if (ann) {
          for (const key of Object.keys(action.after) as (keyof TextAnnotation)[]) {
            (ann as any)[key] = action.after[key];
          }
        }
        break;
      }
    }
  }

  private applyReverse(action: Action) {
    switch (action.type) {
      case 'add': {
        const idx = this.annotations.findIndex((a) => a.id === action.annotation.id);
        if (idx !== -1) this.annotations.splice(idx, 1);
        break;
      }
      case 'remove':
        // Back to its old place, so stacking order is kept
        this.annotations.splice(action.index, 0, action.annotation);
        break;
      case 'update': {
        const ann = this.annotations.find((a) => a.id === action.id);
        if (ann) {
          for (const key of Object.keys(action.before) as (keyof TextAnnotation)[]) {
            (ann as any)[key] = action.before[key];
          }
        }
        break;
      }
    }
  }
}
