/** What does something of its own with Enter; choosing a level or a tick box does not. */
const OWN = "button, a, textarea, select, [role='button'], input:not([type='radio'], [type='checkbox'])";

/** Whether this key press starts the game on offer. Space is only ever the bell. */
export const isPlayKey = (e: KeyboardEvent) =>
  e.key === "Enter" && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !(e.target instanceof Element && e.target.closest(OWN));
