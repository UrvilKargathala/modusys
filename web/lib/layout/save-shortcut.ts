type Press = Pick<KeyboardEvent, "key" | "code" | "metaKey" | "ctrlKey" | "shiftKey" | "altKey">;

export const SAVE_BUTTON = { "data-save": "", "aria-keyshortcuts": "Meta+S Control+S", title: "Save (Cmd+S or Ctrl+S)" } as const;

export const isSavePress = (e: Press) =>
  (e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && (e.key.toLowerCase() === "s" || (e.code === "KeyS" && !/^[a-z]$/i.test(e.key)));

const MODAL = '[data-slot="dialog-content"], [data-slot="alert-dialog-content"], [data-slot="sheet-content"], [aria-modal="true"]';
const POPOVER = '[data-slot="popover-content"]';

const reachable = (el: HTMLElement) => el.getClientRects().length > 0 && !el.closest('[inert], [aria-hidden="true"]');

const openModal = () => [...document.querySelectorAll<HTMLElement>(MODAL)].filter((el) => !el.hasAttribute("data-closed") && el.getClientRects().length > 0).at(-1);

function nearestIn(root: Element, from: Element | null): HTMLButtonElement | null {
  for (let area: Element | null = from && root.contains(from) ? from : root; area; area = area === root ? null : area.parentElement) {
    const found = [...area.querySelectorAll<HTMLButtonElement>("button[data-save]")].filter(reachable);
    if (found.length) return found.find((b) => !b.disabled) ?? found[0];
  }
  return null;
}

export function findSaveButton(from: Element | null): HTMLButtonElement | null {
  const popover = from?.closest(POPOVER);
  return (popover && nearestIn(popover, from)) || nearestIn(openModal() ?? document.body, from);
}
