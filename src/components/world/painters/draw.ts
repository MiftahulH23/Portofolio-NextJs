export type Ctx = CanvasRenderingContext2D;

export const setFont = (g: Ctx, weight: number, size: number, family: string) => {
  g.font = `${weight} ${size}px ${family}`;
};

/** Shrinks the font until `text` fits `maxW`; returns the size used. */
export function fit(g: Ctx, text: string, maxW: number, size: number, weight: number, family: string): number {
  setFont(g, weight, size, family);
  while (g.measureText(text).width > maxW && size > 12) {
    size -= 2;
    setFont(g, weight, size, family);
  }
  return size;
}
