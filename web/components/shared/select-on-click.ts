import type { FocusEvent, MouseEvent } from "react";

export const selectOnClick = {
  onMouseDown: (e: MouseEvent<HTMLInputElement>) => {
    if (document.activeElement !== e.currentTarget) e.currentTarget.dataset.fresh = "1";
  },
  onFocus: (e: FocusEvent<HTMLInputElement>) => e.currentTarget.select(),
  onMouseUp: (e: MouseEvent<HTMLInputElement>) => {
    if (e.currentTarget.dataset.fresh) {
      e.preventDefault();
      delete e.currentTarget.dataset.fresh;
    }
  },
};
