import { CanvasTexture } from "three";

let glow: CanvasTexture | null = null;
/** A soft round spot of light. */
export function glowTexture(): CanvasTexture {
  if (glow) return glow;
  const cv = document.createElement("canvas");
  cv.width = cv.height = 64;
  const g = cv.getContext("2d")!;
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, "rgba(255,255,255,1)");
  gr.addColorStop(0.3, "rgba(255,255,255,.35)");
  gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  glow = new CanvasTexture(cv);
  return glow;
}
