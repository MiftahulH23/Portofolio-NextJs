import type { MouseEvent } from "react";

/** After a click the keys belong to the bike again; those who use the keyboard keep their place. */
export const letGo = (e: MouseEvent) => {
  if (e.detail > 0) (document.activeElement as HTMLElement | null)?.blur();
};
