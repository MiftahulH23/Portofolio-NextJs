import { type RefObject, useEffect } from "react";

/** Where the wheels stand on an upright screen, as a share of its height, and half the bike's width in pixels. */
const WHEELS = 0.73, HALF = 40, MOST = 0.3;

/** How far the view moves up, as a share of the screen's height, so a card at the bottom doesn't hide the bike. */
export function liftFor(card: { left: number; right: number; top: number }, width: number, height: number) {
  const beside = card.left > width / 2 + HALF || card.right < width / 2 - HALF;
  return beside ? 0 : Math.min(MOST, Math.max(0, WHEELS - card.top / height));
}

/** Set by the open card, read every frame by the camera. */
export const cardLift = { now: 0 };

/** Lifts the view for as long as `box` is shown, measured again when `now` changes; without `always`, on touch screens only. */
export function useCardLift(box: RefObject<HTMLElement | null>, now: unknown, always = false) {
  useEffect(() => {
    // Offsets rather than the drawn box, which may still be sliding in.
    const measure = () => {
      const { offsetLeft: left, offsetWidth, offsetTop: top } = box.current!;
      cardLift.now = always || window.matchMedia("(pointer: coarse)").matches ? liftFor({ left, right: left + offsetWidth, top }, window.innerWidth, window.innerHeight) : 0;
    };
    measure();
    window.addEventListener("resize", measure);
    return () => {
      window.removeEventListener("resize", measure);
      cardLift.now = 0;
    };
  }, [box, now, always]);
}
