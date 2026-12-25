import type { ChangeEvent } from "react";

export const capitalFirst = (text: string) =>
  text.replace(/^(\s*)(\p{Ll})/u, (_, gap: string, letter: string) => {
    const capital = letter.toUpperCase();
    return gap + (capital.length === letter.length ? capital : letter);
  });

export function typedNote(e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>): string {
  const el = e.target;
  if ((e.nativeEvent as InputEvent).isComposing) return el.value;
  const next = capitalFirst(el.value);
  if (next !== el.value) {
    const { selectionStart, selectionEnd } = el;
    el.value = next;
    el.setSelectionRange(selectionStart, selectionEnd);
  }
  return next;
}
