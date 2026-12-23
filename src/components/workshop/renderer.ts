import { WebGLRenderer, type WebGLRendererParameters } from "three";

type Given = Omit<WebGLRendererParameters, "canvas"> & { canvas: unknown };

/** Fiber does not report a context the browser refuses, so that is caught here; the visitor is then offered another try. */
export const rendererFor = (onFail: () => void) => async (given: Given): Promise<WebGLRenderer> => {
  try {
    const renderer = new WebGLRenderer({ ...given, canvas: given.canvas as HTMLCanvasElement, antialias: true, powerPreference: "high-performance" });
    renderer.toneMappingExposure = 0.95;
    return renderer;
  } catch (error) {
    console.error("[island] no 3D context", error);
    onFail();
    // Nothing to draw with: the scene is taken away before it would be needed.
    return new Promise(() => {});
  }
};
