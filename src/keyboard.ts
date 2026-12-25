const NON_TEXT_INPUTS = ['range', 'checkbox', 'radio', 'color', 'button', 'file'];

/** True when a key press belongs to a text field, so shortcuts should stay out of the way. */
export function isTypingTarget(e: KeyboardEvent): boolean {
  const el = e.target;
  if (!(el instanceof HTMLElement)) return false;
  if (el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable) return true;
  return el instanceof HTMLInputElement && !NON_TEXT_INPUTS.includes(el.type);
}
