/**
 * Shared spacebar state — hold Space to pan (hand tool).
 * Drawing tools check isSpaceHeld() to step aside and let MapLibre drag-pan through.
 */

import { isTypingTarget } from './keyboard';

let held = false;
const listeners = new Set<(held: boolean) => void>();

function setHeld(val: boolean) {
  if (held === val) return;
  held = val;
  for (const fn of listeners) fn(val);
}

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' && !e.repeat) {
    // Prevent page scroll when space is pressed over the map
    // (a checkbox reached with the keyboard still needs Space to toggle)
    const isCheckbox = e.target instanceof HTMLInputElement && e.target.type === 'checkbox';
    if (!isTypingTarget(e) && !isCheckbox) e.preventDefault();
    setHeld(true);
  }
});

window.addEventListener('keyup', (e) => {
  if (e.code === 'Space') setHeld(false);
});

// A toggle clicked with the mouse gives up focus, so holding Space to pan can't flip it back.
// Keyboard clicks have detail 0 and keep their focus.
window.addEventListener('click', (e) => {
  if (e.detail === 0) return;
  setTimeout(() => {
    const el = document.activeElement;
    if (el instanceof HTMLInputElement && el.type === 'checkbox') el.blur();
  }, 0);
});

// Also release on window blur (e.g. user alt-tabs while holding space)
window.addEventListener('blur', () => setHeld(false));

export function isSpaceHeld() { return held; }

export function subscribeSpace(fn: (held: boolean) => void) {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}
